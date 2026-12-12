import { ByteReader, macToString } from '../byteReader'
import type { EthernetLayer } from '../types'

const ETHER_TYPE_NAMES: Record<number, string> = {
  0x0800: 'IPv4',
  0x0806: 'ARP',
  0x86dd: 'IPv6',
  0x8100: '802.1Q VLAN',
  0x88cc: 'LLDP',
}

export interface EthernetResult {
  layer: EthernetLayer
  payloadOffset: number
}

/** Parses a 14-byte Ethernet II header (handles one 802.1Q VLAN tag transparently). */
export function parseEthernet(data: Uint8Array): EthernetResult | null {
  if (data.length < 14) return null
  const dstMac = macToString(data, 0)
  const srcMac = macToString(data, 6)
  const reader = new ByteReader(data, 12, false)
  let etherType = reader.u16()
  let payloadOffset = 14
  if (etherType === 0x8100) {
    // Skip VLAN tag control info, re-read the real EtherType.
    reader.skip(2)
    etherType = reader.u16()
    payloadOffset = 18
  }
  return {
    layer: {
      srcMac,
      dstMac,
      etherType,
      etherTypeName: ETHER_TYPE_NAMES[etherType] ?? `0x${etherType.toString(16)}`,
    },
    payloadOffset,
  }
}
