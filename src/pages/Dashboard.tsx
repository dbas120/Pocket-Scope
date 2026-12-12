import { Link } from 'react-router-dom'
import { useCaptureStore } from '../state/captureStore'
import { StatCard } from '../components/StatCard'
import { BarList, Timeline } from '../components/charts'
import { EmptyState } from '../components/EmptyState'
import { FileImporter } from '../components/FileImporter'

export function Dashboard() {
  const capture = useCaptureStore((s) => s.capture)
  const analysis = useCaptureStore((s) => s.analysis)

  if (!capture || !analysis) {
    return (
      <div className="page stack">
        <div>
          <h1>PacketScope Mobile</h1>
          <p className="muted">Offline-capable packet capture analysis in your browser.</p>
        </div>
        <FileImporter />
        <EmptyState message="No capture loaded yet. Drop a .pcap/.pcapng file above, or head to PCAP Importer." />
      </div>
    )
  }

  const { statistics, findings } = analysis
  const criticalCount = findings.filter((f) => f.severity === 'critical').length
  const warningCount = findings.filter((f) => f.severity === 'warning').length

  return (
    <div className="page stack">
      <div>
        <h1>Dashboard</h1>
        <p className="muted">{capture.meta.fileName}</p>
      </div>

      <div className="grid-stats">
        <StatCard label="Packets" value={statistics.totalPackets.toLocaleString()} />
        <StatCard label="Total bytes" value={statistics.totalBytes.toLocaleString()} />
        <StatCard label="Duration" value={`${(statistics.durationMs / 1000).toFixed(2)} s`} />
        <StatCard label="Avg packet size" value={`${statistics.avgPacketSize.toFixed(0)} B`} />
      </div>

      <div className="grid-stats">
        <StatCard
          label="Diagnostic findings"
          value={String(findings.length)}
          sub={criticalCount || warningCount ? `${criticalCount} critical, ${warningCount} warning` : 'All clear'}
        />
        <StatCard label="TCP conversations" value={String(analysis.tcp.conversations.length)} sub={`${analysis.tcp.totalRetransmissions} retransmissions`} />
        <StatCard label="DNS queries" value={String(analysis.dns.exchanges.length)} sub={`${analysis.dns.failureCount} failures`} />
      </div>

      <div className="card">
        <h3>Traffic over time (bytes)</h3>
        <Timeline buckets={statistics.timeline} />
      </div>

      <div className="card">
        <h3>Protocol breakdown</h3>
        <BarList
          items={Object.entries(statistics.protocolCounts).map(([label, value]) => ({ label, value }))}
          formatValue={(v) => `${v} pkts`}
        />
      </div>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Link to="/analyzer" className="btn btn-primary">
          Open Packet Analyzer
        </Link>
        <Link to="/diagnostics" className="btn">
          View Diagnostics ({findings.length})
        </Link>
      </div>
    </div>
  )
}
