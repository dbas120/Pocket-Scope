import { useRef, useState } from 'react'
import { useCaptureStore } from '../state/captureStore'
import { Icon } from './Icon'

export function FileImporter() {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)
  const loadFile = useCaptureStore((s) => s.loadFile)
  const loading = useCaptureStore((s) => s.loading)
  const error = useCaptureStore((s) => s.error)

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0]
    if (!file) return
    void loadFile(file)
  }

  return (
    <div className="stack">
      <div
        className="card"
        style={{
          borderStyle: 'dashed',
          borderColor: dragOver ? 'var(--accent)' : 'var(--border)',
          textAlign: 'center',
          padding: '40px 20px',
          cursor: 'pointer',
        }}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          handleFiles(e.dataTransfer.files)
        }}
      >
        <Icon name="import" size={32} />
        <h3 style={{ marginTop: 12 }}>{loading ? 'Parsing capture…' : 'Drop a .pcap or .pcapng file here'}</h3>
        <p className="muted small">or click to browse — everything is parsed locally in your browser, nothing is uploaded</p>
        <input
          ref={inputRef}
          type="file"
          accept=".pcap,.pcapng,.cap"
          style={{ display: 'none' }}
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>
      {error && (
        <div className="card" style={{ borderColor: 'var(--danger)' }}>
          <strong style={{ color: 'var(--danger)' }}>Couldn't parse this file</strong>
          <p className="muted small" style={{ marginTop: 4 }}>
            {error}
          </p>
        </div>
      )}
    </div>
  )
}
