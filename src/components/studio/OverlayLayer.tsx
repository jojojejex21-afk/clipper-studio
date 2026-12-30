import { useContainerScale } from '@/hooks/useContainerScale'
import type { OverlayItem } from '@/types'

interface OverlayLayerProps {
  items: OverlayItem[]
  currentTime: number
  onSelect?: (id: string) => void
  selectedId?: string | null
  /** Drag to reposition (percent 0–100) */
  onMove?: (id: string, x: number, y: number) => void
}

export function OverlayLayer({
  items,
  currentTime,
  onSelect,
  selectedId,
  onMove,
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
              onPointerDown={(e) => {
                if (!onMove) return
                e.preventDefault()
                e.stopPropagation()
                onSelect?.(o.id)
                const parent = ref.current
                if (!parent) return
                const rect = parent.getBoundingClientRect()
                const onMovePtr = (ev: PointerEvent) => {
                  const x = ((ev.clientX - rect.left) / rect.width) * 100
                  const y = ((ev.clientY - rect.top) / rect.height) * 100
                  onMove(
                    o.id,
                    Math.min(98, Math.max(2, x)),
                    Math.min(98, Math.max(2, y)),
                  )
                }
                const onUp = () => {
                  window.removeEventListener('pointermove', onMovePtr)
                  window.removeEventListener('pointerup', onUp)
                }
                window.addEventListener('pointermove', onMovePtr)
                window.addEventListener('pointerup', onUp)
              }}
              className={[
                'pointer-events-auto absolute cursor-grab active:cursor-grabbing select-none',
                selectedId === o.id ? 'ring-2 ring-cs-gold z-10' : '',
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
                    ? `${o.outlineWidth * scale * 0.15}px ${o.outlineColor ?? '#000'}`
                    : undefined,
                paintOrder: 'stroke fill',
                textShadow:
                  !o.background && !o.outlineWidth
                    ? '0 1px 3px rgba(0,0,0,0.8)'
                    : undefined,
              }}
            >
              {o.imageUrl ? (
                <img
                  src={o.imageUrl}
                  alt=""
                  draggable={false}
                  style={{
                    width: (o.imageSize ?? 48) * scale,
                    height: 'auto',
                    display: 'block',
                    margin: '0 auto 4px',
                    borderRadius: 6,
                  }}
                />
              ) : null}
              {o.text ? (o.uppercase ? o.text.toUpperCase() : o.text) : null}
            </button>
          )
        })}
    </div>
  )
}
