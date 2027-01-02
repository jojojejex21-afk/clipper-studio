/** "Gaya Kinetik": punch-in zoom, photo cards, light sweep and end CTA on canvas. */
import type { SubtitleCue } from '@/types'

export type KineticPhoto = { id: string; startSec: number; durSec: number; blob: Blob; label: string }
export type KineticSettings = {
  enabled: boolean
  cta: string
  photos: KineticPhoto[]
  /** Glow Tech extras */
  intro?: string
  link?: string
  beforeAfter?: boolean
}
export type KineticRender = {
  cta: string
  intro?: string
  link?: string
  beforeAfter?: boolean
  photos: Array<{ startSec: number; durSec: number; image: ImageBitmap }>
}

export const KINETIC_ACCENT = '#5fd4ff'
export const DEFAULT_KINETIC: KineticSettings = { enabled: false, cta: 'Cek link di bio', photos: [] }

const clamp = (v: number) => Math.max(0, Math.min(1, v))
const ease = (v: number) => 1 - Math.pow(1 - clamp(v), 3)

/** Alternate wide / close shot on every subtitle line, with a quick eased punch. */
export function zoomAt(cues: SubtitleCue[], t: number): number {
  let i = -1
  while (i + 1 < cues.length && cues[i + 1].startSec <= t) i++
  if (i < 0) return 1
  const p = ease((t - cues[i].startSec) / 0.25)
  return i % 2 ? 1 + 0.12 * p : 1.12 - 0.12 * (i ? p : 1)
}

export function drawKinetic(
  ctx: CanvasRenderingContext2D,
  k: KineticRender,
  t: number,
  total: number,
  cw: number,
  ch: number,
) {
  for (const p of k.photos) {
    const lt = t - p.startSec
    if (lt < 0 || lt >= p.durSec) continue
    const a = Math.min(ease(lt / 0.3), ease((p.durSec - lt) / 0.3))
    // Upper part of the frame, so subtitles stay readable
    const w = cw * 0.78
    const h = ch * 0.34
    const x = (cw - w) / 2
    const y = ch * 0.1 + (1 - a) * ch * 0.04
    const zoom = 1 + 0.08 * (lt / p.durSec)
    const sc = Math.max(w / p.image.width, h / p.image.height) * zoom
    const dw = p.image.width * sc
    const dh = p.image.height * sc
    ctx.save()
    ctx.globalAlpha = a
    ctx.shadowColor = KINETIC_ACCENT
    ctx.shadowBlur = cw * 0.04
    ctx.fillStyle = '#0a1220'
    ctx.fillRect(x, y, w, h)
    ctx.shadowBlur = 0
    ctx.beginPath()
    ctx.rect(x, y, w, h)
    ctx.clip()
    ctx.drawImage(p.image, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh)
    ctx.strokeStyle = KINETIC_ACCENT
    ctx.lineWidth = cw * 0.01
    ctx.strokeRect(x, y, w, h)
    ctx.restore()
    if (lt < 0.35) sweep(ctx, lt / 0.35, cw, ch)
  }

  const left = total - t
  if (k.cta && left <= 2.5 && total > 4) {
    const a = ease((2.5 - left) / 0.4)
    ctx.save()
    ctx.globalAlpha = a
    ctx.fillStyle = 'rgba(6,14,26,0.88)'
    ctx.fillRect(0, 0, cw, ch)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `800 ${Math.round(cw * 0.075)}px Inter, system-ui, sans-serif`
    ctx.shadowColor = KINETIC_ACCENT
    ctx.shadowBlur = cw * 0.03
    ctx.fillStyle = '#fff'
    ctx.fillText(k.cta, cw / 2, ch / 2 + (1 - a) * ch * 0.03, cw * 0.88)
    if (k.link) {
      ctx.font = `600 ${Math.round(cw * 0.05)}px Inter, system-ui, sans-serif`
      ctx.fillStyle = KINETIC_ACCENT
      ctx.fillText(k.link, cw / 2, ch / 2 + cw * 0.14, cw * 0.86)
    }
    ctx.restore()
    if (2.5 - left < 0.35) sweep(ctx, (2.5 - left) / 0.35, cw, ch)
  }
}

function sweep(ctx: CanvasRenderingContext2D, p: number, cw: number, ch: number) {
  const x = p * cw * 1.3 - cw * 0.15
  const g = ctx.createLinearGradient(x - cw * 0.12, 0, x + cw * 0.12, 0)
  g.addColorStop(0, 'rgba(95,212,255,0)')
  g.addColorStop(0.5, 'rgba(190,240,255,0.75)')
  g.addColorStop(1, 'rgba(95,212,255,0)')
  ctx.save()
  ctx.fillStyle = g
  ctx.fillRect(x - cw * 0.12, 0, cw * 0.24, ch)
  ctx.restore()
}

export const INTRO_SEC = 2.5
/** Before/after wipe window (output time) */
export const WIPE_END_SEC = 5

/** Dark opening card; words appear one by one, every second line in cyan. */
export function drawIntro(ctx: CanvasRenderingContext2D, text: string, t: number, cw: number, ch: number) {
  if (t >= INTRO_SEC) return
  const words = text.trim().split(/\s+/)
  const size = Math.round(cw * 0.1)
  ctx.save()
  ctx.fillStyle = '#07101c'
  ctx.fillRect(0, 0, cw, ch)
  ctx.font = `800 ${size}px Inter, system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const lines: string[][] = [[]]
  for (const w of words) {
    const line = lines[lines.length - 1]
    if (line.length && ctx.measureText([...line, w].join(' ')).width > cw * 0.84) lines.push([w])
    else line.push(w)
  }
  const step = Math.min(0.25, 1.5 / words.length)
  const space = ctx.measureText(' ').width
  let n = 0
  lines.forEach((line, i) => {
    let x = (cw - ctx.measureText(line.join(' ')).width) / 2
    const y = ch / 2 + (i - (lines.length - 1) / 2) * size * 1.3
    for (const w of line) {
      const a = ease((t - n++ * step) / 0.25)
      const width = ctx.measureText(w).width
      ctx.globalAlpha = a
      ctx.fillStyle = i % 2 ? KINETIC_ACCENT : '#fff'
      ctx.shadowColor = KINETIC_ACCENT
      ctx.shadowBlur = i % 2 ? cw * 0.04 : 0
      ctx.fillText(w, x + width / 2, y + (1 - a) * size * 0.4)
      x += width + space
    }
  })
  ctx.restore()
  if (t > INTRO_SEC - 0.35) sweep(ctx, (t - (INTRO_SEC - 0.35)) / 0.35, cw, ch)
}

export function drawWipeLine(ctx: CanvasRenderingContext2D, x: number, cw: number, ch: number) {
  ctx.save()
  ctx.shadowColor = KINETIC_ACCENT
  ctx.shadowBlur = cw * 0.04
  ctx.fillStyle = '#dff6ff'
  ctx.fillRect(x - cw * 0.005, 0, cw * 0.01, ch)
  ctx.font = `700 ${Math.round(cw * 0.04)}px Inter, system-ui, sans-serif`
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'right'
  if (x > cw * 0.22) ctx.fillText('AFTER', x - cw * 0.03, ch * 0.06)
  ctx.textAlign = 'left'
  if (x < cw * 0.76) ctx.fillText('BEFORE', x + cw * 0.03, ch * 0.06)
  ctx.restore()
}
