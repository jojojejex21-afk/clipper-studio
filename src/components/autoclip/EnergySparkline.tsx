interface EnergySparklineProps {
  data: number[]
  height?: number
  className?: string
  markerStarts?: number[]
  hopSec?: number
  durationSec?: number
}

export function EnergySparkline({
  data,
  height = 48,
  className = '',
  markerStarts = [],
  hopSec: _hopSec = 0.5,
  durationSec = 0,
}: EnergySparklineProps) {
  if (!data.length) {
    return (
      <div
        className={`rounded-lg bg-cs-bg border border-cs-border ${className}`}
        style={{ height }}
      />
    )
  }

  const max = Math.max(...data, 1e-6)
  const w = 300
  const h = height
  const step = w / Math.max(1, data.length - 1)
  const points = data
    .map((v, i) => {
      const x = i * step
      const y = h - (v / max) * (h - 4) - 2
      return `${x},${y}`
    })
    .join(' ')

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={`w-full rounded-lg bg-cs-bg border border-cs-border ${className}`}
      style={{ height }}
      preserveAspectRatio="none"
    >
      <polyline
        fill="none"
        stroke="rgba(212,175,55,0.85)"
        strokeWidth="1.5"
        points={points}
      />
      {durationSec > 0 &&
        markerStarts.map((s, i) => {
          const x = (s / durationSec) * w
          return (
            <line
              key={i}
              x1={x}
              x2={x}
              y1={0}
              y2={h}
              stroke="rgba(139,92,246,0.7)"
              strokeWidth="1"
              strokeDasharray="3 2"
            />
          )
        })}
    </svg>
  )
}
