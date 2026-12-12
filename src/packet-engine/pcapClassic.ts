import { ByteReader } from './byteReader'
import type { CaptureMeta, LinkType } from './types'

export interface RawPacket {
  index: number
  timestampMs: number
  capturedLength: number
  originalLength: number
  data: Uint8Array
}

export const MAGIC_US_LE = 0xa1b2c3d4
export const MAGIC_US_SWAPPED = 0xd4c3b2a1
export const MAGIC_NS_LE = 0xa1b23c4d
export const MAGIC_NS_SWAPPED = 0x4d3cb2a1

/** Size in bytes of the classic pcap global file header. */
export const PCAP_GLOBAL_HEADER_LEN = 24
/** Size in bytes of each classic pcap per-packet record header. */
export const PCAP_RECORD_HEADER_LEN = 16

export const LINK_TYPE_NAMES: Record<number, LinkType> = {
  1: 'ethernet',
  101: 'raw-ip',
}

export const LINK_TYPE_NUMBERS: Record<LinkType, number> = {
  ethernet: 1,
  'raw-ip': 101,
  unknown: 1,
}

/** Decodes the byte-order and timestamp resolution encoded in a classic pcap magic number. */
export function decodeClassicMagic(magic: number): { littleEndian: boolean; nsResolution: boolean } | null {
  switch (magic) {
    case MAGIC_US_LE:
      return { littleEndian: true, nsResolution: false }
    case MAGIC_US_SWAPPED:
      return { littleEndian: false, nsResolution: false }
    case MAGIC_NS_LE:
      return { littleEndian: true, nsResolution: true }
    case MAGIC_NS_SWAPPED:
      return { littleEndian: false, nsResolution: true }
    default:
      return null
  }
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
  const decoded = decodeClassicMagic(magicProbe)
  if (!decoded) {
    throw new Error('Not a recognized classic pcap file (bad magic number).')
  }
  const { littleEndian, nsResolution } = decoded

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
