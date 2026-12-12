// Manages the WebSocket connection to a local capture bridge (see live-bridge/)
// and feeds decoded packets into the shared captureStore, so every existing
// analysis page (Dashboard, Statistics, TCP/DNS analyzers, Diagnostics,
// Packet Analyzer) works unmodified on live data, exactly as it does on an
// imported file.
import { create } from 'zustand'
import { PcapStreamDecoder, type RawPacket } from '../packet-engine'
import { useCaptureStore, LIVE_CAPTURE_SOFT_LIMIT } from './captureStore'

export type LiveConnectionStatus = 'idle' | 'connecting' | 'connected' | 'capturing' | 'error'

export interface BridgeInterface {
  name: string
  description: string
}

interface LiveCaptureState {
  status: LiveConnectionStatus
  wsUrl: string
  token: string
  error: string | null
  interfaces: BridgeInterface[]
  selectedInterface: string
  bpfFilter: string
  packetsCaptured: number
  bytesCaptured: number
  softLimitWarning: boolean

  setWsUrl: (url: string) => void
  setToken: (token: string) => void
  setSelectedInterface: (name: string) => void
  setBpfFilter: (filter: string) => void
  connect: () => void
  disconnect: () => void
  startCapture: () => void
  stopCapture: () => void
}

let socket: WebSocket | null = null
let decoder: PcapStreamDecoder | null = null
let pendingPackets: RawPacket[] = []
let flushTimer: ReturnType<typeof setInterval> | null = null

const FLUSH_INTERVAL_MS = 400

function clearFlushTimer() {
  if (flushTimer !== null) {
    clearInterval(flushTimer)
    flushTimer = null
  }
}

