import { useRef, useState } from 'react'
import { useContainerScale } from '@/hooks/useContainerScale'
import { animTransform } from '@/services/overlays'
import type { OverlayItem } from '@/types'

interface OverlayLayerProps {
  items: OverlayItem[]
  currentTime: number
  onSelect?: (id: string) => void
  selectedId?: string | null
  /** Called ONCE when a drag ends (percent 0–100). */
  onMove?: (id: string, x: number, y: number) => void
}

type Drag = { id: string; x: number; y: number }

export function OverlayLayer({
  items,
  currentTime,
  onSelect,
  selectedId,
  onMove,
}: OverlayLayerProps) {
  const [ref, scale] = useContainerScale<HTMLDivElement>()
  // Position while dragging lives in local state only: the store (and the
  // whole editor) is updated once, when the finger lifts.
  const [drag, setDrag] = useState<Drag | null>(null)
  const dragRef = useRef<Drag | null>(null)

  const endDrag = (commit: boolean) => {
    const d = dragRef.current
    dragRef.current = null
    setDrag(null)
    if (commit && d && onMove) onMove(d.id, d.x, d.y)
  }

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
          const localT = currentTime - o.startSec
          const dur = o.endSec !== null ? Math.max(0.2, o.endSec - o.startSec) : 4
          const anim = animTransform(o.animation, localT, dur)
          const size = o.fontSize * scale * (o.isEmoji ? 1.35 : 1)
          const pos = drag && drag.id === o.id ? drag : { x: o.x, y: o.y }
          return (
            <button
              key={o.id}
              type="button"
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => {
                e.stopPropagation()
                onSelect?.(o.id)
                if (!onMove) return
                // Capture the pointer on the button itself: no window listeners
                // to leak, and pointerup/cancel always reach us.
                e.currentTarget.setPointerCapture(e.pointerId)
                dragRef.current = null
              }}
              onPointerMove={(e) => {
                if (!onMove || !e.currentTarget.hasPointerCapture(e.pointerId)) return
                const box = ref.current
                if (!box) return
                const rect = box.getBoundingClientRect()
                if (rect.width === 0 || rect.height === 0) return
                const x = ((e.clientX - rect.left) / rect.width) * 100
                const y = ((e.clientY - rect.top) / rect.height) * 100
                const next = {
                  id: o.id,
                  x: Math.min(98, Math.max(2, x)),
                  y: Math.min(98, Math.max(2, y)),
                }
                dragRef.current = next
                setDrag(next)
              }}
              onPointerUp={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId)
                }
                endDrag(true)
              }}
              onPointerCancel={() => endDrag(false)}
              onLostPointerCapture={() => {
                if (dragRef.current) endDrag(true)
              }}
              className={[
                'pointer-events-auto absolute cursor-grab active:cursor-grabbing select-none',
                selectedId === o.id ? 'ring-2 ring-cs-gold z-10' : '',
              ].join(' ')}
              style={{
                left: `${pos.x}%`,
                top: `${pos.y}%`,
                touchAction: 'none',
                transform: `translate(-50%, calc(-50% + ${anim.dy * scale}px)) scale(${o.scale * anim.scale})`,
                color: o.color,
                fontSize: size,
                fontFamily: o.isEmoji
                  ? 'Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif'
                  : (o.fontFamily ?? 'Inter, system-ui, sans-serif'),
                fontWeight: o.fontWeight ?? (o.kind === 'title' ? 700 : 600),
                opacity: o.opacity * anim.opacity,
                maxWidth: '80%',
                textAlign: 'center',
                lineHeight: 1.2,
                background: o.background,
                padding: o.background ? `${size * 0.2}px ${size * 0.5}px` : undefined,
                borderRadius: o.background ? size * 0.3 : undefined,
                WebkitTextStroke:
                  o.outlineWidth && o.outlineWidth > 0 && !o.isEmoji
                    ? `${o.outlineWidth * scale * 0.15}px ${o.outlineColor ?? '#000'}`
                    : undefined,
                paintOrder: 'stroke fill',
                transition: 'none',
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
              {o.text
                ? o.uppercase && !o.isEmoji
                  ? o.text.toUpperCase()
                  : o.text
                : null}
            </button>
          )
        })}
    </div>
  )
}
