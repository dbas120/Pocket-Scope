import { useState } from 'react'
import { useSettingsStore, type ThemeMode } from '../state/settingsStore'
import { useCaptureStore } from '../state/captureStore'

function applyTheme(theme: ThemeMode) {
  const root = document.documentElement
  if (theme === 'system') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', theme)
}

export function Settings() {
  const theme = useSettingsStore((s) => s.theme)
  const setTheme = useSettingsStore((s) => s.setTheme)
  const aiApiKey = useSettingsStore((s) => s.aiApiKey)
  const setAiApiKey = useSettingsStore((s) => s.setAiApiKey)
  const aiConsent = useSettingsStore((s) => s.aiConsent)
  const setAiConsent = useSettingsStore((s) => s.setAiConsent)
  const clearAiApiKey = useSettingsStore((s) => s.clearAiApiKey)
  const filterHistory = useSettingsStore((s) => s.filterHistory)
  const clearCapture = useCaptureStore((s) => s.clear)

  const [keyDraft, setKeyDraft] = useState(aiApiKey)

  return (
    <div className="page stack">
      <h1>Settings</h1>

      <div className="card stack">
        <h3>Appearance</h3>
        <div style={{ display: 'flex', gap: 8 }}>
          {(['system', 'dark', 'light'] as ThemeMode[]).map((t) => (
            <button
              key={t}
              className={`btn${theme === t ? ' btn-primary' : ''}`}
              onClick={() => {
                setTheme(t)
                applyTheme(t)
              }}
            >
              {t[0].toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="card stack">
        <h3>AI Assistant (optional, bring your own key)</h3>
        <p className="small muted">
          By default, the AI filter search bar and network assistant run entirely offline using local rule-based
          logic — no capture data ever leaves your browser. If you provide your own Anthropic API key below and
          explicitly turn on consent, the Assistant tab will additionally send a short text summary of the loaded
          capture (protocol counts, top talkers, diagnostic findings — never raw packet bytes) to the Anthropic API
          to answer open-ended questions. The key is stored only in this browser's local storage and is never sent
          anywhere except directly to api.anthropic.com from your device.
        </p>
        <input
          className="input mono"
          type="password"
          placeholder="sk-ant-..."
          value={keyDraft}
          onChange={(e) => setKeyDraft(e.target.value)}
        />
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-primary" onClick={() => setAiApiKey(keyDraft)} disabled={keyDraft === aiApiKey}>
            Save key
          </button>
          <button
            className="btn"
            onClick={() => {
              clearAiApiKey()
              setKeyDraft('')
            }}
          >
            Remove key
          </button>
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
          <input type="checkbox" checked={aiConsent} onChange={(e) => setAiConsent(e.target.checked)} />
          I consent to sending a text summary of my loaded capture to the configured AI API when I use the
          Assistant tab.
        </label>
      </div>

      <div className="card stack">
        <h3>Data</h3>
        <p className="small muted">
          The loaded capture lives only in this tab's memory and is cleared on refresh. Filter history and these
          settings are saved to this browser's local storage.
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn" onClick={clearCapture}>
            Clear loaded capture
          </button>
          <button
            className="btn"
            onClick={() => useSettingsStore.setState({ filterHistory: [] })}
            disabled={filterHistory.length === 0}
          >
            Clear filter history ({filterHistory.length})
          </button>
        </div>
      </div>

      <div className="card stack">
        <h3>Install as an app</h3>
        <p className="small muted">
          PacketScope Mobile is a Progressive Web App. On Android/desktop Chrome or Edge, use the browser menu's
          "Install app" / "Add to Home screen" option. On iOS Safari, use Share → Add to Home Screen. Once installed
          it opens full-screen and the interface works offline (capture files still need to be opened fresh each
          session).
        </p>
      </div>

      <div className="muted small">PacketScope Mobile — web edition. Source on GitHub.</div>
    </div>
  )
}
