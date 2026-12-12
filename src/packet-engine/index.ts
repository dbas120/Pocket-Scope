import { isClassicPcap, parseClassicPcap } from './pcapClassic'
import { isPcapng, parsePcapng } from './pcapng'
import { dissectPacket } from './dissect'
import type { Capture } from './types'

export * from './types'
export { toHex } from './byteReader'
export { PcapStreamDecoder } from './liveStream'
export type { LiveStreamHeader } from './liveStream'
export { writeClassicPcap } from './exportPcap'
export type { PcapExportPacket } from './exportPcap'
export { dissectPacket } from './dissect'
export type { RawPacket } from './pcapClassic'

export class CaptureParseError extends Error {}

export function parseCaptureFile(buffer: ArrayBuffer, fileName: string): Capture {
  const bytes = new Uint8Array(buffer)

  if (bytes.byteLength < 4) {
    throw new CaptureParseError('File is too small to be a valid packet capture.')
  }

  let result: ReturnType<typeof parseClassicPcap> | ReturnType<typeof parsePcapng>

  if (isPcapng(bytes)) {
    result = parsePcapng(bytes, fileName)
  } else if (isClassicPcap(bytes)) {
    result = parseClassicPcap(bytes, fileName)
  } else {
    throw new CaptureParseError(
      'Unrecognized file format. PacketScope reads classic .pcap and .pcapng capture files.',
    )
  }

  const packets = result.packets.map((raw) => dissectPacket(raw, result.meta.linkType))

  return {
    meta: result.meta,
    packets,
    parseWarnings: result.warnings,
  }
}

export async function parseCaptureFileFromBlob(file: File): Promise<Capture> {
  const buffer = await file.arrayBuffer()
  return parseCaptureFile(buffer, file.name)
}
