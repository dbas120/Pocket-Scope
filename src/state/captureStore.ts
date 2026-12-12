import { create } from 'zustand'
import { parseCaptureFileFromBlob, dissectPacket, type Capture, type CaptureMeta, type RawPacket } from '../packet-engine'
import { analyzeCapture, type FullAnalysis } from '../analysis'
import { applyFilter } from '../filters'

/** Live captures can grow large fast; warn (but don't hard-stop) past this many packets. */
export const LIVE_CAPTURE_SOFT_LIMIT = 200_000

interface CaptureState {
  capture: Capture | null
  analysis: FullAnalysis | null
  loading: boolean
  error: string | null
  filterExpression: string
  filterError: string | null
  selectedPacketIndex: number | null
  loadFile: (file: File) => Promise<void>
  clear: () => void
  setFilter: (expression: string) => void
  selectPacket: (index: number | null) => void
  /** Begins a new empty capture (used by the Live Capture page) with the given metadata. */
  startNewCapture: (meta: CaptureMeta) => void
  /** Dissects and appends raw packets to the in-progress capture, then re-runs analysis. */
  appendPackets: (rawPackets: RawPacket[]) => void
}

export const useCaptureStore = create<CaptureState>()((set, get) => ({
  capture: null,
  analysis: null,
  loading: false,
  error: null,
  filterExpression: '',
  filterError: null,
  selectedPacketIndex: null,

  loadFile: async (file: File) => {
    set({ loading: true, error: null })
    try {
      const capture = await parseCaptureFileFromBlob(file)
      const analysis = analyzeCapture(capture)
      set({ capture, analysis, loading: false, selectedPacketIndex: null, filterExpression: '', filterError: null })
    } catch (err) {
      set({ loading: false, error: err instanceof Error ? err.message : String(err) })
    }
  },

  clear: () => set({ capture: null, analysis: null, error: null, filterExpression: '', filterError: null, selectedPacketIndex: null }),

  setFilter: (expression: string) => {
    const capture = get().capture
    if (!capture) {
      set({ filterExpression: expression, filterError: null })
      return
    }
    const result = applyFilter(capture.packets, expression)
    set({ filterExpression: expression, filterError: result.ok ? null : result.error ?? 'Invalid filter' })
  },

  selectPacket: (index: number | null) => set({ selectedPacketIndex: index }),

  startNewCapture: (meta: CaptureMeta) => {
    const capture: Capture = { meta, packets: [], parseWarnings: [] }
    set({
      capture,
      analysis: analyzeCapture(capture),
      loading: false,
      error: null,
      filterExpression: '',
      filterError: null,
      selectedPacketIndex: null,
    })
  },

  appendPackets: (rawPackets: RawPacket[]) => {
    if (rawPackets.length === 0) return
    const current = get().capture
    if (!current) return
    const nextIndexBase = current.packets.length
    const newlyDissected = rawPackets.map((raw, i) =>
      dissectPacket({ ...raw, index: nextIndexBase + i }, current.meta.linkType),
    )
    const capture: Capture = { ...current, packets: [...current.packets, ...newlyDissected] }
    set({ capture, analysis: analyzeCapture(capture) })
  },
}))
