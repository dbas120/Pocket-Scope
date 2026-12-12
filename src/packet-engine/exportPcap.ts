// Serializes decoded packets back into a classic .pcap file, so a live
// capture (or any in-memory capture) can be saved and reopened later, in
// PacketScope itself or in a real copy of Wireshark.
import type { LinkType } from './types'
import { LINK_TYPE_NUMBERS, PCAP_GLOBAL_HEADER_LEN, PCAP_RECORD_HEADER_LEN, MAGIC_US_LE } from './pcapClassic'

export interface PcapExportPacket {
  timestampMs: number
  capturedLength: number
  originalLength: number
  raw: Uint8Array
}

/** Builds a microsecond-resolution, little-endian classic pcap file as bytes. */
export function writeClassicPcap(packets: PcapExportPacket[], linkType: LinkType, snapLen = 262144): Uint8Array {
  let totalSize = PCAP_GLOBAL_HEADER_LEN
  for (const p of packets) totalSize += PCAP_RECORD_HEADER_LEN + p.raw.byteLength

  const out = new Uint8Array(totalSize)
  const view = new DataView(out.buffer)
  let offset = 0

  view.setUint32(offset, MAGIC_US_LE, true)
  offset += 4
  view.setUint16(offset, 2, true) // version major
  offset += 2
  view.setUint16(offset, 4, true) // version minor
  offset += 2
  view.setInt32(offset, 0, true) // thiszone
  offset += 4
  view.setUint32(offset, 0, true) // sigfigs
  offset += 4
  view.setUint32(offset, snapLen, true)
  offset += 4
  view.setUint32(offset, LINK_TYPE_NUMBERS[linkType] ?? 1, true)
  offset += 4

  for (const p of packets) {
    const tsSec = Math.floor(p.timestampMs / 1000)
    const tsUsec = Math.round((p.timestampMs - tsSec * 1000) * 1000)
    view.setUint32(offset, tsSec, true)
    offset += 4
    view.setUint32(offset, tsUsec, true)
    offset += 4
    view.setUint32(offset, p.raw.byteLength, true)
    offset += 4
    view.setUint32(offset, p.originalLength, true)
    offset += 4
    out.set(p.raw, offset)
    offset += p.raw.byteLength
  }

  return out
}
