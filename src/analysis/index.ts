import type { Capture } from '../packet-engine/types'
import { computeStatistics, type Statistics } from './statistics'
import { analyzeTcp, type TcpAnalysis } from './tcpAnalyzer'
import { analyzeDns, type DnsAnalysis } from './dnsAnalyzer'
import { diagnoseCapture, type DiagnosticFinding } from './diagnostics'

export * from './statistics'
export * from './tcpAnalyzer'
export * from './dnsAnalyzer'
export * from './diagnostics'

export interface CaptureSummary {
  fileName: string
  format: string
  totalPackets: number
  totalBytes: number
  durationSeconds: number
  protocolCounts: Record<string, number>
  topTalkers: { address: string; bytes: number }[]
  tcpConversationCount: number
  retransmissions: number
  dnsQueryCount: number
  dnsFailureCount: number
  findings: DiagnosticFinding[]
}

export interface FullAnalysis {
  statistics: Statistics
  tcp: TcpAnalysis
  dns: DnsAnalysis
  findings: DiagnosticFinding[]
  summary: CaptureSummary
}

export function analyzeCapture(capture: Capture): FullAnalysis {
  const statistics = computeStatistics(capture)
  const tcp = analyzeTcp(capture)
  const dns = analyzeDns(capture)
  const findings = diagnoseCapture(capture)

  const summary: CaptureSummary = {
    fileName: capture.meta.fileName,
    format: capture.meta.format,
    totalPackets: statistics.totalPackets,
    totalBytes: statistics.totalBytes,
    durationSeconds: statistics.durationMs / 1000,
    protocolCounts: statistics.protocolCounts,
    topTalkers: statistics.topTalkers.slice(0, 5).map((t) => ({ address: t.address, bytes: t.bytes })),
    tcpConversationCount: tcp.conversations.length,
    retransmissions: tcp.totalRetransmissions,
    dnsQueryCount: dns.exchanges.length,
    dnsFailureCount: dns.failureCount,
    findings,
  }

  return { statistics, tcp, dns, findings, summary }
}

/** Renders a compact, human-readable text block describing a capture summary (used as LLM context). */
export function summaryToText(summary: CaptureSummary): string {
  const lines = [
    `Capture file: ${summary.fileName} (${summary.format})`,
    `Packets: ${summary.totalPackets}, Bytes: ${summary.totalBytes}, Duration: ${summary.durationSeconds.toFixed(2)}s`,
    `Protocols: ${Object.entries(summary.protocolCounts)
      .map(([k, v]) => `${k}=${v}`)
      .join(', ')}`,
    `Top talkers: ${summary.topTalkers.map((t) => `${t.address} (${t.bytes}B)`).join(', ') || 'none'}`,
    `TCP conversations: ${summary.tcpConversationCount}, retransmissions: ${summary.retransmissions}`,
    `DNS queries: ${summary.dnsQueryCount}, failures: ${summary.dnsFailureCount}`,
    `Diagnostic findings: ${summary.findings.map((f) => `[${f.severity}] ${f.title}`).join('; ') || 'none'}`,
  ]
  return lines.join('\n')
}
