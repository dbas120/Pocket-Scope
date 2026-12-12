import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCaptureStore } from '../state/captureStore'
import { getBrowserNetworkInfo, type BrowserNetworkInfo } from '../analysis/diagnostics'
import type { Severity } from '../analysis/diagnostics'

const SEVERITY_BADGE: Record<Severity, string> = {
  info: 'badge-info',
  warning: 'badge-warning',
  critical: 'badge-critical',
}

export function Diagnostics() {
  const analysis = useCaptureStore((s) => s.analysis)
  const [browserInfo, setBrowserInfo] = useState<BrowserNetworkInfo | null>(null)

  useEffect(() => {
    setBrowserInfo(getBrowserNetworkInfo())
    const update = () => setBrowserInfo(getBrowserNetworkInfo())
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  return (
    <div className="page stack">
      <h1>Network Diagnostics</h1>

      <div className="card">
        <h3>This browser's connection</h3>
        <p className="small muted">
          A website cannot see your device's full network stack — only what the browser's limited APIs expose. This
          is not a live packet capture; it's a quick connectivity snapshot.
        </p>
        {browserInfo && (
          <table>
            <tbody>
              <tr>
                <td className="muted">Online</td>
                <td>{browserInfo.online ? 'Yes' : 'No'}</td>
              </tr>
              {browserInfo.effectiveType && (
                <tr>
                  <td className="muted">Effective connection type</td>
                  <td>{browserInfo.effectiveType}</td>
                </tr>
              )}
              {browserInfo.downlinkMbps !== undefined && (
                <tr>
                  <td className="muted">Estimated downlink</td>
                  <td>{browserInfo.downlinkMbps} Mb/s</td>
                </tr>
              )}
              {browserInfo.rttMs !== undefined && (
                <tr>
                  <td className="muted">Estimated RTT</td>
                  <td>{browserInfo.rttMs} ms</td>
                </tr>
              )}
              <tr>
                <td className="muted">User agent</td>
                <td className="mono small" style={{ whiteSpace: 'normal' }}>
                  {browserInfo.userAgent}
                </td>
              </tr>
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <h3>Why can't this website capture live traffic?</h3>
        <p className="small muted">
          Browsers deliberately sandbox web pages away from raw sockets and device network interfaces — there is no
          web API to capture packets flowing in or out of your device. That's a browser security boundary, not a
          limitation of this app. This page itself still cannot capture anything on its own.
        </p>
        <p className="small muted">
          Two ways around it: import a .pcap/.pcapng file (captured with Wireshark, tcpdump, or your router) and this
          app will analyze it fully offline, or run the <strong>local capture bridge</strong> on your own machine —
          it launches <code>tshark</code> for you and streams packets to the <Link to="/live">Live Capture</Link>{' '}
          page over a token-protected local connection, so the rest of this app works on live traffic too.
        </p>
      </div>

      {analysis ? (
        <div className="card stack">
          <h3>Capture health findings</h3>
          {analysis.findings.map((f) => (
            <div key={f.id} className="card" style={{ background: 'var(--bg-elevated-2)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <strong>{f.title}</strong>
                <span className={`badge ${SEVERITY_BADGE[f.severity]}`}>{f.severity}</span>
              </div>
              <p className="small muted" style={{ marginTop: 6 }}>
                {f.detail}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <div className="card muted small">Import a capture file to see capture-specific health findings here.</div>
      )}
    </div>
  )
}
