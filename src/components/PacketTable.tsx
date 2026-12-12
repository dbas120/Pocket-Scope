import type { ParsedPacket } from '../packet-engine/types'

const MAX_RENDERED = 2000

const PROTOCOL_BADGE: Record<string, string> = {
  TCP: 'badge-info',
  UDP: 'badge-info',
  DNS: 'badge-accent',
  ARP: 'badge-warning',
  ICMP: 'badge-warning',
  ICMPv6: 'badge-warning',
}

export function PacketTable({
  packets,
  selectedIndex,
  onSelect,
}: {
  packets: ParsedPacket[]
  selectedIndex: number | null
  onSelect: (index: number) => void
}) {
  const shown = packets.slice(0, MAX_RENDERED)

  return (
    <div className="stack" style={{ gap: 6 }}>
      {packets.length > MAX_RENDERED && (
        <div className="small muted">
          Showing the first {MAX_RENDERED} of {packets.length} matching packets. Narrow your filter to see the rest.
        </div>
      )}
      <div className="scroll-area card" style={{ padding: 0, maxHeight: '60vh' }}>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Time (ms)</th>
              <th>Source</th>
              <th>Destination</th>
              <th>Protocol</th>
              <th>Length</th>
              <th>Info</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => (
              <tr
                key={p.index}
                className={`row-selectable${selectedIndex === p.index ? ' row-selected' : ''}`}
                onClick={() => onSelect(p.index)}
              >
                <td className="mono">{p.index + 1}</td>
                <td className="mono">{p.timestampMs.toFixed(3)}</td>
                <td className="mono">
                  {p.srcAddr}
                  {p.srcPort ? `:${p.srcPort}` : ''}
                </td>
                <td className="mono">
                  {p.dstAddr}
                  {p.dstPort ? `:${p.dstPort}` : ''}
                </td>
                <td>
                  <span className={`badge ${PROTOCOL_BADGE[p.protocol] ?? ''}`}>{p.protocol}</span>
                </td>
                <td className="mono">{p.originalLength}</td>
                <td style={{ maxWidth: 360, overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.info}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 && <div className="muted small" style={{ padding: 16 }}>No packets match this filter.</div>}
      </div>
    </div>
  )
}
