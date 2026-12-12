import { useCaptureStore } from '../state/captureStore'
import { StatCard } from '../components/StatCard'
import { BarList, Timeline } from '../components/charts'
import { EmptyState } from '../components/EmptyState'

function formatBytes(n: number): string {
  if (n > 1_000_000) return `${(n / 1_000_000).toFixed(2)} MB`
  if (n > 1_000) return `${(n / 1_000).toFixed(1)} KB`
  return `${n} B`
}

export function Statistics() {
  const analysis = useCaptureStore((s) => s.analysis)

  if (!analysis) {
    return (
      <div className="page">
        <h1>Network Statistics</h1>
        <EmptyState />
      </div>
    )
  }

  const { statistics } = analysis

  return (
    <div className="page stack">
      <h1>Network Statistics</h1>

      <div className="grid-stats">
        <StatCard label="Total packets" value={statistics.totalPackets.toLocaleString()} />
        <StatCard label="Total bytes" value={formatBytes(statistics.totalBytes)} />
        <StatCard label="Packets / second" value={statistics.packetsPerSecond.toFixed(1)} />
        <StatCard label="Checksum failures" value={String(statistics.checksumFailures)} />
      </div>

      <div className="card">
        <h3>Bandwidth over time</h3>
        <Timeline buckets={statistics.timeline} />
      </div>

      <div className="card">
        <h3>Protocol distribution (bytes)</h3>
        <BarList
          items={Object.entries(statistics.protocolBytes).map(([label, value]) => ({ label, value }))}
          formatValue={formatBytes}
        />
      </div>

      <div className="card">
        <h3>Top talkers</h3>
        <BarList items={statistics.topTalkers.map((t) => ({ label: t.address, value: t.bytes }))} formatValue={formatBytes} />
      </div>

      <div className="card">
        <h3>Top ports</h3>
        <BarList
          items={statistics.topPorts.map((p) => ({ label: `${p.protocol} ${p.port}`, value: p.bytes }))}
          formatValue={formatBytes}
        />
      </div>
    </div>
  )
}
