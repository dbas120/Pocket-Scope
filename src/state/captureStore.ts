import { create } from 'zustand'
import { parseCaptureFileFromBlob, type Capture } from '../packet-engine'
import { analyzeCapture, type FullAnalysis } from '../analysis'
import { applyFilter } from '../filters'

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
}))
