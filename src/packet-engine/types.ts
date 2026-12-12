// Core packet model shared by the parser, dissectors, filters, and analyzers.

export type LinkType = 'ethernet' | 'raw-ip' | 'unknown'

export interface EthernetLayer {
  srcMac: string
  dstMac: string
  etherType: number
  etherTypeName: string
}

export interface ArpLayer {
  operation: 'request' | 'reply' | number
  senderMac: string
  senderIp: string
  targetMac: string
  targetIp: string
}

export interface IPv4Layer {
  version: 4
  headerLength: number
  totalLength: number
  ttl: number
  protocol: number
  protocolName: string
  srcIp: string
  dstIp: string
  flags: { df: boolean; mf: boolean }
  fragmentOffset: number
  identification: number
  checksum: number
  checksumValid: boolean
}

export interface IPv6Layer {
  version: 6
  payloadLength: number
  nextHeader: number
  nextHeaderName: string
  hopLimit: number
  srcIp: string
  dstIp: string
}

export interface TcpLayer {
  srcPort: number
  dstPort: number
  seq: number
  ack: number
  headerLength: number
  flags: {
    fin: boolean
    syn: boolean
    rst: boolean
    psh: boolean
    ack: boolean
    urg: boolean
    ece: boolean
    cwr: boolean
  }
  window: number
  checksum: number
  payloadLength: number
}

export interface UdpLayer {
  srcPort: number
  dstPort: number
  length: number
  checksum: number
  payloadLength: number
}

export interface IcmpLayer {
  type: number
  code: number
  typeName: string
  checksum: number
}

export interface DnsQuestion {
  name: string
  type: number
  typeName: string
  klass: number
}

export interface DnsResourceRecord {
  name: string
  type: number
  typeName: string
  klass: number
  ttl: number
  data: string
}

export interface DnsLayer {
  transactionId: number
  isResponse: boolean
  opcode: number
  responseCode: number
  responseCodeName: string
  questions: DnsQuestion[]
  answers: DnsResourceRecord[]
  authorities: DnsResourceRecord[]
  additionals: DnsResourceRecord[]
}

export type AppProtocol = 'DNS' | 'HTTP' | 'TLS' | 'NONE'

export interface ParsedPacket {
  index: number
  timestampMs: number
  capturedLength: number
  originalLength: number
  truncated: boolean
  raw: Uint8Array

  eth?: EthernetLayer
  arp?: ArpLayer
  ipv4?: IPv4Layer
  ipv6?: IPv6Layer
  tcp?: TcpLayer
  udp?: UdpLayer
  icmp?: IcmpLayer
  dns?: DnsLayer

  /** Highest-level protocol name used for display, e.g. "DNS", "TCP", "ARP". */
  protocol: string
  srcAddr: string
  dstAddr: string
  srcPort?: number
  dstPort?: number
  /** One-line human summary, Wireshark-style. */
  info: string
}

export interface CaptureMeta {
  fileName: string
  fileSizeBytes: number
  format: 'pcap' | 'pcapng' | 'live'
  linkType: LinkType
  snapLen: number
  byteOrder: 'le' | 'be'
  /** Nanosecond-resolution timestamps (pcap magic 0xa1b2c3d4 vs 0xa1b23c4d, or pcapng if_tsresol). */
  tsResolution: 'us' | 'ns'
  hardware?: string
  os?: string
  application?: string
  comment?: string
}

export interface Capture {
  meta: CaptureMeta
  packets: ParsedPacket[]
  parseWarnings: string[]
}
