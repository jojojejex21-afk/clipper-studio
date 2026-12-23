import { useContainerScale } from '@/hooks/useContainerScale'
import { findActiveCue, layoutWords } from '@/services/subtitleLayout'
import type { SubtitleCue, SubtitleStyle } from '@/types'

interface SubtitleOverlayProps {
  cues: SubtitleCue[]
  style: SubtitleStyle
  currentTime: number
}

export function SubtitleOverlay({ cues, style, currentTime }: SubtitleOverlayProps) {
  const [ref, scale] = useContainerScale<HTMLDivElement>()
  const active = findActiveCue(cues, currentTime)
  const words = active ? layoutWords(active, currentTime, style) : []

  const topPct = style.position === 'top' ? 14 : style.position === 'center' ? 50 : 78
  const fontSize = style.fontSize * scale
  const hasBg = style.backgroundColor && style.backgroundColor !== 'transparent'

  return (
    <div ref={ref} className="pointer-events-none absolute inset-0">
      {active && words.length > 0 && (
        <div
          className="absolute inset-x-0 flex justify-center"
          style={{ top: `${topPct}%`, transform: 'translateY(-50%)' }}
        >
          <div
            style={{
              maxWidth: '88%',
              textAlign: 'center',
              lineHeight: 1.25,
              fontFamily: style.fontFamily,
              fontWeight: style.fontWeight ?? 700,
              fontSize,
              color: style.color,
              background: hasBg ? style.backgroundColor : undefined,
              padding: hasBg ? `${fontSize * 0.2}px ${fontSize * 0.45}px` : undefined,
              borderRadius: hasBg ? fontSize * 0.35 : undefined,
              WebkitTextStroke:
                style.outlineWidth > 0
                  ? `${style.outlineWidth * scale * 2}px ${style.outlineColor}`
                  : undefined,
              paintOrder: 'stroke fill',
              textShadow: style.shadow
                ? `0 ${2 * scale}px ${6 * scale}px rgba(0,0,0,0.85)`
                : undefined,
            }}
          >
            {words.map((w, i) => (
              <span
                key={`${w.text}-${i}`}
                style={{
                  display: 'inline-block',
                  marginRight: i < words.length - 1 ? '0.28em' : 0,
                  color: w.on ? style.highlightColor : style.color,
                  transform:
                    w.on && style.animation === 'pop' ? 'scale(1.12)' : undefined,
                  transition: 'transform 80ms ease-out',
                }}
              >
                {w.text}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
