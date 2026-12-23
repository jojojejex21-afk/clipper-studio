import { HOOK_PRESETS } from '@/lib/styles'
import type { OverlayItem, OverlayKind, SubtitleCue } from '@/types'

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

/** Short hook ideas: first spoken sentence + generic openers. */
export function suggestHooks(cues: SubtitleCue[], title: string): string[] {
  const spoken = cues
    .slice(0, 3)
    .map((c) => c.text)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
  const first = (spoken.split(/(?<=[.!?])\s+/)[0] || spoken)
    .split(' ')
    .slice(0, 8)
    .join(' ')
    .replace(/[.,;:!?]+$/, '')
  const out: string[] = []
  if (first) out.push(`${first}...`)
  else if (title) out.push(title.length > 40 ? `${title.slice(0, 38).trim()}…` : title)
  out.push(
    'Tonton sampai habis! 👇',
    'Fakta ini jarang diketahui 👀',
    'Jangan di-skip, ini penting!',
  )
  return out
}

/** Hook shown for the first 3.5 s starting at `startSec` (clip start). */
export function createHook(text: string, startSec = 0): OverlayItem {
  return createOverlay('hook', text, {
    ...HOOK_PRESETS[0].style,
    x: 50,
    y: 20,
    startSec,
    endSec: startSec + 3.5,
  })
}

/** Auto overlays: a hook from the first spoken line (if subtitles exist). */
export function suggestOverlays(
  title: string,
  cues: SubtitleCue[],
  startSec = 0,
): OverlayItem[] {
  return [createHook(suggestHooks(cues, title)[0], startSec)]
}
