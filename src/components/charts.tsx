export function BarList({
  items,
  formatValue = (v: number) => String(v),
}: {
  items: { label: string; value: number }[]
  formatValue?: (v: number) => string
}) {
  const max = Math.max(1, ...items.map((i) => i.value))
  return (
    <div className="stack" style={{ gap: 8 }}>
      {items.map((item) => (
        <div key={item.label}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span className="mono">{item.label}</span>
            <span className="muted">{formatValue(item.value)}</span>
          </div>
          <div style={{ height: 6, background: 'var(--bg-elevated-2)', borderRadius: 4, marginTop: 4 }}>
            <div
              style={{
                height: '100%',
                width: `${(item.value / max) * 100}%`,
                background: 'var(--accent)',
                borderRadius: 4,
              }}
            />
          </div>
        </div>
      ))}
      {items.length === 0 && <div className="muted small">No data</div>}
    </div>
  )
}

export function Timeline({ buckets }: { buckets: { bucketStartMs: number; bytes: number; packets: number }[] }) {
  if (buckets.length === 0) return <div className="muted small">No data</div>
  const width = 600
  const height = 120
  const max = Math.max(1, ...buckets.map((b) => b.bytes))
  const step = width / buckets.length
  const points = buckets.map((b, i) => {
    const x = i * step + step / 2
    const y = height - (b.bytes / max) * (height - 10) - 2
    return `${x},${y}`
  })
  const areaPoints = `0,${height} ${points.join(' ')} ${width},${height}`

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }} preserveAspectRatio="none">
      <polygon points={areaPoints} fill="color-mix(in srgb, var(--accent) 20%, transparent)" />
      <polyline points={points.join(' ')} fill="none" stroke="var(--accent)" strokeWidth={2} />
    </svg>
  )
}