export const useLiveCaptureStore = create<LiveCaptureState>()((set, get) => ({
  status: 'idle',
  wsUrl: 'ws://localhost:8765',
  token: '',
  error: null,
  interfaces: [],
  selectedInterface: '',
  bpfFilter: '',
  packetsCaptured: 0,
  bytesCaptured: 0,
  softLimitWarning: false,

  setWsUrl: (url) => set({ wsUrl: url }),
  setToken: (token) => set({ token }),
  setSelectedInterface: (name) => set({ selectedInterface: name }),
  setBpfFilter: (filter) => set({ bpfFilter: filter }),

  connect: () => {
    const { wsUrl, token } = get()
    if (socket) {
      socket.close()
      socket = null
    }
    set({ status: 'connecting', error: null, interfaces: [] })

    let ws: WebSocket
    try {
      const url = new URL(wsUrl)
      url.searchParams.set('token', token)
      ws = new WebSocket(url.toString())
    } catch {
      set({ status: 'error', error: 'That is not a valid WebSocket URL (expected something like ws://localhost:8765).' })
      return
    }
    ws.binaryType = 'arraybuffer'
    socket = ws

    ws.onopen = () => {
      set({ status: 'connected' })
    }
    ws.onclose = (event) => {
      socket = null
      clearFlushTimer()
      // Flush anything the periodic timer hasn't gotten to yet (same reason as
      // disconnect/stopCapture): the connection can end here just as abruptly as
      // from a user action, and shouldn't drop already-arrived packets either.
      if (pendingPackets.length > 0) {
        const batch = pendingPackets
        pendingPackets = []
        useCaptureStore.getState().appendPackets(batch)
      }
      set((state) => {
        if (state.status === 'error') return state
        if (event.code === 4001) {
          return { status: 'idle', error: 'Connection rejected by the bridge (bad token or disallowed origin).' }
        }
        // A clean close (code 1000) is always the result of our own disconnect(),
        // which already set status to 'idle' before calling socket.close() - so by
        // the time this fires, state.status is 'idle' and this branch is skipped.
        // Reaching here with status still 'capturing'/'connected' and an unclean
        // close means the bridge process (or its connection) went away on its own.
        if (!event.wasClean && (state.status === 'capturing' || state.status === 'connected')) {
          return {
            status: 'idle',
            error:
              'Lost connection to the capture bridge unexpectedly (it may have been stopped or crashed). Reconnect to resume.',
          }
        }
        return { status: 'idle', error: null }
      })
    }
    ws.onerror = () => {
      set({ status: 'error', error: 'Could not reach the capture bridge. Is it running, and is the URL correct?' })
    }
    ws.onmessage = (event) => {
      if (typeof event.data === 'string') {
        handleControlMessage(event.data, set)
      } else {
        const buffer = event.data as ArrayBuffer
        if (!decoder) return
        const newPackets = decoder.push(new Uint8Array(buffer))
        if (!decoder.streamHeader && decoder.warnings.length >= 3) {
          set({
            error:
              "The bridge's capture stream doesn't look like classic pcap data (unrecognized header). " +
              'Check that the bridge and tshark are up to date and can run `tshark -F pcap`.',
          })
        }
        if (newPackets.length > 0) {
          pendingPackets.push(...newPackets)
          const bytes = newPackets.reduce((sum, p) => sum + p.capturedLength, 0)
          set((state) => ({
            packetsCaptured: state.packetsCaptured + newPackets.length,
            bytesCaptured: state.bytesCaptured + bytes,
            softLimitWarning: state.packetsCaptured + newPackets.length > LIVE_CAPTURE_SOFT_LIMIT,
          }))
        }
      }
    }
  },

  disconnect: () => {
    if (socket) {
      try {
        socket.send(JSON.stringify({ type: 'stop' }))
      } catch {
        // socket may already be closing; ignore
      }
      socket.close()
      socket = null
    }
    clearFlushTimer()
    // Flush anything the periodic timer hasn't gotten to yet, same as stopCapture,
    // so disconnecting mid-capture doesn't silently drop packets that already
    // arrived and were counted in packetsCaptured/bytesCaptured.
    if (pendingPackets.length > 0) {
      const batch = pendingPackets
      pendingPackets = []
      useCaptureStore.getState().appendPackets(batch)
    }
    decoder = null
    set({ status: 'idle', error: null })
  },

  startCapture: () => {
    const { selectedInterface, bpfFilter } = get()
    if (!socket || !selectedInterface) return
    decoder = new PcapStreamDecoder()
    pendingPackets = []
    useCaptureStore.getState().startNewCapture({
      fileName: `Live capture - ${selectedInterface}`,
      fileSizeBytes: 0,
      format: 'live',
      linkType: 'ethernet',
      snapLen: 262144,
      byteOrder: 'le',
      tsResolution: 'us',
    })
    socket.send(JSON.stringify({ type: 'start', interface: selectedInterface, filter: bpfFilter || undefined }))
    set({ status: 'capturing', error: null, packetsCaptured: 0, bytesCaptured: 0, softLimitWarning: false })
    clearFlushTimer()
    flushTimer = setInterval(() => {
      if (pendingPackets.length === 0) return
      const batch = pendingPackets
      pendingPackets = []
      useCaptureStore.getState().appendPackets(batch)
    }, FLUSH_INTERVAL_MS)
  },

  stopCapture: () => {
    if (socket) {
      socket.send(JSON.stringify({ type: 'stop' }))
    }
    clearFlushTimer()
    // Flush anything left over so the final packet count is accurate.
    if (pendingPackets.length > 0) {
      const batch = pendingPackets
      pendingPackets = []
      useCaptureStore.getState().appendPackets(batch)
    }
    set({ status: 'connected' })
  },
}))

function handleControlMessage(raw: string, set: (partial: Partial<LiveCaptureState>) => void) {
  let msg: Record<string, unknown>
  try {
    msg = JSON.parse(raw)
  } catch {
    return
  }
  switch (msg.type) {
    case 'interfaces':
      set({ interfaces: (msg.interfaces as BridgeInterface[]) ?? [] })
      break
    case 'error':
      set({ error: typeof msg.message === 'string' ? msg.message : 'The bridge reported an error.' })
      break
    case 'stopped':
      set({ status: 'connected' })
      break
    default:
      break
  }
}
