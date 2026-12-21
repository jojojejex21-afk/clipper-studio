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
  return (
    <>
      {items
        .filter((o) => o.visible)
        .filter(
          (o) =>
            currentTime >= o.startSec &&
            (o.endSec === null || currentTime < o.endSec),
        )
        .map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onSelect?.(o.id)
            }}
            className={[
              'absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer select-none',
              selectedId === o.id ? 'ring-2 ring-cs-gold rounded' : '',
            ].join(' ')}
            style={{
              left: `${o.x}%`,
              top: `${o.y}%`,
              transform: `translate(-50%, -50%) scale(${o.scale})`,
              color: o.color,
              fontSize: o.fontSize,
              opacity: o.opacity,
              textShadow: '0 1px 3px rgba(0,0,0,0.8)',
              fontWeight: o.kind === 'title' ? 700 : 500,
              maxWidth: '80%',
              textAlign: 'center',
            }}
          >
            {o.text}
          </button>
        ))}
    </>
  )
}
