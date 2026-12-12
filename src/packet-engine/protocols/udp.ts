import { ByteReader } from '../byteReader'
import type { UdpLayer } from '../types'

export interface UdpResult {
  layer: UdpLayer
  payloadOffset: number
  payload: Uint8Array
}

export function parseUdp(data: Uint8Array): UdpResult | null {
  if (data.length < 8) return null
  const reader = new ByteReader(data, 0, false)
  const srcPort = reader.u16()
  const dstPort = reader.u16()
  const length = reader.u16()
  const checksum = reader.u16()
  const payload = data.subarray(8)
  return {
    layer: { srcPort, dstPort, length, checksum, payloadLength: payload.length },
    payloadOffset: 8,
    payload,
  }
}
