import { ByteReader } from './byteReader'
import type { CaptureMeta, LinkType } from './types'
import type { RawPacket } from './pcapClassic'

const SHB_MAGIC = 0x0a0d0d0a
const BOM_SAME = 0x1a2b3c4d
const BOM_SWAPPED = 0x4d3c2b1a

const BT_SECTION_HEADER = 0x0a0d0d0a
const BT_INTERFACE_DESCRIPTION = 0x00000001
const BT_PACKET = 0x00000002 // obsolete
const BT_SIMPLE_PACKET = 0x00000003
const BT_ENHANCED_PACKET = 0x00000006

const LINK_TYPE_NAMES: Record<number, LinkType> = {
  1: 'ethernet',
  101: 'raw-ip',
}

interface InterfaceInfo {
  linkType: LinkType
  linkTypeRaw: number
  snapLen: number
  /** Seconds per timestamp unit. */
  tsResolutionSeconds: number
  name?: string
}

export function isPcapng(bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false
  const v = new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0, false)
  return v === SHB_MAGIC
}

function readOptions(
  reader: ByteReader,
  blockEnd: number,
  onOption: (code: number, value: Uint8Array) => void,
) {
  while (reader.offset + 4 <= blockEnd) {
    const code = reader.u16()
    const len = reader.u16()
    if (code === 0 && len === 0) break // opt_endofopt
    const padded = Math.ceil(len / 4) * 4
    if (reader.offset + padded > blockEnd) break
    const value = reader.bytesRead(len)
    reader.skip(padded - len)
    onOption(code, value)
  }
}

function decodeTsResolution(value: Uint8Array): number {
  const raw = value[0]
  const exponent = raw & 0x7f
  if (raw & 0x80) {
    return Math.pow(2, -exponent)
  }
  return Math.pow(10, -exponent)
}

function utf8(value: Uint8Array): string {
  return new TextDecoder('utf-8', { fatal: false }).decode(value)
}

