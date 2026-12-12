import { useEffect } from 'react'
import { HashRouter, Routes, Route } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { Dashboard } from './pages/Dashboard'
import { PacketAnalyzer } from './pages/PacketAnalyzer'
import { Statistics } from './pages/Statistics'
import { TcpAnalyzerPage } from './pages/TcpAnalyzer'
import { DnsAnalyzerPage } from './pages/DnsAnalyzer'
import { PcapImporter } from './pages/PcapImporter'
import { LiveCapture } from './pages/LiveCapture'
import { Diagnostics } from './pages/Diagnostics'
import { Assistant } from './pages/Assistant'
import { Settings } from './pages/Settings'
import { useSettingsStore } from './state/settingsStore'

export function App() {
  const theme = useSettingsStore((s) => s.theme)

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'system') root.removeAttribute('data-theme')
    else root.setAttribute('data-theme', theme)
  }, [theme])

  return (
    <HashRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/analyzer" element={<PacketAnalyzer />} />
          <Route path="/statistics" element={<Statistics />} />
          <Route path="/tcp" element={<TcpAnalyzerPage />} />
          <Route path="/dns" element={<DnsAnalyzerPage />} />
          <Route path="/import" element={<PcapImporter />} />
          <Route path="/live" element={<LiveCapture />} />
          <Route path="/diagnostics" element={<Diagnostics />} />
          <Route path="/assistant" element={<Assistant />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
