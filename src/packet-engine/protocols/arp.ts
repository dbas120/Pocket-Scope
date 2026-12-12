import { ByteReader, ipv4ToString, macToString } from '../byteReader'
import type { ArpLayer } from '../types'

export function parseArp(data: Uint8Array): ArpLayer | null {
  if (data.length < 28) return null
  const reader = new ByteReader(data, 0, false)
  reader.u16() // hardware type
  reader.u16() // protocol type
  reader.u8() // hardware addr length
  reader.u8() // protocol addr length
  const op = reader.u16()
  const senderMac = macToString(data, 8)
  const senderIp = ipv4ToString(data, 14)
  const targetMac = macToString(data, 18)
  const targetIp = ipv4ToString(data, 24)
  return {
    operation: op === 1 ? 'request' : op === 2 ? 'reply' : op,
    senderMac,
    senderIp,
    targetMac,
    targetIp,
  }
}
