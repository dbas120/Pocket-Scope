import type { Capture } from '../packet-engine/types'
import { computeStatistics } from './statistics'
import { analyzeTcp } from './tcpAnalyzer'
import { analyzeDns } from './dnsAnalyzer'

export type Severity = 'info' | 'warning' | 'critical'

export interface DiagnosticFinding {
  id: string
  severity: Severity
  title: string
  detail: string
}

export function diagnoseCapture(capture: Capture): DiagnosticFinding[] {
  const findings: DiagnosticFinding[] = []
  const stats = computeStatistics(capture)
  const tcp = analyzeTcp(capture)
  const dns = analyzeDns(capture)

  if (stats.totalPackets === 0) {
    findings.push({
      id: 'empty-capture',
      severity: 'warning',
      title: 'No packets in this capture',
      detail: 'The file parsed without errors but contains zero packets.',
    })
    return findings
  }

  if (capture.parseWarnings.length > 0) {
    for (const w of capture.parseWarnings) {
      findings.push({ id: 'parse-warning', severity: 'warning', title: 'Capture file parse warning', detail: w })
    }
  }

  if (stats.checksumFailures > 0) {
    const pct = (stats.checksumFailures / stats.totalPackets) * 100
    findings.push({
      id: 'checksum-failures',
      severity: pct > 5 ? 'critical' : 'warning',
      title: `${stats.checksumFailures} packet(s) with invalid IPv4 header checksum`,
      detail:
        pct > 50
          ? 'More than half the IPv4 headers fail checksum validation. This is often normal for packets captured on the sending host before checksum offload runs in the NIC, rather than a real network problem.'
          : 'A minority of packets fail IPv4 checksum validation; check for a flaky link or NIC offload artifacts.',
    })
  }

  if (tcp.conversations.length > 0) {
    const totalTcpPackets = Object.entries(stats.protocolCounts).find(([k]) => k === 'TCP')?.[1] ?? 0
    const retransRate = totalTcpPackets > 0 ? tcp.totalRetransmissions / totalTcpPackets : 0
    if (retransRate > 0.02) {
      findings.push({
        id: 'high-retransmissions',
        severity: retransRate > 0.1 ? 'critical' : 'warning',
        title: `Elevated TCP retransmission rate (${(retransRate * 100).toFixed(1)}%)`,
        detail: `${tcp.totalRetransmissions} likely retransmission(s) detected across ${tcp.conversations.length} TCP conversation(s). This usually points to packet loss, congestion, or a lossy link.`,
      })
    }

    const resetCount = tcp.conversations.filter((c) => c.state === 'reset').length
    if (resetCount > 0) {
      findings.push({
        id: 'tcp-resets',
        severity: resetCount > tcp.conversations.length / 2 ? 'warning' : 'info',
        title: `${resetCount} TCP conversation(s) ended with RST`,
        detail: 'Connections reset abruptly rather than closing gracefully with FIN. Can be normal (e.g. browsers cancelling requests) or indicate a refused/blocked connection.',
      })
    }

    const stuckHandshakes = tcp.conversations.filter((c) => c.state === 'handshaking').length
    if (stuckHandshakes > 0) {
      findings.push({
        id: 'incomplete-handshakes',
        severity: 'warning',
        title: `${stuckHandshakes} TCP connection(s) never completed the handshake`,
        detail: 'A SYN was sent but no SYN-ACK appears in this capture — possible firewall drop, unreachable host, or the capture ended mid-handshake.',
      })
    }
  }

  if (dns.failureCount > 0) {
    findings.push({
      id: 'dns-failures',
      severity: 'warning',
      title: `${dns.failureCount} DNS lookup(s) returned an error`,
      detail: `Response codes seen: ${Object.entries(dns.responseCodeCounts)
        .filter(([code]) => code !== 'NOERROR')
        .map(([code, count]) => `${code} x${count}`)
        .join(', ')}.`,
    })
  }

  if (dns.noResponseCount > 0) {
    findings.push({
      id: 'dns-no-response',
      severity: 'warning',
      title: `${dns.noResponseCount} DNS query(ies) never got a response in this capture`,
      detail: 'Either the response arrived after the capture ended/outside the capture window, or the DNS server did not reply.',
    })
  }

  if (dns.avgResolutionTimeMs !== null && dns.avgResolutionTimeMs > 500) {
    findings.push({
      id: 'slow-dns',
      severity: 'info',
      title: `Average DNS resolution time is ${dns.avgResolutionTimeMs.toFixed(0)} ms`,
      detail: 'DNS lookups above a few hundred milliseconds are noticeably slow and can delay page/connection setup.',
    })
  }

  if (findings.length === 0) {
    findings.push({
      id: 'all-clear',
      severity: 'info',
      title: 'No issues detected',
      detail: 'This capture shows no checksum failures, elevated retransmissions, TCP resets, or DNS failures based on the available heuristics.',
    })
  }

  return findings
}

export interface BrowserNetworkInfo {
  online: boolean
  effectiveType?: string
  downlinkMbps?: number
  rttMs?: number
  saveData?: boolean
  userAgent: string
}

/** Best-effort, browser-only network info. Never includes anything from a loaded capture file. */
export function getBrowserNetworkInfo(): BrowserNetworkInfo {
  if (typeof navigator === 'undefined') {
    return { online: true, userAgent: 'unknown' }
  }
  const nav = navigator as Navigator & {
    connection?: {
      effectiveType?: string
      downlink?: number
      rtt?: number
      saveData?: boolean
    }
  }
  const conn = nav.connection
  return {
    online: navigator.onLine,
    effectiveType: conn?.effectiveType,
    downlinkMbps: conn?.downlink,
    rttMs: conn?.rtt,
    saveData: conn?.saveData,
    userAgent: navigator.userAgent,
  }
}
