import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveCaptureStore } from '../state/liveCaptureStore'
import { useCaptureStore, LIVE_CAPTURE_SOFT_LIMIT } from '../state/captureStore'
import { writeClassicPcap } from '../packet-engine'
import { StatCard } from '../components/StatCard'

function downloadPcap() {
  const capture = useCaptureStore.getState().capture
  if (!capture) return
  const bytes = writeClassicPcap(
    capture.packets.map((p) => ({
      timestampMs: p.timestampMs,
      capturedLength: p.capturedLength,
      originalLength: p.originalLength,
      raw: p.raw,
    })),
    capture.meta.linkType,
  )
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/vnd.tcpdump.pcap' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  a.href = url
  a.download = `packetscope-live-${stamp}.pcap`
  a.click()
  URL.revokeObjectURL(url)
}

export function LiveCapture() {
  const status = useLiveCaptureStore((s) => s.status)
  const wsUrl = useLiveCaptureStore((s) => s.wsUrl)
  const token = useLiveCaptureStore((s) => s.token)
  const error = useLiveCaptureStore((s) => s.error)
  const interfaces = useLiveCaptureStore((s) => s.interfaces)
  const selectedInterface = useLiveCaptureStore((s) => s.selectedInterface)
  const bpfFilter = useLiveCaptureStore((s) => s.bpfFilter)
  const packetsCaptured = useLiveCaptureStore((s) => s.packetsCaptured)
  const bytesCaptured = useLiveCaptureStore((s) => s.bytesCaptured)
  const softLimitWarning = useLiveCaptureStore((s) => s.softLimitWarning)
  const setWsUrl = useLiveCaptureStore((s) => s.setWsUrl)
  const setToken = useLiveCaptureStore((s) => s.setToken)
  const setSelectedInterface = useLiveCaptureStore((s) => s.setSelectedInterface)
  const setBpfFilter = useLiveCaptureStore((s) => s.setBpfFilter)
  const connect = useLiveCaptureStore((s) => s.connect)
  const disconnect = useLiveCaptureStore((s) => s.disconnect)
  const startCapture = useLiveCaptureStore((s) => s.startCapture)
  const stopCapture = useLiveCaptureStore((s) => s.stopCapture)
  const capture = useCaptureStore((s) => s.capture)
  const [showHelp, setShowHelp] = useState(true)

  const isLiveCapture = capture?.meta.format === 'live'

  return (
    <div className="page stack">
      <div>
        <h1>Live Capture</h1>
        <p className="muted">
          Capture real traffic by running a small local helper on your own machine, which streams packets here over a
          private, token-protected connection.
        </p>
      </div>

      {showHelp && (
        <div className="card stack">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <h3 style={{ margin: 0 }}>How this works</h3>
            <button className="btn" onClick={() => setShowHelp(false)}>
              Hide
            </button>
          </div>
          <p className="small muted">
            This website still can't open raw sockets — no browser can. The <code>live-bridge</code> folder in the
            PacketScope repository is a tiny Node.js program you run locally; it launches <code>tshark</code> (part
            of Wireshark) on a real interface and forwards the captured packets to this page over a WebSocket that
            only accepts connections from this app, with a one-time token. Nothing is sent anywhere else.
          </p>
          <pre className="mono small" style={{ background: 'var(--bg-elevated-2)', padding: 12, borderRadius: 8, overflowX: 'auto' }}>
{`cd live-bridge
npm install
node bridge.mjs`}
          </pre>
          <p className="small muted">
            It prints a WebSocket URL and a token — paste them in below. Full setup and security details are in{' '}
            <code>live-bridge/README.md</code>.
          </p>
        </div>
      )}

      <div className="card stack">
        <h3>Connection</h3>
        <div className="stack" style={{ gap: 8 }}>
          <label className="small muted" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            WebSocket URL
            <input
              className="input"
              value={wsUrl}
              onChange={(e) => setWsUrl(e.target.value)}
              disabled={status !== 'idle' && status !== 'error'}
              placeholder="ws://localhost:8765"
            />
          </label>
          <label className="small muted" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            Token
            <input
              className="input"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              disabled={status !== 'idle' && status !== 'error'}
              placeholder="paste the token the bridge printed"
            />
          </label>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          {status === 'idle' || status === 'error' ? (
            <button className="btn btn-primary" onClick={connect} disabled={!wsUrl || !token}>
              Connect
            </button>
          ) : (
            <button className="btn" onClick={disconnect}>
              Disconnect
            </button>
          )}
          <span className="small muted" style={{ alignSelf: 'center' }}>
            Status: {status}
          </span>
        </div>
        {error && <p className="small" style={{ color: 'var(--danger)' }}>{error}</p>}
      </div>

      {(status === 'connected' || status === 'capturing') && (
        <div className="card stack">
          <h3>Capture</h3>
          <div className="stack" style={{ gap: 8 }}>
            <label className="small muted" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              Interface
              <select
                className="input"
                value={selectedInterface}
                onChange={(e) => setSelectedInterface(e.target.value)}
                disabled={status === 'capturing'}
              >
                <option value="">Select an interface…</option>
                {interfaces.map((iface) => (
                  <option key={iface.name} value={iface.name}>
                    {iface.description}
                  </option>
                ))}
              </select>
            </label>
            {interfaces.length === 0 && (
              <p className="small muted">
                No interfaces yet — the bridge lists them right after you connect. If none appear, check the
                bridge's terminal output (it usually means tshark couldn't be found, or needs elevated permissions).
              </p>
            )}
            <label className="small muted" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              Capture filter (optional, BPF syntax)
              <input
                className="input"
                value={bpfFilter}
                onChange={(e) => setBpfFilter(e.target.value)}
                disabled={status === 'capturing'}
                placeholder="e.g. tcp port 443"
              />
            </label>
          </div>
          <div style={{ display: 'flex', gap: 12 }}>
            {status === 'capturing' ? (
              <button className="btn btn-primary" onClick={stopCapture}>
                Stop capture
              </button>
            ) : (
              <button className="btn btn-primary" onClick={startCapture} disabled={!selectedInterface}>
                Start capture
              </button>
            )}
          </div>
        </div>
      )}

      {isLiveCapture && (
        <>
          <div className="grid-stats">
            <StatCard label="Packets captured" value={packetsCaptured.toLocaleString()} />
            <StatCard label="Bytes captured" value={bytesCaptured.toLocaleString()} />
            <StatCard label="Interface" value={selectedInterface || '—'} />
          </div>
          {softLimitWarning && (
            <div className="card small" style={{ color: 'var(--warning)' }}>
              This capture has grown past {LIVE_CAPTURE_SOFT_LIMIT.toLocaleString()} packets. Long-running live captures are kept entirely in this tab's
              memory, so very large ones can slow the page down or exhaust memory — consider stopping and exporting.
            </div>
          )}
          <div className="card" style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <button className="btn" onClick={downloadPcap} disabled={!capture || capture.packets.length === 0}>
              Export as .pcap
            </button>
            <Link to="/analyzer" className="btn btn-primary">
              Open in Packet Analyzer
            </Link>
            <Link to="/statistics" className="btn">
              View statistics
            </Link>
          </div>
        </>
      )}
    </div>
  )
}
