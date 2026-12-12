import { Link } from 'react-router-dom'
import { useCaptureStore } from '../state/captureStore'
import { FileImporter } from '../components/FileImporter'

export function PcapImporter() {
  const capture = useCaptureStore((s) => s.capture)
  const clear = useCaptureStore((s) => s.clear)

  return (
    <div className="page stack">
      <div>
        <h1>PCAP Importer</h1>
        <p className="muted">
          Classic .pcap and .pcapng capture files are parsed entirely in your browser — nothing is uploaded anywhere.
        </p>
      </div>

      <FileImporter />

      {capture && (
        <div className="card stack">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0 }}>Loaded: {capture.meta.fileName}</h3>
            <button className="btn" onClick={clear}>
              Clear capture
            </button>
          </div>
          <table>
            <tbody>
              <tr>
                <td className="muted">Format</td>
                <td>{capture.meta.format}</td>
              </tr>
              <tr>
                <td className="muted">Link type</td>
                <td>{capture.meta.linkType}</td>
              </tr>
              <tr>
                <td className="muted">Snap length</td>
                <td>{capture.meta.snapLen}</td>
              </tr>
              <tr>
                <td className="muted">Byte order</td>
                <td>{capture.meta.byteOrder === 'le' ? 'little-endian' : 'big-endian'}</td>
              </tr>
              <tr>
                <td className="muted">Timestamp resolution</td>
                <td>{capture.meta.tsResolution}</td>
              </tr>
              <tr>
                <td className="muted">File size</td>
                <td>{capture.meta.fileSizeBytes.toLocaleString()} bytes</td>
              </tr>
              <tr>
                <td className="muted">Packets parsed</td>
                <td>{capture.packets.length.toLocaleString()}</td>
              </tr>
              {capture.meta.application && (
                <tr>
                  <td className="muted">Written by</td>
                  <td>{capture.meta.application}</td>
                </tr>
              )}
            </tbody>
          </table>
          {capture.parseWarnings.length > 0 && (
            <div className="stack" style={{ gap: 4 }}>
              <div className="muted small">Parse warnings</div>
              {capture.parseWarnings.map((w, i) => (
                <div key={i} className="small" style={{ color: 'var(--warning)' }}>
                  {w}
                </div>
              ))}
            </div>
          )}
          <div style={{ display: 'flex', gap: 12 }}>
            <Link to="/analyzer" className="btn btn-primary">
              Open in Packet Analyzer
            </Link>
            <Link to="/diagnostics" className="btn">
              View diagnostics
            </Link>
          </div>
        </div>
      )}

      <div className="card">
        <h3>Where do I get a capture file?</h3>
        <p className="small muted">
          Capture one with Wireshark, tcpdump (<code>tcpdump -w capture.pcap</code>), or your router/firewall's packet
          capture tool, then open the resulting .pcap/.pcapng file here. A browser can't capture live traffic on its
          own, but <Link to="/live">Live Capture</Link> can, via a small local helper that runs tshark for you — see
          that page for setup.
        </p>
      </div>
    </div>
  )
}
