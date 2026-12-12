import { useState } from 'react'
import { useCaptureStore } from '../state/captureStore'
import { useSettingsStore } from '../state/settingsStore'
import { suggestFilterFromText } from '../ai/nlFilterEngine'
import { Icon } from './Icon'

export function FilterBar() {
  const filterExpression = useCaptureStore((s) => s.filterExpression)
  const filterError = useCaptureStore((s) => s.filterError)
  const setFilter = useCaptureStore((s) => s.setFilter)
  const pushFilterHistory = useSettingsStore((s) => s.pushFilterHistory)
  const filterHistory = useSettingsStore((s) => s.filterHistory)

  const [aiOpen, setAiOpen] = useState(false)
  const [aiQuery, setAiQuery] = useState('')
  const [aiExplanation, setAiExplanation] = useState<string | null>(null)
  const [historyOpen, setHistoryOpen] = useState(false)

  const runAiSuggestion = () => {
    const suggestion = suggestFilterFromText(aiQuery)
    setAiExplanation(suggestion.explanation)
    if (suggestion.expression) {
      setFilter(suggestion.expression)
      pushFilterHistory(suggestion.expression)
    }
  }

  return (
    <div className="stack" style={{ gap: 8 }}>
      <div style={{ display: 'flex', gap: 8 }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <input
            className="input mono"
            placeholder='e.g. tcp.port == 443 or dns.flags.response == true'
            value={filterExpression}
            onChange={(e) => setFilter(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && filterExpression.trim()) pushFilterHistory(filterExpression)
            }}
            onFocus={() => setHistoryOpen(true)}
            onBlur={() => setTimeout(() => setHistoryOpen(false), 150)}
            style={{ borderColor: filterError ? 'var(--danger)' : undefined }}
          />
          {historyOpen && filterHistory.length > 0 && (
            <div className="card" style={{ position: 'absolute', top: '110%', left: 0, right: 0, zIndex: 10, padding: 6 }}>
              {filterHistory.slice(0, 8).map((h) => (
                <div
                  key={h}
                  className="nav-link mono small"
                  style={{ padding: '6px 8px' }}
                  onClick={() => {
                    setFilter(h)
                    setHistoryOpen(false)
                  }}
                >
                  {h}
                </div>
              ))}
            </div>
          )}
        </div>
        <button className="btn" onClick={() => setAiOpen((v) => !v)} title="AI filter search">
          <Icon name="assistant" size={16} />
          AI
        </button>
      </div>
      {filterError && <div className="small" style={{ color: 'var(--danger)' }}>{filterError}</div>}

      {aiOpen && (
        <div className="card stack" style={{ gap: 8 }}>
          <div className="muted small">
            Describe the traffic you want in plain English. This runs fully offline in your browser (see Settings to
            optionally enable a bring-your-own-key AI for open-ended questions in the Assistant tab).
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="input"
              placeholder="e.g. show DNS failures, or traffic to 93.184.216.34"
              value={aiQuery}
              onChange={(e) => setAiQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && runAiSuggestion()}
            />
            <button className="btn btn-primary" onClick={runAiSuggestion}>
              Generate
            </button>
          </div>
          {aiExplanation && <div className="small muted">{aiExplanation}</div>}
        </div>
      )}
    </div>
  )
}