export function parsePcapng(
  bytes: Uint8Array,
  fileName: string,
): { meta: CaptureMeta; packets: RawPacket[]; warnings: string[] } {
  const warnings: string[] = []
  const interfaces: InterfaceInfo[] = []
  const packets: RawPacket[] = []

  let littleEndian = true
  let snapLen = 0
  let linkType: LinkType = 'ethernet'
  let hardware: string | undefined
  let os: string | undefined
  let application: string | undefined
  let comment: string | undefined
  let sawSectionHeader = false

  let offset = 0
  let index = 0
  let stop = false

  while (!stop && offset + 12 <= bytes.byteLength) {
    // Block type is read in the byte order established by the most recent SHB;
    // before the first SHB we probe both orders.
    const probe = new ByteReader(bytes, offset, true)
    let blockType = probe.view.getUint32(offset, true)

    if (blockType === BT_SECTION_HEADER) {
      // Determine byte order from the Byte-Order Magic field at offset+8.
      const bomLE = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(
        offset + 8,
        true,
      )
      if (bomLE === BOM_SAME) {
        littleEndian = true
      } else if (bomLE === BOM_SWAPPED) {
        littleEndian = false
      } else {
        throw new Error('Not a recognized pcapng file (bad byte-order magic in Section Header Block).')
      }
      sawSectionHeader = true
    } else if (!sawSectionHeader) {
      throw new Error('Not a recognized pcapng file (missing Section Header Block).')
    } else {
      blockType = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(
        offset,
        littleEndian,
      )
    }

    const totalLength = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(
      offset + 4,
      littleEndian,
    )
    if (totalLength < 12 || offset + totalLength > bytes.byteLength) {
      warnings.push(`Block at offset ${offset} has an invalid length; stopping pcapng parse here.`)
      break
    }
    const blockEnd = offset + totalLength

    const reader = new ByteReader(bytes, offset + 8, littleEndian)

    switch (blockType) {
      case BT_SECTION_HEADER: {
        reader.skip(4) // byte-order magic (already consumed above)
        reader.u16() // major
        reader.u16() // minor
        reader.u64() // section length (signed, -1 if unknown; read as raw bits)
        readOptions(reader, blockEnd - 4, (code, value) => {
          if (code === 2) hardware = utf8(value)
          else if (code === 3) os = utf8(value)
          else if (code === 4) application = utf8(value)
          else if (code === 1) comment = utf8(value)
        })
        break
      }
      case BT_INTERFACE_DESCRIPTION: {
        const rawLinkType = reader.u16()
        reader.u16() // reserved
        const ifSnapLen = reader.u32()
        let tsResolutionSeconds = 1e-6
        let name: string | undefined
        readOptions(reader, blockEnd - 4, (code, value) => {
          if (code === 9 && value.length >= 1) tsResolutionSeconds = decodeTsResolution(value)
          else if (code === 2) name = utf8(value)
        })
        interfaces.push({
          linkType: LINK_TYPE_NAMES[rawLinkType] ?? 'unknown',
          linkTypeRaw: rawLinkType,
          snapLen: ifSnapLen,
          tsResolutionSeconds,
          name,
        })
        if (interfaces.length === 1) {
          linkType = interfaces[0].linkType
          snapLen = ifSnapLen
        }
        break
      }
      case BT_ENHANCED_PACKET: {
        const ifaceId = reader.u32()
        const tsHigh = reader.u32()
        const tsLow = reader.u32()
        const capturedLen = reader.u32()
        const originalLen = reader.u32()
        if (reader.offset + capturedLen > blockEnd) {
          warnings.push(`Enhanced Packet Block #${index} truncated; stopping pcapng parse here.`)
          stop = true
          break
        }
        const data = reader.bytesRead(capturedLen)
        const iface = interfaces[ifaceId]
        const tsResolutionSeconds = iface?.tsResolutionSeconds ?? 1e-6
        const tsUnits = (BigInt(tsHigh) << 32n) | BigInt(tsLow)
        const timestampMs = Number(tsUnits) * tsResolutionSeconds * 1000
        packets.push({ index, timestampMs, capturedLength: capturedLen, originalLength: originalLen, data })
        index++
        break
      }
      case BT_SIMPLE_PACKET: {
        const originalLen = reader.u32()
        const capturedLen = Math.min(originalLen, blockEnd - reader.offset - 4)
        const data = reader.bytesRead(capturedLen)
        packets.push({ index, timestampMs: 0, capturedLength: capturedLen, originalLength: originalLen, data })
        index++
        break
      }
      case BT_PACKET: {
        reader.u16() // interface id
        reader.u16() // drops count
        const tsHigh = reader.u32()
        const tsLow = reader.u32()
        const capturedLen = reader.u32()
        const originalLen = reader.u32()
        const data = reader.bytesRead(Math.min(capturedLen, blockEnd - reader.offset - 4))
        const tsUnits = (BigInt(tsHigh) << 32n) | BigInt(tsLow)
        const timestampMs = Number(tsUnits) / 1000
        packets.push({ index, timestampMs, capturedLength: capturedLen, originalLength: originalLen, data })
        index++
        break
      }
      default:
        // Unknown block type: skip over it (name resolution, interface stats, etc).
        break
    }

    offset = blockEnd
  }

  if (interfaces.length === 0) {
    warnings.push('No Interface Description Block found; assuming Ethernet link type.')
  } else if (interfaces.length > 1) {
    warnings.push(`Capture has ${interfaces.length} interfaces; using the first interface's link type for display.`)
  }

  const firstResolution = interfaces[0]?.tsResolutionSeconds ?? 1e-6
  const meta: CaptureMeta = {
    fileName,
    fileSizeBytes: bytes.byteLength,
    format: 'pcapng',
    linkType,
    snapLen,
    byteOrder: littleEndian ? 'le' : 'be',
    tsResolution: firstResolution <= 1e-7 ? 'ns' : 'us',
    hardware,
    os,
    application,
    comment,
  }

  return { meta, packets, warnings }
}
