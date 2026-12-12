import { useCaptureStore } from '../state/captureStore'
import { EmptyState } from '../components/EmptyState'
import { BarList } from '../components/charts'

const STATUS_BADGE: Record<string, string> = {
  resolved: 'badge-accent',
  error: 'badge-critical',
  'no-response': 'badge-warning',
}

export function DnsAnalyzerPage() {
  const analysis = useCaptureStore((s) => s.analysis)

  if (!analysis) {
    return (
      <div className="page">
        <h1>DNS Analyzer</h1>
        <EmptyState />
      </div>
    )
  }

  const { dns } = analysis

  return (
    <div className="page stack">
      <div>
        <h1>DNS Analyzer</h1>
        <p className="muted">
          {dns.exchanges.length} query(ies), {dns.failureCount} failure(s), {dns.noResponseCount} without a response
        </p>
      </div>

      <div className="card">
        <h3>Query types</h3>
        <BarList items={Object.entries(dns.queryTypeCounts).map(([label, value]) => ({ label, value }))} />
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div className="scroll-area" style={{ maxHeight: '55vh' }}>
          <table>
            <thead>
              <tr>
                <th>Query</th>
                <th>Type</th>
                <th>Status</th>
                <th>Resolved to</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {dns.exchanges.map((e, i) => (
                <tr key={i}>
                  <td className="mono">{e.queryName || '(root)'}</td>
                  <td>{e.queryType}</td>
                  <td>
                    <span className={`badge ${STATUS_BADGE[e.status] ?? ''}`}>
                      {e.status === 'error' ? e.responseCode : e.status}
                    </span>
                  </td>
                  <td className="mono">{e.resolvedTo.join(', ') || '-'}</td>
                  <td className="mono">{e.resolutionTimeMs !== undefined ? `${e.resolutionTimeMs.toFixed(1)} ms` : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {dns.exchanges.length === 0 && <div className="muted small" style={{ padding: 16 }}>No DNS traffic in this capture.</div>}
        </div>
      </div>
    </div>
  )
}
