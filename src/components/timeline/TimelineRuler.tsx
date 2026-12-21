interface TimelineRulerProps {
  durationSec: number
  pxPerSec: number
  currentTime: number
  onSeek: (t: number) => void
}

export function TimelineRuler({
  durationSec,
  pxPerSec,
  currentTime,
  onSeek,
}: TimelineRulerProps) {
  const width = Math.max(400, durationSec * pxPerSec + 40)
  const step = pxPerSec >= 60 ? 1 : pxPerSec >= 30 ? 2 : 5
  const marks: number[] = []
  for (let t = 0; t <= durationSec + 0.01; t += step) marks.push(t)

  return (
    <div
      className="relative h-7 border-b border-cs-border bg-cs-bg cursor-pointer select-none"
      style={{ width }}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect()
        const x = e.clientX - rect.left
        onSeek(Math.max(0, Math.min(durationSec, x / pxPerSec)))
      }}
    >
      {marks.map((t) => (
        <div
          key={t}
          className="absolute top-0 bottom-0 border-l border-cs-border/60"
          style={{ left: t * pxPerSec }}
        >
          <span className="absolute top-1 left-1 text-[9px] font-mono text-cs-text-dim">
            {format(t)}
          </span>
        </div>
      ))}
      <div
        className="absolute top-0 bottom-0 w-0.5 bg-cs-gold z-10 pointer-events-none"
        style={{ left: currentTime * pxPerSec }}
      />
    </div>
  )
}

function format(t: number) {
  const m = Math.floor(t / 60)
  const s = Math.floor(t % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}
