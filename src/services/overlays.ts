import type { OverlayAnimation, OverlayItem, OverlayKind, SubtitleCue } from '@/types'

function id(): string {
  return `ov_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
}

export function createOverlay(
  kind: OverlayKind,
  text: string,
  partial?: Partial<OverlayItem>,
): OverlayItem {
  const defaults: Record<OverlayKind, Partial<OverlayItem>> = {
    title: { x: 50, y: 12, fontSize: 28, color: '#D4AF37', animation: 'fade' },
    hook: { x: 50, y: 22, fontSize: 22, color: '#FFFFFF', animation: 'pop' },
    watermark: {
      x: 88,
      y: 92,
      fontSize: 12,
      color: '#FFFFFF',
      opacity: 0.55,
      animation: 'none',
    },
    sticker: {
      x: 82,
      y: 22,
      fontSize: 48,
      color: '#FFFFFF',
      isEmoji: true,
      animation: 'pop',
      endSec: 3,
    },
    frame: { x: 50, y: 50, fontSize: 14, color: '#D4AF37', opacity: 0.9 },
    graphic: {
      x: 50,
      y: 78,
      fontSize: 20,
      color: '#FFFFFF',
      background: 'rgba(124,58,237,0.9)',
      animation: 'slide-up',
      endSec: 4,
    },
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
  out.push('Tonton sampai habis 🔥')
  out.push('Bagian penting 👇')
  out.push('Jangan skip!')
  return [...new Set(out)].slice(0, 8)
}

export function createHook(text: string, startSec = 0): OverlayItem {
  return createOverlay('hook', text, {
    startSec,
    endSec: startSec + 3,
    animation: 'pop',
  })
}

export function suggestOverlays(
  title: string,
  cues: SubtitleCue[],
  startSec = 0,
): OverlayItem[] {
  const hooks = suggestHooks(cues, title)
  const list: OverlayItem[] = []
  if (hooks[0]) {
    list.push(
      createOverlay('hook', hooks[0], {
        startSec,
        endSec: startSec + 3,
        animation: 'pop',
      }),
    )
  }
  list.push(
    createOverlay('sticker', '🔥', {
      startSec,
      endSec: startSec + 2.5,
      x: 85,
      y: 20,
      animation: 'bounce',
      isEmoji: true,
    }),
  )
  return list
}

/** Emoji sticker pack — popup di timeline */
export const STICKER_PACK: { emoji: string; label: string }[] = [
  { emoji: '🔥', label: 'Api' },
  { emoji: '😂', label: 'Ketawa' },
  { emoji: '😱', label: 'Kaget' },
  { emoji: '💀', label: 'Skull' },
  { emoji: '✨', label: 'Sparkle' },
  { emoji: '👀', label: 'Mata' },
  { emoji: '❤️', label: 'Love' },
  { emoji: '💯', label: '100' },
  { emoji: '🚀', label: 'Rocket' },
  { emoji: '⚡', label: 'Petir' },
  { emoji: '🎯', label: 'Target' },
  { emoji: '👏', label: 'Clap' },
  { emoji: '🤯', label: 'Mind' },
  { emoji: '💸', label: 'Money' },
  { emoji: '🏆', label: 'Trophy' },
  { emoji: '👉', label: 'Point' },
  { emoji: '✅', label: 'Check' },
  { emoji: '❌', label: 'X' },
  { emoji: '⭐', label: 'Star' },
  { emoji: '🎵', label: 'Music' },
]

export type GraphicTemplate = {
  id: string
  label: string
  text: string
  partial: Partial<OverlayItem>
}

/** Animated lower-thirds / callouts */
export const GRAPHIC_TEMPLATES: GraphicTemplate[] = [
  {
    id: 'lower-purple',
    label: 'Lower third ungu',
    text: 'NAMA · Channel',
    partial: {
      x: 50,
      y: 82,
      fontSize: 22,
      color: '#FFFFFF',
      background: 'rgba(124,58,237,0.92)',
      animation: 'slide-up',
      uppercase: true,
      fontWeight: 800,
    },
  },
  {
    id: 'lower-gold',
    label: 'Lower third emas',
    text: 'CLIPPER STUDIO',
    partial: {
      x: 50,
      y: 82,
      fontSize: 22,
      color: '#0B0B12',
      background: '#D4AF37',
      animation: 'slide-up',
      uppercase: true,
      fontWeight: 800,
    },
  },
  {
    id: 'badge-live',
    label: 'Badge LIVE',
    text: '● LIVE',
    partial: {
      x: 18,
      y: 10,
      fontSize: 16,
      color: '#FFFFFF',
      background: '#E11D48',
      animation: 'pulse',
      uppercase: true,
      fontWeight: 700,
    },
  },
  {
    id: 'arrow-right',
    label: 'Panah kanan',
    text: '👉 LIHAT INI',
    partial: {
      x: 70,
      y: 55,
      fontSize: 24,
      color: '#FFE600',
      outlineColor: '#000',
      outlineWidth: 3,
      animation: 'bounce',
      uppercase: true,
      fontWeight: 900,
    },
  },
  {
    id: 'subscribe',
    label: 'CTA Subscribe',
    text: 'SUBSCRIBE 🔔',
    partial: {
      x: 50,
      y: 88,
      fontSize: 24,
      color: '#FFFFFF',
      background: '#FF0033',
      animation: 'pop',
      uppercase: true,
      fontWeight: 900,
    },
  },
  {
    id: 'fact',
    label: 'Fact box',
    text: '💡 FAKTA',
    partial: {
      x: 50,
      y: 15,
      fontSize: 20,
      color: '#111',
      background: '#FFE600',
      animation: 'fade',
      uppercase: true,
      fontWeight: 800,
    },
  },
  {
    id: 'warning',
    label: 'Peringatan',
    text: '⚠️ PERHATIKAN',
    partial: {
      x: 50,
      y: 18,
      fontSize: 22,
      color: '#FFFFFF',
      background: '#F59E0B',
      animation: 'pop',
      uppercase: true,
      fontWeight: 800,
    },
  },
  {
    id: 'sparkle-line',
    label: 'Sparkle line',
    text: '✨ ✨ ✨',
    partial: {
      x: 50,
      y: 30,
      fontSize: 28,
      color: '#FFE600',
      animation: 'pulse',
      isEmoji: true,
    },
  },
]

export const SUBTITLE_COLOR_CHIPS: { label: string; color: string; highlight: string }[] = [
  { label: 'Putih', color: '#FFFFFF', highlight: '#FFE600' },
  { label: 'Kuning', color: '#FFE600', highlight: '#FFFFFF' },
  { label: 'Emas', color: '#D4AF37', highlight: '#FFFFFF' },
  { label: 'Hijau', color: '#22E36B', highlight: '#FFFFFF' },
  { label: 'Merah', color: '#FF2D55', highlight: '#FFFFFF' },
  { label: 'Pink', color: '#FF7AB6', highlight: '#FFFFFF' },
  { label: 'Cyan', color: '#00E5FF', highlight: '#FFFFFF' },
  { label: 'Ungu', color: '#C084FC', highlight: '#FFFFFF' },
  { label: 'Orange', color: '#FF6B00', highlight: '#FFFFFF' },
  { label: 'Hitam', color: '#111111', highlight: '#FFE600' },
]

export const ANIMATION_OPTIONS: { id: OverlayAnimation; label: string }[] = [
  { id: 'none', label: 'Tanpa animasi' },
  { id: 'pop', label: 'Pop' },
  { id: 'bounce', label: 'Bounce' },
  { id: 'fade', label: 'Fade' },
  { id: 'pulse', label: 'Pulse' },
  { id: 'slide-up', label: 'Slide up' },
]

/** Scale + opacity for entrance animations (local t within overlay) */
export function animTransform(
  animation: OverlayAnimation | undefined,
  localT: number,
  duration: number,
): { scale: number; opacity: number; dy: number } {
  const anim = animation || 'none'
  if (anim === 'none') return { scale: 1, opacity: 1, dy: 0 }

  const enter = Math.min(0.45, duration * 0.25)
  const u = enter > 0 ? Math.min(1, localT / enter) : 1

  if (anim === 'pop') {
    const s = u < 1 ? 0.4 + 0.75 * u : 1 + 0.06 * Math.sin((localT - enter) * 8) * Math.exp(-(localT - enter) * 3)
    return { scale: Math.max(0.2, s), opacity: Math.min(1, u * 1.4), dy: 0 }
  }
  if (anim === 'bounce') {
    const s =
      u < 1
        ? 0.3 + 0.9 * u
        : 1 + 0.12 * Math.abs(Math.sin((localT - enter) * 6)) * Math.exp(-(localT - enter) * 2)
    return { scale: s, opacity: Math.min(1, u * 1.5), dy: (1 - u) * 12 }
  }
  if (anim === 'fade') {
    return { scale: 1, opacity: Math.min(1, u), dy: 0 }
  }
  if (anim === 'pulse') {
    const pulse = 1 + 0.08 * Math.sin(localT * 5)
    return { scale: pulse, opacity: 0.85 + 0.15 * Math.sin(localT * 5), dy: 0 }
  }
  if (anim === 'slide-up') {
    return {
      scale: 1,
      opacity: Math.min(1, u * 1.2),
      dy: (1 - u) * 28,
    }
  }
  return { scale: 1, opacity: 1, dy: 0 }
}
