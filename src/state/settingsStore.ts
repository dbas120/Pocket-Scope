import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ThemeMode = 'dark' | 'light' | 'system'

interface SettingsState {
  theme: ThemeMode
  aiApiKey: string
  aiConsent: boolean
  filterHistory: string[]
  setTheme: (theme: ThemeMode) => void
  setAiApiKey: (key: string) => void
  setAiConsent: (consent: boolean) => void
  pushFilterHistory: (expression: string) => void
  clearAiApiKey: () => void
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      theme: 'system',
      aiApiKey: '',
      aiConsent: false,
      filterHistory: [],
      setTheme: (theme) => set({ theme }),
      setAiApiKey: (aiApiKey) => set({ aiApiKey }),
      setAiConsent: (aiConsent) => set({ aiConsent }),
      clearAiApiKey: () => set({ aiApiKey: '', aiConsent: false }),
      pushFilterHistory: (expression) => {
        if (!expression.trim()) return
        const history = [expression, ...get().filterHistory.filter((e) => e !== expression)].slice(0, 20)
        set({ filterHistory: history })
      },
    }),
    { name: 'packetscope-settings' },
  ),
)
