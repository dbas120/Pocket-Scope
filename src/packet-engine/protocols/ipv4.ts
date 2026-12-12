import { ByteReader, ipv4ToString } from '../byteReader'
import type { IPv4Layer } from '../types'

export const IP_PROTOCOL_NAMES: Record<number, string> = {
  1: 'ICMP',
  2: 'IGMP',
  6: 'TCP',
  17: 'UDP',
  41: 'IPv6',
  47: 'GRE',
  50: 'ESP',
  51: 'AH',
  58: 'ICMPv6',
  89: 'OSPF',
  132: 'SCTP',
}

export interface Ipv4Result {
  layer: IPv4Layer
  payloadOffset: number
  payloadLength: number
}

function computeChecksum(data: Uint8Array, headerLength: number): number {
  let sum = 0
  for (let i = 0; i < headerLength; i += 2) {
    const word = (data[i] << 8) | (data[i + 1] ?? 0)
    sum += word
  }
  while (sum > 0xffff) {
    sum = (sum & 0xffff) + (sum >>> 16)
  }
  return (~sum) & 0xffff
}

export function parseIpv4(data: Uint8Array): Ipv4Result | null {
  if (data.length < 20) return null
  const versionAndIhl = data[0]
  const version = versionAndIhl >> 4
  if (version !== 4) return null
  const headerLength = (versionAndIhl & 0x0f) * 4
  if (data.length < headerLength) return null

  const reader = new ByteReader(data, 1, false)
  reader.u8() // DSCP/ECN
  const totalLength = reader.u16()
  const identification = reader.u16()
  const flagsAndFrag = reader.u16()
  const flags = { df: (flagsAndFrag & 0x4000) !== 0, mf: (flagsAndFrag & 0x2000) !== 0 }
  const fragmentOffset = (flagsAndFrag & 0x1fff) * 8
  const ttl = reader.u8()
  const protocol = reader.u8()
  const checksum = reader.u16()

  // Validate checksum against the header with the checksum field zeroed.
  const headerCopy = data.slice(0, headerLength)
  headerCopy[10] = 0
  headerCopy[11] = 0
  const computed = computeChecksum(headerCopy, headerLength)
  const checksumValid = computed === checksum

  const srcIp = ipv4ToString(data, 12)
  const dstIp = ipv4ToString(data, 16)

  return {
    layer: {
      version: 4,
      headerLength,
      totalLength,
      ttl,
      protocol,
      protocolName: IP_PROTOCOL_NAMES[protocol] ?? `proto-${protocol}`,
      srcIp,
      dstIp,
      flags,
      fragmentOffset,
      identification,
      checksum,
      checksumValid,
    },
    payloadOffset: headerLength,
    payloadLength: Math.max(0, Math.min(totalLength, data.length) - headerLength),
  }
}
