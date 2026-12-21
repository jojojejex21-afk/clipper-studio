import type { SubtitleCue, SubtitleStyle } from '@/types'

interface SubtitleOverlayProps {
  cues: SubtitleCue[]
  style: SubtitleStyle
  currentTime: number
}

export function SubtitleOverlay({ cues, style, currentTime }: SubtitleOverlayProps) {
  const active = cues.find(
    (c) => currentTime >= c.startSec && currentTime < c.endSec,
  )
  if (!active) return null

  const posClass =
    style.position === 'top'
      ? 'top-6'
      : style.position === 'center'
        ? 'top-1/2 -translate-y-1/2'
        : 'bottom-8'

  const words = active.words
  const textShadow = style.shadow
    ? `0 2px 4px ${style.outlineColor}, 0 0 ${style.outlineWidth}px ${style.outlineColor}`
    : `${style.outlineWidth}px ${style.outlineWidth}px 0 ${style.outlineColor}`

  return (
    <div
      className={`pointer-events-none absolute inset-x-0 flex justify-center px-4 ${posClass}`}
    >
      <div
        className={[
          'max-w-[90%] text-center rounded-lg px-3 py-1.5 leading-snug',
          style.animation === 'fade' ? 'animate-pulse' : '',
          style.animation === 'pop' ? 'transition-transform' : '',
        ].join(' ')}
        style={{
          fontFamily: style.fontFamily,
          fontSize: style.fontSize,
          color: style.color,
          backgroundColor: style.backgroundColor,
          textShadow,
        }}
      >
        {words && words.length > 0 ? (
          words.map((w, i) => {
            const on =
              currentTime >= w.startSec && currentTime < w.endSec
            return (
              <span
                key={`${w.word}-${i}`}
                style={{
                  color: on ? style.highlightColor : style.color,
                  fontWeight: on ? 700 : 500,
                }}
              >
                {w.word}
                {i < words.length - 1 ? ' ' : ''}
              </span>
            )
          })
        ) : (
          active.text
        )}
      </div>
    </div>
  )
}
