import { ByteReader, ipv6ToString } from '../byteReader'
import { IP_PROTOCOL_NAMES } from './ipv4'
import type { IPv6Layer } from '../types'

export interface Ipv6Result {
  layer: IPv6Layer
  /** Offset of the first extension/upper-layer header after the fixed 40-byte header. */
  payloadOffset: number
  payloadLength: number
}

// RFC 8200 extension header type numbers that this engine knows how to skip over.
const EXTENSION_HEADERS = new Set([0, 43, 44, 50, 51, 60, 135, 139, 140, 253, 254])

export function parseIpv6(data: Uint8Array): Ipv6Result | null {
  if (data.length < 40) return null
  const versionAndClass = data[0] >> 4
  if (versionAndClass !== 6) return null

  const reader = new ByteReader(data, 4, false)
  const payloadLength = reader.u16()
  const nextHeaderInitial = reader.u8()
  const hopLimit = reader.u8()
  const srcIp = ipv6ToString(data, 8)
  const dstIp = ipv6ToString(data, 24)

  // Walk extension headers to find the real upper-layer protocol and its offset.
  let nextHeader = nextHeaderInitial
  let offset = 40
  let guard = 0
  while (EXTENSION_HEADERS.has(nextHeader) && offset + 2 <= data.length && guard < 8) {
    if (nextHeader === 44) {
      // Fragment header is a fixed 8 bytes.
      nextHeader = data[offset]
      offset += 8
    } else {
      const nh = data[offset]
      const extLen = data[offset + 1]
      const headerBytes = (extLen + 1) * 8
      nextHeader = nh
      offset += headerBytes
    }
    guard++
  }

  return {
    layer: {
      version: 6,
      payloadLength,
      nextHeader,
      nextHeaderName: IP_PROTOCOL_NAMES[nextHeader] ?? `proto-${nextHeader}`,
      hopLimit,
      srcIp,
      dstIp,
    },
    payloadOffset: Math.min(offset, data.length),
    payloadLength: Math.max(0, data.length - offset),
  }
}
