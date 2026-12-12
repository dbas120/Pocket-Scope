import type { Capture, DnsResourceRecord, ParsedPacket } from '../packet-engine/types'

export interface DnsExchange {
  transactionId: number
  queryPacket: ParsedPacket
  responsePacket?: ParsedPacket
  queryName: string
  queryType: string
  resolvedTo: string[]
  responseCode?: string
  resolutionTimeMs?: number
  status: 'resolved' | 'error' | 'no-response'
}

export interface DnsAnalysis {
  exchanges: DnsExchange[]
  queryTypeCounts: Record<string, number>
  responseCodeCounts: Record<string, number>
  uniqueDomains: string[]
  failureCount: number
  noResponseCount: number
  avgResolutionTimeMs: number | null
}

function exchangeMatchKey(a: string, aPort: number, b: string, bPort: number, txId: number): string {
  return `${txId}|${a}:${aPort}|${b}:${bPort}`
}

export function analyzeDns(capture: Capture): DnsAnalysis {
  const queries = new Map<string, ParsedPacket>()
  const exchanges: DnsExchange[] = []
  const queryTypeCounts: Record<string, number> = {}
  const responseCodeCounts: Record<string, number> = {}
  const domainSet = new Set<string>()

  for (const p of capture.packets) {
    if (!p.dns || p.dns.isResponse) continue
    const srcIp = p.ipv4?.srcIp ?? p.ipv6?.srcIp ?? p.srcAddr
    const dstIp = p.ipv4?.dstIp ?? p.ipv6?.dstIp ?? p.dstAddr
    const srcPort = p.udp?.srcPort ?? p.tcp?.srcPort ?? 0
    const dstPort = p.udp?.dstPort ?? p.tcp?.dstPort ?? 0
    const key = exchangeMatchKey(dstIp, dstPort, srcIp, srcPort, p.dns.transactionId)
    queries.set(key, p)
    const q = p.dns.questions[0]
    if (q) {
      queryTypeCounts[q.typeName] = (queryTypeCounts[q.typeName] ?? 0) + 1
      domainSet.add(q.name)
    }
  }

  const matchedQueryKeys = new Set<string>()

  for (const p of capture.packets) {
    if (!p.dns || !p.dns.isResponse) continue
    const srcIp = p.ipv4?.srcIp ?? p.ipv6?.srcIp ?? p.srcAddr
    const dstIp = p.ipv4?.dstIp ?? p.ipv6?.dstIp ?? p.dstAddr
    const srcPort = p.udp?.srcPort ?? p.tcp?.srcPort ?? 0
    const dstPort = p.udp?.dstPort ?? p.tcp?.dstPort ?? 0
    const key = exchangeMatchKey(srcIp, srcPort, dstIp, dstPort, p.dns.transactionId)
    const queryPacket = queries.get(key)
    responseCodeCounts[p.dns.responseCodeName] = (responseCodeCounts[p.dns.responseCodeName] ?? 0) + 1

    const q = p.dns.questions[0] ?? queryPacket?.dns?.questions[0]
    const addresses = p.dns.answers
      .filter((a: DnsResourceRecord) => a.type === 1 || a.type === 28)
      .map((a) => a.data)

    if (queryPacket) {
      matchedQueryKeys.add(key)
      exchanges.push({
        transactionId: p.dns.transactionId,
        queryPacket,
        responsePacket: p,
        queryName: q?.name ?? '',
        queryType: q?.typeName ?? '',
        resolvedTo: addresses,
        responseCode: p.dns.responseCodeName,
        resolutionTimeMs: p.timestampMs - queryPacket.timestampMs,
        status: p.dns.responseCodeName === 'NOERROR' ? 'resolved' : 'error',
      })
    }
  }

  for (const [key, queryPacket] of queries) {
    if (matchedQueryKeys.has(key)) continue
    const q = queryPacket.dns?.questions[0]
    exchanges.push({
      transactionId: queryPacket.dns!.transactionId,
      queryPacket,
      queryName: q?.name ?? '',
      queryType: q?.typeName ?? '',
      resolvedTo: [],
      status: 'no-response',
    })
  }

  exchanges.sort((a, b) => a.queryPacket.timestampMs - b.queryPacket.timestampMs)

  const resolutionTimes = exchanges
    .map((e) => e.resolutionTimeMs)
    .filter((t): t is number => t !== undefined)

  return {
    exchanges,
    queryTypeCounts,
    responseCodeCounts,
    uniqueDomains: Array.from(domainSet).sort(),
    failureCount: exchanges.filter((e) => e.status === 'error').length,
    noResponseCount: exchanges.filter((e) => e.status === 'no-response').length,
    avgResolutionTimeMs: resolutionTimes.length
      ? resolutionTimes.reduce((s, t) => s + t, 0) / resolutionTimes.length
      : null,
  }
}
