// Incremental classic-pcap decoder for live-capture streams.
//
// The local capture bridge (see live-bridge/) pipes the raw stdout bytes of
// `tshark`/`dumpcap` straight over a WebSocket with no reframing, so a single
// binary message can contain a partial header, several complete packets, or
// anything in between. PcapStreamDecoder buffers across calls to `push()` and
// hands back only fully-reconstructed records, carrying any leftover bytes
// forward to the next call.
import type { CaptureMeta, LinkType } from './types'
import type { RawPacket } from './pcapClassic'
import { decodeClassicMagic, LINK_TYPE_NAMES, PCAP_GLOBAL_HEADER_LEN, PCAP_RECORD_HEADER_LEN } from './pcapClassic'
import { ByteReader } from './byteReader'

export interface LiveStreamHeader {
  linkType: LinkType
  snapLen: number
  byteOrder: 'le' | 'be'
  tsResolution: 'us' | 'ns'
}

/** Feed it arbitrarily-chunked bytes from a live capture stream; get back whole packets as they complete. */
export class PcapStreamDecoder {
  private buffer: Uint8Array = new Uint8Array(0)
  private header: LiveStreamHeader | null = null
  private littleEndian = true
  private nsResolution = false
  private nextIndex = 0
  warnings: string[] = []

  get streamHeader(): LiveStreamHeader | null {
    return this.header
  }

  /** Appends a chunk of raw bytes and returns any packets that became complete as a result. */
  push(chunk: Uint8Array): RawPacket[] {
    this.buffer = concat(this.buffer, chunk)
    const out: RawPacket[] = []

    if (!this.header) {
      if (this.buffer.byteLength < PCAP_GLOBAL_HEADER_LEN) return out
      const magic = new DataView(this.buffer.buffer, this.buffer.byteOffset, 4).getUint32(0, true)
      const decoded = decodeClassicMagic(magic)
      if (!decoded) {
        this.warnings.push('Live stream did not start with a recognized pcap global header; discarding bytes until a valid header appears.')
        this.buffer = new Uint8Array(0)
        return out
      }
      this.littleEndian = decoded.littleEndian
      this.nsResolution = decoded.nsResolution
      const reader = new ByteReader(this.buffer, 0, this.littleEndian)
      reader.skip(4 + 2 + 2 + 4 + 4) // magic, version major/minor, thiszone, sigfigs
      const snapLen = reader.u32()
      const network = reader.u32()
      const linkType: LinkType = LINK_TYPE_NAMES[network] ?? (network === 0 ? 'raw-ip' : 'unknown')
      this.header = {
        linkType,
        snapLen,
        byteOrder: this.littleEndian ? 'le' : 'be',
        tsResolution: this.nsResolution ? 'ns' : 'us',
      }
      this.buffer = this.buffer.subarray(PCAP_GLOBAL_HEADER_LEN)
    }

    while (true) {
      if (this.buffer.byteLength < PCAP_RECORD_HEADER_LEN) break
      const reader = new ByteReader(this.buffer, 0, this.littleEndian)
      const tsSec = reader.u32()
      const tsFrac = reader.u32()
      const inclLen = reader.u32()
      const origLen = reader.u32()
      const total = PCAP_RECORD_HEADER_LEN + inclLen
      if (this.buffer.byteLength < total) break // wait for the rest of this record

      const data = this.buffer.subarray(PCAP_RECORD_HEADER_LEN, total).slice()
      const timestampMs = tsSec * 1000 + (this.nsResolution ? tsFrac / 1e6 : tsFrac / 1000)
      out.push({ index: this.nextIndex, timestampMs, capturedLength: inclLen, originalLength: origLen, data })
      this.nextIndex++
      this.buffer = this.buffer.subarray(total)
    }

    return out
  }

  toCaptureMeta(fileName: string, fileSizeBytes: number): CaptureMeta {
    if (!this.header) {
      throw new Error('No pcap global header has been received yet.')
    }
    return {
      fileName,
      fileSizeBytes,
      format: 'live',
      linkType: this.header.linkType,
      snapLen: this.header.snapLen,
      byteOrder: this.header.byteOrder,
      tsResolution: this.header.tsResolution,
    }
  }
}

function concat(a: Uint8Array, b: Uint8Array): Uint8Array {
  if (a.byteLength === 0) return b
  if (b.byteLength === 0) return a
  const out = new Uint8Array(a.byteLength + b.byteLength)
  out.set(a, 0)
  out.set(b, a.byteLength)
  return out
}
