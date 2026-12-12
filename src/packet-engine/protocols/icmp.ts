import { ByteReader } from '../byteReader'
import type { IcmpLayer } from '../types'

const ICMP_TYPE_NAMES: Record<number, string> = {
  0: 'Echo Reply',
  3: 'Destination Unreachable',
  5: 'Redirect',
  8: 'Echo Request',
  11: 'Time Exceeded',
  12: 'Parameter Problem',
}

const ICMPV6_TYPE_NAMES: Record<number, string> = {
  1: 'Destination Unreachable',
  2: 'Packet Too Big',
  3: 'Time Exceeded',
  4: 'Parameter Problem',
  128: 'Echo Request',
  129: 'Echo Reply',
  133: 'Router Solicitation',
  134: 'Router Advertisement',
  135: 'Neighbor Solicitation',
  136: 'Neighbor Advertisement',
}

export function parseIcmp(data: Uint8Array, v6 = false): IcmpLayer | null {
  if (data.length < 4) return null
  const reader = new ByteReader(data, 0, false)
  const type = reader.u8()
  const code = reader.u8()
  const checksum = reader.u16()
  const names = v6 ? ICMPV6_TYPE_NAMES : ICMP_TYPE_NAMES
  return {
    type,
    code,
    typeName: names[type] ?? `type-${type}`,
    checksum,
  }
}
