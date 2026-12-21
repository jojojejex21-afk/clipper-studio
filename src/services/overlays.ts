import type { OverlayItem, OverlayKind } from '@/types'

function id(): string {
  return `ov_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
}

export function createOverlay(
  kind: OverlayKind,
  text: string,
  partial?: Partial<OverlayItem>,
): OverlayItem {
  const defaults: Record<OverlayKind, Partial<OverlayItem>> = {
    title: { x: 50, y: 12, fontSize: 28, color: '#D4AF37' },
    hook: { x: 50, y: 22, fontSize: 20, color: '#FFFFFF' },
    watermark: { x: 88, y: 92, fontSize: 12, color: '#FFFFFF', opacity: 0.55 },
    sticker: { x: 80, y: 18, fontSize: 32, color: '#8B5CF6' },
    frame: { x: 50, y: 50, fontSize: 14, color: '#D4AF37', opacity: 0.9 },
  }
  return {
    id: id(),
    kind,
    text,
    x: 50,
    y: 50,
    scale: 1,
    color: '#FFFFFF',
    fontSize: 18,
    opacity: 1,
    startSec: 0,
    endSec: null,
    visible: true,
    ...defaults[kind],
    ...partial,
  }
}

/** Heuristic auto overlays from project title / type */
export function suggestOverlays(title: string, sourceType: string): OverlayItem[] {
  const short =
    title.length > 42 ? title.slice(0, 40).trim() + '…' : title
  const items: OverlayItem[] = [
    createOverlay('title', short, { y: 10 }),
    createOverlay('hook', 'Tonton sampai akhir 👇', {
      y: 20,
      startSec: 0,
      endSec: 3,
    }),
    createOverlay('watermark', 'CLIPPER STUDIO', {
      x: 86,
      y: 94,
      opacity: 0.5,
    }),
  ]
  if (sourceType === 'youtube') {
    items.push(
      createOverlay('sticker', '▶', { x: 12, y: 12, fontSize: 28 }),
    )
  }
  return items
}
