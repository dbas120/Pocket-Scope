import type { Capture, ParsedPacket } from '../packet-engine/types'

export type TcpConversationState = 'handshaking' | 'established' | 'closing' | 'reset' | 'unknown'

export interface TcpConversation {
  key: string
  addrA: string
  portA: number
  addrB: string
  portB: number
  packets: ParsedPacket[]
  bytesAtoB: number
  bytesBtoA: number
  startMs: number
  endMs: number
  state: TcpConversationState
  synSeen: boolean
  synAckSeen: boolean
  finSeen: boolean
  rstSeen: boolean
  estimatedRttMs: number | null
  retransmissions: number
  firstSynMs?: number
}

export interface TcpAnalysis {
  conversations: TcpConversation[]
  totalRetransmissions: number
}

function endpointKey(ip: string, port: number): string {
  return `${ip}:${port}`
}

function conversationKey(aIp: string, aPort: number, bIp: string, bPort: number): string {
  const a = endpointKey(aIp, aPort)
  const b = endpointKey(bIp, bPort)
  return a < b ? `${a}|${b}` : `${b}|${a}`
}

export function analyzeTcp(capture: Capture): TcpAnalysis {
  const conversations = new Map<string, TcpConversation>()
  // Tracks (srcIp,srcPort,dstIp,dstPort,seq) -> count, to flag likely retransmissions
  // of data-bearing or SYN segments travelling in the same direction.
  const seenSegments = new Map<string, number>()
  let totalRetransmissions = 0

  for (const p of capture.packets) {
    if (!p.tcp || !p.ipv4 && !p.ipv6) continue
    const srcIp = p.ipv4?.srcIp ?? p.ipv6?.srcIp ?? p.srcAddr
    const dstIp = p.ipv4?.dstIp ?? p.ipv6?.dstIp ?? p.dstAddr
    const { srcPort, dstPort, flags, seq, payloadLength } = p.tcp

    const key = conversationKey(srcIp, srcPort, dstIp, dstPort)
    let convo = conversations.get(key)
    if (!convo) {
      convo = {
        key,
        addrA: srcIp,
        portA: srcPort,
        addrB: dstIp,
        portB: dstPort,
        packets: [],
        bytesAtoB: 0,
        bytesBtoA: 0,
        startMs: p.timestampMs,
        endMs: p.timestampMs,
        state: 'unknown',
        synSeen: false,
        synAckSeen: false,
        finSeen: false,
        rstSeen: false,
        estimatedRttMs: null,
        retransmissions: 0,
      }
      conversations.set(key, convo)
    }

    convo.packets.push(p)
    convo.endMs = p.timestampMs
    const forward = srcIp === convo.addrA && srcPort === convo.portA
    if (forward) convo.bytesAtoB += p.originalLength
    else convo.bytesBtoA += p.originalLength

    if (flags.rst) convo.rstSeen = true
    if (flags.fin) convo.finSeen = true

    if (flags.syn && !flags.ack) {
      convo.synSeen = true
      if (convo.firstSynMs === undefined) convo.firstSynMs = p.timestampMs
    } else if (flags.syn && flags.ack) {
      convo.synAckSeen = true
      if (convo.firstSynMs !== undefined && convo.estimatedRttMs === null) {
        convo.estimatedRttMs = p.timestampMs - convo.firstSynMs
      }
    }

    // Retransmission heuristic: the same (direction, seq) with a non-empty payload or a SYN
    // flag has already been seen for this conversation.
    if (payloadLength > 0 || flags.syn) {
      const segKey = `${key}|${forward ? 'A' : 'B'}|${seq}`
      const count = seenSegments.get(segKey) ?? 0
      if (count > 0) {
        convo.retransmissions++
        totalRetransmissions++
      }
      seenSegments.set(segKey, count + 1)
    }
  }

  for (const convo of conversations.values()) {
    if (convo.rstSeen) convo.state = 'reset'
    else if (convo.finSeen) convo.state = 'closing'
    else if (convo.synSeen && convo.synAckSeen) convo.state = 'established'
    else if (convo.synSeen) convo.state = 'handshaking'
    else convo.state = 'unknown'
  }

  const list = Array.from(conversations.values()).sort(
    (a, b) => b.bytesAtoB + b.bytesBtoA - (a.bytesAtoB + a.bytesBtoA),
  )

  return { conversations: list, totalRetransmissions }
}
