import { ByteReader } from './byteReader'
import type { CaptureMeta, LinkType } from './types'

export interface RawPacket {
  index: number
  timestampMs: number
  capturedLength: number
  originalLength: number
  data: Uint8Array
}

const MAGIC_US_LE = 0xa1b2c3d4
const MAGIC_US_SWAPPED = 0xd4c3b2a1
const MAGIC_NS_LE = 0xa1b23c4d
const MAGIC_NS_SWAPPED = 0x4d3cb2a1

const LINK_TYPE_NAMES: Record<number, LinkType> = {
  1: 'ethernet',
  101: 'raw-ip',
}

export function isClassicPcap(bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false
  const magic = new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0, true)
  return (
    magic === MAGIC_US_LE ||
    magic === MAGIC_US_SWAPPED ||
    magic === MAGIC_NS_LE ||
    magic === MAGIC_NS_SWAPPED
  )
}

export function parseClassicPcap(
  bytes: Uint8Array,
  fileName: string,
): { meta: CaptureMeta; packets: RawPacket[]; warnings: string[] } {
  const warnings: string[] = []
  const magicProbe = new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0, true)
  let littleEndian: boolean
  let nsResolution: boolean
  switch (magicProbe) {
    case MAGIC_US_LE:
      littleEndian = true
      nsResolution = false
      break
    case MAGIC_US_SWAPPED:
      littleEndian = false
      nsResolution = false
      break
    case MAGIC_NS_LE:
      littleEndian = true
      nsResolution = true
      break
    case MAGIC_NS_SWAPPED:
      littleEndian = false
      nsResolution = true
      break
    default:
      throw new Error('Not a recognized classic pcap file (bad magic number).')
  }

  const reader = new ByteReader(bytes, 0, littleEndian)
  reader.skip(4) // magic
  reader.u16() // version major
  reader.u16() // version minor
  reader.i32() // thiszone
  reader.u32() // sigfigs
  const snapLen = reader.u32()
  const network = reader.u32()
  const linkType: LinkType = LINK_TYPE_NAMES[network] ?? (network === 0 ? 'raw-ip' : 'unknown')
  if (linkType === 'unknown') {
    warnings.push(`Unrecognized link-layer type (LINKTYPE_ ${network}); dissection may be incomplete.`)
  }

  const packets: RawPacket[] = []
  let index = 0
  while (reader.hasMore(16)) {
    const tsSec = reader.u32()
    const tsFrac = reader.u32()
    const inclLen = reader.u32()
    const origLen = reader.u32()
    if (inclLen > reader.remaining) {
      warnings.push(`Packet #${index} declares a length longer than the remaining file data; truncating capture here.`)
      break
    }
    const data = reader.bytesRead(inclLen)
    const timestampMs = tsSec * 1000 + (nsResolution ? tsFrac / 1e6 : tsFrac / 1000)
    packets.push({ index, timestampMs, capturedLength: inclLen, originalLength: origLen, data })
    index++
  }

  const meta: CaptureMeta = {
    fileName,
    fileSizeBytes: bytes.byteLength,
    format: 'pcap',
    linkType,
    snapLen,
    byteOrder: littleEndian ? 'le' : 'be',
    tsResolution: nsResolution ? 'ns' : 'us',
  }

  return { meta, packets, warnings }
}
