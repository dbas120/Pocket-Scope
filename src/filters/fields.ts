import type { ParsedPacket } from '../packet-engine/types'

export type FieldValue = string | number | boolean | undefined

export interface FieldDef {
  /** Dotted field name as typed in a filter, e.g. "tcp.port". */
  name: string
  type: 'string' | 'number' | 'boolean'
  description: string
  get: (p: ParsedPacket) => FieldValue
}

function bool(v: boolean | undefined): boolean | undefined {
  return v
}

export const FIELDS: FieldDef[] = [
  { name: 'frame.len', type: 'number', description: 'Captured frame length in bytes', get: (p) => p.capturedLength },
  { name: 'frame.number', type: 'number', description: 'Packet number in the capture', get: (p) => p.index + 1 },

  { name: 'eth', type: 'boolean', description: 'Ethernet frame present', get: (p) => bool(!!p.eth) },
  { name: 'eth.src', type: 'string', description: 'Ethernet source MAC address', get: (p) => p.eth?.srcMac },
  { name: 'eth.dst', type: 'string', description: 'Ethernet destination MAC address', get: (p) => p.eth?.dstMac },
  { name: 'eth.addr', type: 'string', description: 'Ethernet source or destination MAC', get: (p) => p.eth?.srcMac },

  { name: 'arp', type: 'boolean', description: 'ARP packet present', get: (p) => bool(!!p.arp) },

  { name: 'ip', type: 'boolean', description: 'IPv4 packet present', get: (p) => bool(!!p.ipv4) },
  { name: 'ip.addr', type: 'string', description: 'IPv4 source or destination address', get: (p) => p.ipv4?.srcIp },
  { name: 'ip.src', type: 'string', description: 'IPv4 source address', get: (p) => p.ipv4?.srcIp },
  { name: 'ip.dst', type: 'string', description: 'IPv4 destination address', get: (p) => p.ipv4?.dstIp },
  { name: 'ip.proto', type: 'number', description: 'IPv4 protocol number', get: (p) => p.ipv4?.protocol },
  { name: 'ip.ttl', type: 'number', description: 'IPv4 time to live', get: (p) => p.ipv4?.ttl },
  { name: 'ip.len', type: 'number', description: 'IPv4 total length', get: (p) => p.ipv4?.totalLength },
  { name: 'ip.flags.df', type: 'boolean', description: "Don't Fragment flag", get: (p) => bool(p.ipv4?.flags.df) },
  { name: 'ip.checksum_valid', type: 'boolean', description: 'IPv4 header checksum valid', get: (p) => bool(p.ipv4?.checksumValid) },

  { name: 'ipv6', type: 'boolean', description: 'IPv6 packet present', get: (p) => bool(!!p.ipv6) },
  { name: 'ipv6.addr', type: 'string', description: 'IPv6 source or destination address', get: (p) => p.ipv6?.srcIp },
  { name: 'ipv6.src', type: 'string', description: 'IPv6 source address', get: (p) => p.ipv6?.srcIp },
  { name: 'ipv6.dst', type: 'string', description: 'IPv6 destination address', get: (p) => p.ipv6?.dstIp },

  { name: 'tcp', type: 'boolean', description: 'TCP segment present', get: (p) => bool(!!p.tcp) },
  { name: 'tcp.port', type: 'number', description: 'TCP source or destination port', get: (p) => p.tcp?.srcPort },
  { name: 'tcp.srcport', type: 'number', description: 'TCP source port', get: (p) => p.tcp?.srcPort },
  { name: 'tcp.dstport', type: 'number', description: 'TCP destination port', get: (p) => p.tcp?.dstPort },
  { name: 'tcp.seq', type: 'number', description: 'TCP sequence number', get: (p) => p.tcp?.seq },
  { name: 'tcp.ack', type: 'number', description: 'TCP acknowledgment number', get: (p) => p.tcp?.ack },
  { name: 'tcp.window_size', type: 'number', description: 'TCP window size', get: (p) => p.tcp?.window },
  { name: 'tcp.len', type: 'number', description: 'TCP payload length', get: (p) => p.tcp?.payloadLength },
  { name: 'tcp.flags.syn', type: 'boolean', description: 'TCP SYN flag', get: (p) => bool(p.tcp?.flags.syn) },
  { name: 'tcp.flags.ack', type: 'boolean', description: 'TCP ACK flag', get: (p) => bool(p.tcp?.flags.ack) },
  { name: 'tcp.flags.fin', type: 'boolean', description: 'TCP FIN flag', get: (p) => bool(p.tcp?.flags.fin) },
  { name: 'tcp.flags.rst', type: 'boolean', description: 'TCP RST flag', get: (p) => bool(p.tcp?.flags.rst) },
  { name: 'tcp.flags.psh', type: 'boolean', description: 'TCP PSH flag', get: (p) => bool(p.tcp?.flags.psh) },
  { name: 'tcp.flags.urg', type: 'boolean', description: 'TCP URG flag', get: (p) => bool(p.tcp?.flags.urg) },

  { name: 'udp', type: 'boolean', description: 'UDP datagram present', get: (p) => bool(!!p.udp) },
  { name: 'udp.port', type: 'number', description: 'UDP source or destination port', get: (p) => p.udp?.srcPort },
  { name: 'udp.srcport', type: 'number', description: 'UDP source port', get: (p) => p.udp?.srcPort },
  { name: 'udp.dstport', type: 'number', description: 'UDP destination port', get: (p) => p.udp?.dstPort },
  { name: 'udp.len', type: 'number', description: 'UDP payload length', get: (p) => p.udp?.payloadLength },

  { name: 'icmp', type: 'boolean', description: 'ICMP/ICMPv6 message present', get: (p) => bool(!!p.icmp) },
  { name: 'icmp.type', type: 'number', description: 'ICMP type', get: (p) => p.icmp?.type },
  { name: 'icmp.code', type: 'number', description: 'ICMP code', get: (p) => p.icmp?.code },

  { name: 'dns', type: 'boolean', description: 'DNS message present', get: (p) => bool(!!p.dns) },
  { name: 'dns.qry.name', type: 'string', description: 'DNS query name', get: (p) => p.dns?.questions[0]?.name },
  { name: 'dns.qry.type', type: 'string', description: 'DNS query type', get: (p) => p.dns?.questions[0]?.typeName },
  { name: 'dns.flags.response', type: 'boolean', description: 'DNS message is a response', get: (p) => bool(p.dns?.isResponse) },
  { name: 'dns.resp.code', type: 'string', description: 'DNS response code', get: (p) => p.dns?.responseCodeName },

  // Dual-purpose source/destination port & address fields for generic "port"/"addr" filters.
  { name: 'port', type: 'number', description: 'TCP or UDP source/destination port', get: (p) => p.srcPort ?? p.udp?.srcPort },
  { name: 'addr', type: 'string', description: 'Source or destination address', get: (p) => p.srcAddr },
]

export const FIELD_MAP = new Map(FIELDS.map((f) => [f.name, f]))

/** Returns both src/dst values for fields that have symmetric variants (ip.addr, tcp.port, etc). */
export function getFieldValues(packet: ParsedPacket, fieldName: string): FieldValue[] {
  switch (fieldName) {
    case 'ip.addr':
      return [packet.ipv4?.srcIp, packet.ipv4?.dstIp]
    case 'ipv6.addr':
      return [packet.ipv6?.srcIp, packet.ipv6?.dstIp]
    case 'eth.addr':
      return [packet.eth?.srcMac, packet.eth?.dstMac]
    case 'tcp.port':
      return [packet.tcp?.srcPort, packet.tcp?.dstPort]
    case 'udp.port':
      return [packet.udp?.srcPort, packet.udp?.dstPort]
    case 'port':
      return [packet.srcPort, packet.dstPort]
    case 'addr':
      return [packet.srcAddr, packet.dstAddr]
    default: {
      const def = FIELD_MAP.get(fieldName)
      return def ? [def.get(packet)] : [undefined]
    }
  }
}
