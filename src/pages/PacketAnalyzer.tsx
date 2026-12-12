import { useMemo } from 'react'
import { useCaptureStore } from '../state/captureStore'
import { FilterBar } from '../components/FilterBar'
import { PacketTable } from '../components/PacketTable'
import { PacketDetail } from '../components/PacketDetail'
import { EmptyState } from '../components/EmptyState'
import { applyFilter } from '../filters'

export function PacketAnalyzer() {
  const capture = useCaptureStore((s) => s.capture)
  const filterExpression = useCaptureStore((s) => s.filterExpression)
  const selectedIndex = useCaptureStore((s) => s.selectedPacketIndex)
  const selectPacket = useCaptureStore((s) => s.selectPacket)

  const packets = useMemo(() => {
    if (!capture) return []
    if (!filterExpression.trim()) return capture.packets
    const result = applyFilter(capture.packets, filterExpression)
    return result.ok ? result.matched ?? capture.packets : capture.packets
  }, [capture, filterExpression])

  if (!capture) {
    return (
      <div className="page">
        <h1>Packet Analyzer</h1>
        <EmptyState />
      </div>
    )
  }

  const selected = selectedIndex !== null ? capture.packets[selectedIndex] : null

  return (
    <div className="page stack">
      <div>
        <h1>Packet Analyzer</h1>
        <p className="muted">{packets.length.toLocaleString()} of {capture.packets.length.toLocaleString()} packets shown</p>
      </div>
      <FilterBar />
      <div className="analyzer-layout">
        <PacketTable packets={packets} selectedIndex={selectedIndex} onSelect={selectPacket} />
        <div className="card scroll-area" style={{ maxHeight: '70vh' }}>
          {selected ? <PacketDetail packet={selected} /> : <div className="muted small">Select a packet to inspect its layers and raw bytes.</div>}
        </div>
      </div>
    </div>
  )
}
