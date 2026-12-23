import { useContainerScale } from '@/hooks/useContainerScale'
import type { OverlayItem } from '@/types'

interface OverlayLayerProps {
  items: OverlayItem[]
  currentTime: number
  onSelect?: (id: string) => void
  selectedId?: string | null
}

export function OverlayLayer({
  items,
  currentTime,
  onSelect,
  selectedId,
}: OverlayLayerProps) {
  const [ref, scale] = useContainerScale<HTMLDivElement>()

  return (
    <div ref={ref} className="pointer-events-none absolute inset-0">
      {items
        .filter((o) => o.visible)
        .filter(
          (o) =>
            currentTime >= o.startSec &&
            (o.endSec === null || currentTime < o.endSec),
        )
        .map((o) => {
          const size = o.fontSize * scale
          return (
            <button
              key={o.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onSelect?.(o.id)
              }}
              className={[
                'pointer-events-auto absolute cursor-pointer select-none',
                selectedId === o.id ? 'ring-2 ring-cs-gold' : '',
              ].join(' ')}
              style={{
                left: `${o.x}%`,
                top: `${o.y}%`,
                transform: `translate(-50%, -50%) scale(${o.scale})`,
                color: o.color,
                fontSize: size,
                fontFamily: o.fontFamily ?? 'Inter, system-ui, sans-serif',
                fontWeight: o.fontWeight ?? (o.kind === 'title' ? 700 : 600),
                opacity: o.opacity,
                maxWidth: '80%',
                textAlign: 'center',
                lineHeight: 1.2,
                background: o.background,
                padding: o.background ? `${size * 0.2}px ${size * 0.5}px` : undefined,
                borderRadius: o.background ? size * 0.3 : undefined,
                WebkitTextStroke:
                  o.outlineWidth && o.outlineWidth > 0
                    ? `${o.outlineWidth * scale * 2}px ${o.outlineColor ?? '#000'}`
                    : undefined,
                paintOrder: 'stroke fill',
                textShadow:
                  !o.background && !o.outlineWidth
                    ? '0 1px 3px rgba(0,0,0,0.8)'
                    : undefined,
              }}
            >
              {o.uppercase ? o.text.toUpperCase() : o.text}
            </button>
          )
        })}
    </div>
  )
}
