import { useState } from 'react'
import { useCaptureStore } from '../state/captureStore'
import { EmptyState } from '../components/EmptyState'
import type { TcpConversation } from '../analysis/tcpAnalyzer'

const STATE_BADGE: Record<TcpConversation['state'], string> = {
  established: 'badge-accent',
  handshaking: 'badge-warning',
  closing: 'badge-info',
  reset: 'badge-critical',
  unknown: '',
}

export function TcpAnalyzerPage() {
  const analysis = useCaptureStore((s) => s.analysis)
  const [expanded, setExpanded] = useState<string | null>(null)

  if (!analysis) {
    return (
      <div className="page">
        <h1>TCP Analyzer</h1>
        <EmptyState />
      </div>
    )
  }

  const { tcp } = analysis

  return (
    <div className="page stack">
      <div>
        <h1>TCP Analyzer</h1>
        <p className="muted">
          {tcp.conversations.length} conversation(s), {tcp.totalRetransmissions} likely retransmission(s)
        </p>
      </div>

      <div className="stack" style={{ gap: 10 }}>
        {tcp.conversations.map((c) => (
          <div key={c.key} className="card">
            <div
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
              onClick={() => setExpanded(expanded === c.key ? null : c.key)}
            >
              <div className="mono">
                {c.addrA}:{c.portA} &harr; {c.addrB}:{c.portB}
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span className={`badge ${STATE_BADGE[c.state]}`}>{c.state}</span>
                {c.retransmissions > 0 && <span className="badge badge-critical">{c.retransmissions} retrans</span>}
              </div>
            </div>
            {expanded === c.key && (
              <div className="small" style={{ marginTop: 10 }}>
                <table>
                  <tbody>
                    <tr>
                      <td className="muted">Packets</td>
                      <td>{c.packets.length}</td>
                    </tr>
                    <tr>
                      <td className="muted">Bytes A&rarr;B</td>
                      <td>{c.bytesAtoB}</td>
                    </tr>
                    <tr>
                      <td className="muted">Bytes B&rarr;A</td>
                      <td>{c.bytesBtoA}</td>
                    </tr>
                    <tr>
                      <td className="muted">Estimated handshake RTT</td>
                      <td>{c.estimatedRttMs !== null ? `${c.estimatedRttMs.toFixed(2)} ms` : 'n/a'}</td>
                    </tr>
                    <tr>
                      <td className="muted">Duration</td>
                      <td>{(c.endMs - c.startMs).toFixed(2)} ms</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ))}
        {tcp.conversations.length === 0 && <div className="muted">No TCP traffic in this capture.</div>}
      </div>
    </div>
  )
}
