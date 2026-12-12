import type { RawPacket } from './pcapClassic'
import type { LinkType, ParsedPacket } from './types'
import { parseEthernet } from './protocols/ethernet'
import { parseArp } from './protocols/arp'
import { parseIpv4 } from './protocols/ipv4'
import { parseIpv6 } from './protocols/ipv6'
import { parseTcp, tcpFlagsToString } from './protocols/tcp'
import { parseUdp } from './protocols/udp'
import { parseIcmp } from './protocols/icmp'
import { parseDns } from './protocols/dns'

function summarizeDns(dns: NonNullable<ParsedPacket['dns']>): string {
  const q = dns.questions[0]
  if (dns.isResponse) {
    const answerSummary = dns.answers.length
      ? dns.answers.map((a) => a.data).slice(0, 3).join(', ')
      : dns.responseCodeName
    return `DNS response ${q ? q.name : ''} ${answerSummary}`.trim()
  }
  return `DNS query ${dns.questions.map((qq) => `${qq.typeName} ${qq.name}`).join(', ') || '(empty)'}`
}

export function dissectPacket(raw: RawPacket, linkType: LinkType): ParsedPacket {
  const packet: ParsedPacket = {
    index: raw.index,
    timestampMs: raw.timestampMs,
    capturedLength: raw.capturedLength,
    originalLength: raw.originalLength,
    truncated: raw.capturedLength < raw.originalLength,
    raw: raw.data,
    protocol: 'UNKNOWN',
    srcAddr: '',
    dstAddr: '',
    info: '',
  }

  let cursor = raw.data
  let effectiveLinkType = linkType

  if (effectiveLinkType === 'unknown') {
    // Heuristic: Ethernet frames are at least 14 bytes and have a plausible EtherType;
    // otherwise assume the capture is raw IP.
    effectiveLinkType = raw.data.length >= 14 ? 'ethernet' : 'raw-ip'
  }

  if (effectiveLinkType === 'ethernet') {
    const eth = parseEthernet(cursor)
    if (!eth) {
      packet.info = 'Malformed Ethernet frame'
      return packet
    }
    packet.eth = eth.layer
    packet.protocol = 'ETH'
    packet.srcAddr = eth.layer.srcMac
    packet.dstAddr = eth.layer.dstMac
    packet.info = `${eth.layer.srcMac} -> ${eth.layer.dstMac} (${eth.layer.etherTypeName})`
    cursor = raw.data.subarray(eth.payloadOffset)

    if (eth.layer.etherType === 0x0806) {
      const arp = parseArp(cursor)
      if (arp) {
        packet.arp = arp
        packet.protocol = 'ARP'
        packet.srcAddr = arp.senderIp
        packet.dstAddr = arp.targetIp
        packet.info =
          arp.operation === 'request'
            ? `Who has ${arp.targetIp}? Tell ${arp.senderIp}`
            : arp.operation === 'reply'
              ? `${arp.senderIp} is at ${arp.senderMac}`
              : `ARP operation ${arp.operation}`
      }
      return packet
    }
    if (eth.layer.etherType !== 0x0800 && eth.layer.etherType !== 0x86dd) {
      return packet
    }
  }

  let network: 'v4' | 'v6' | null = null
  let networkPayload: Uint8Array = cursor
  let protocolNumber = -1

  if (effectiveLinkType === 'raw-ip' || cursor[0] >> 4 === 4 || cursor[0] >> 4 === 6) {
    const version = cursor.length > 0 ? cursor[0] >> 4 : 0
    if (version === 4) {
      const ipv4 = parseIpv4(cursor)
      if (ipv4) {
        packet.ipv4 = ipv4.layer
        packet.protocol = ipv4.layer.protocolName
        packet.srcAddr = ipv4.layer.srcIp
        packet.dstAddr = ipv4.layer.dstIp
        packet.info = `${ipv4.layer.srcIp} -> ${ipv4.layer.dstIp}`
        network = 'v4'
        protocolNumber = ipv4.layer.protocol
        networkPayload = cursor.subarray(ipv4.payloadOffset, ipv4.payloadOffset + ipv4.payloadLength)
      }
    } else if (version === 6) {
      const ipv6 = parseIpv6(cursor)
      if (ipv6) {
        packet.ipv6 = ipv6.layer
        packet.protocol = ipv6.layer.nextHeaderName
        packet.srcAddr = ipv6.layer.srcIp
        packet.dstAddr = ipv6.layer.dstIp
        packet.info = `${ipv6.layer.srcIp} -> ${ipv6.layer.dstIp}`
        network = 'v6'
        protocolNumber = ipv6.layer.nextHeader
        networkPayload = cursor.subarray(ipv6.payloadOffset, ipv6.payloadOffset + ipv6.payloadLength)
      }
    }
  }

  if (!network) return packet

  if (protocolNumber === 6) {
    const tcp = parseTcp(networkPayload)
    if (tcp) {
      packet.tcp = tcp.layer
      packet.protocol = 'TCP'
      packet.srcPort = tcp.layer.srcPort
      packet.dstPort = tcp.layer.dstPort
      const flagStr = tcpFlagsToString(tcp.layer.flags)
      packet.info = `${packet.srcAddr}:${tcp.layer.srcPort} -> ${packet.dstAddr}:${tcp.layer.dstPort} [${flagStr}] Seq=${tcp.layer.seq} Ack=${tcp.layer.ack} Win=${tcp.layer.window} Len=${tcp.layer.payloadLength}`

      if ((tcp.layer.srcPort === 53 || tcp.layer.dstPort === 53) && tcp.payload.length > 2) {
        // DNS-over-TCP messages are prefixed with a 2-byte length.
        const dns = parseDns(tcp.payload.subarray(2))
        if (dns) {
          packet.dns = dns
          packet.protocol = 'DNS'
          packet.info = summarizeDns(dns)
        }
      }
    }
  } else if (protocolNumber === 17) {
    const udp = parseUdp(networkPayload)
    if (udp) {
      packet.udp = udp.layer
      packet.protocol = 'UDP'
      packet.srcPort = udp.layer.srcPort
      packet.dstPort = udp.layer.dstPort
      packet.info = `${packet.srcAddr}:${udp.layer.srcPort} -> ${packet.dstAddr}:${udp.layer.dstPort} Len=${udp.layer.payloadLength}`

      if (udp.layer.srcPort === 53 || udp.layer.dstPort === 53) {
        const dns = parseDns(udp.payload)
        if (dns) {
          packet.dns = dns
          packet.protocol = 'DNS'
          packet.info = summarizeDns(dns)
        }
      }
    }
  } else if (protocolNumber === 1 || protocolNumber === 58) {
    const icmp = parseIcmp(networkPayload, network === 'v6')
    if (icmp) {
      packet.icmp = icmp
      packet.protocol = network === 'v6' ? 'ICMPv6' : 'ICMP'
      packet.info = `${icmp.typeName} (type ${icmp.type}, code ${icmp.code})`
    }
  }

  return packet
}
