import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCaptureStore } from '../state/captureStore'
import { useSettingsStore } from '../state/settingsStore'
import { askAssistant, type AssistantMessage } from '../ai/assistant'

export function Assistant() {
  const analysis = useCaptureStore((s) => s.analysis)
  const apiKey = useSettingsStore((s) => s.aiApiKey)
  const consent = useSettingsStore((s) => s.aiConsent)
  const [messages, setMessages] = useState<AssistantMessage[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)

  const send = async () => {
    const question = input.trim()
    if (!question || busy) return
    setInput('')
    setMessages((m) => [...m, { role: 'user', text: question }])
    setBusy(true)
    try {
      const reply = await askAssistant(question, analysis?.summary ?? null, {
        apiKey: apiKey || undefined,
        consentToSendCaptureData: consent,
        history: messages,
      })
      setMessages((m) => [...m, { role: 'assistant', text: reply.text }])
    } finally {
      setBusy(false)
    }
  }

  const usingExternalAi = Boolean(apiKey && consent)

  return (
    <div className="page stack">
      <div>
        <h1>AI Network Assistant</h1>
        <p className="muted small">
          {usingExternalAi
            ? 'Bring-your-own-key mode is on: your questions and a text summary of this capture (never raw packet bytes) are sent to the configured AI API.'
            : 'Running fully offline using local rule-based analysis of the loaded capture. Add an API key and consent in Settings to enable open-ended AI answers.'}
        </p>
      </div>

      {!analysis && (
        <div className="card small muted">
          No capture loaded — I can still answer general questions, but import a file from{' '}
          <Link to="/import">PCAP Importer</Link> for capture-specific answers.
        </div>
      )}

      <div className="card stack" style={{ minHeight: 320 }}>
        {messages.length === 0 && (
          <div className="muted small">
            Try: "any DNS problems?", "who are the top talkers?", "how many packets?", or "is this capture healthy?"
          </div>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            style={{
              alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
              maxWidth: '85%',
              background: m.role === 'user' ? 'var(--accent)' : 'var(--bg-elevated-2)',
              color: m.role === 'user' ? 'var(--accent-contrast)' : 'var(--text)',
              padding: '10px 14px',
              borderRadius: 12,
              whiteSpace: 'pre-wrap',
              fontSize: 14,
            }}
          >
            {m.text}
          </div>
        ))}
        {busy && <div className="muted small">Thinking…</div>}
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        <input
          className="input"
          placeholder="Ask about this capture…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
        />
        <button className="btn btn-primary" onClick={send} disabled={busy}>
          Send
        </button>
      </div>
    </div>
  )
}
