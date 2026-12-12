function toAscii(byte: number): string {
  return byte >= 0x20 && byte < 0x7f ? String.fromCharCode(byte) : '.'
}

export function HexDump({ data, highlightRange }: { data: Uint8Array; highlightRange?: [number, number] }) {
  const rows: { offset: number; bytes: number[] }[] = []
  for (let i = 0; i < data.length; i += 16) {
    rows.push({ offset: i, bytes: Array.from(data.subarray(i, i + 16)) })
  }

  return (
    <div className="mono small scroll-area" style={{ maxHeight: 280 }}>
      {rows.map((row) => (
        <div key={row.offset} style={{ display: 'flex', gap: 12, padding: '1px 0', whiteSpace: 'pre' }}>
          <span className="muted">{row.offset.toString(16).padStart(4, '0')}</span>
          <span>
            {row.bytes.map((b, i) => {
              const absoluteIndex = row.offset + i
              const isHighlighted =
                highlightRange && absoluteIndex >= highlightRange[0] && absoluteIndex < highlightRange[1]
              return (
                <span
                  key={i}
                  style={{
                    background: isHighlighted ? 'color-mix(in srgb, var(--accent) 30%, transparent)' : undefined,
                  }}
                >
                  {b.toString(16).padStart(2, '0')}{' '}
                </span>
              )
            })}
            {row.bytes.length < 16 && '   '.repeat(16 - row.bytes.length)}
          </span>
          <span className="muted">{row.bytes.map(toAscii).join('')}</span>
        </div>
      ))}
    </div>
  )
}
