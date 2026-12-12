import { ByteReader } from '../byteReader'
import type { TcpLayer } from '../types'

export interface TcpResult {
  layer: TcpLayer
  payloadOffset: number
  payload: Uint8Array
}

export function parseTcp(data: Uint8Array): TcpResult | null {
  if (data.length < 20) return null
  const reader = new ByteReader(data, 0, false)
  const srcPort = reader.u16()
  const dstPort = reader.u16()
  const seq = reader.u32()
  const ack = reader.u32()
  const offsetAndFlags = reader.u16()
  const headerLength = ((offsetAndFlags >> 12) & 0x0f) * 4
  const flags = {
    cwr: (offsetAndFlags & 0x80) !== 0,
    ece: (offsetAndFlags & 0x40) !== 0,
    urg: (offsetAndFlags & 0x20) !== 0,
    ack: (offsetAndFlags & 0x10) !== 0,
    psh: (offsetAndFlags & 0x08) !== 0,
    rst: (offsetAndFlags & 0x04) !== 0,
    syn: (offsetAndFlags & 0x02) !== 0,
    fin: (offsetAndFlags & 0x01) !== 0,
  }
  const window = reader.u16()
  const checksum = reader.u16()
  reader.u16() // urgent pointer

  const safeHeaderLength = Math.max(20, Math.min(headerLength, data.length))
  const payload = data.subarray(safeHeaderLength)

  return {
    layer: {
      srcPort,
      dstPort,
      seq,
      ack,
      headerLength: safeHeaderLength,
      flags,
      window,
      checksum,
      payloadLength: payload.length,
    },
    payloadOffset: safeHeaderLength,
    payload,
  }
}

export function tcpFlagsToString(flags: TcpLayer['flags']): string {
  const names: string[] = []
  if (flags.syn) names.push('SYN')
  if (flags.ack) names.push('ACK')
  if (flags.fin) names.push('FIN')
  if (flags.rst) names.push('RST')
  if (flags.psh) names.push('PSH')
  if (flags.urg) names.push('URG')
  if (flags.ece) names.push('ECE')
  if (flags.cwr) names.push('CWR')
  return names.join(', ')
}
