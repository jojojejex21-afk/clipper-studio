/**
 * Fase A — "Opus-style" clip: potong + auto subtitle (Whisper) + auto hook.
 * 100% client-side, Rp0 API.
 */

import { transcribeFile, type TranscribeProgress } from '@/services/whisper'
import {
  exportComposition,
  PRESETS_9_16,
  type ExportProgress,
} from '@/services/exportVideo'
import { loadHooks } from '@/services/hookLibrary'
import { loadBrand } from '@/services/brandStore'
import { resolveSubtitleStyle, resolveHookStyle } from '@/lib/styles'
import type { OverlayItem, SubtitleCue } from '@/types'

export type OpusStyleOptions = {
  file: File
  /** Absolute time in source video */
  startSec: number
  endSec: number
  projectTitle?: string
  /** Default true */
  autoSubtitle?: boolean
  /** Default true */
  autoHook?: boolean
  /** Whisper language hint, e.g. 'indonesian'. Empty = auto */
  language?: string
  /** 720p | 1080p */
  resolution?: keyof typeof PRESETS_9_16
  signal?: AbortSignal
  onProgress?: (msg: string, ratio: number) => void
  /** Subtitles (source time) + hook already prepared in Auto Clip: skips Whisper */
  prepared?: { cues: SubtitleCue[]; hook: string | null }
}

export type OpusStyleResult = {
  blob: Blob
  cues: SubtitleCue[]
  hookText: string | null
  overlays: OverlayItem[]
}

/** Pick a short punchy hook from transcript cues (clip-local times). */
export function pickHookText(
  cues: SubtitleCue[],
  clipDurationSec: number,
): string {
  const full = cues
    .map((c) => c.text.trim())
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()

  if (full) {
    const parts = full.split(/(?<=[.!?…])\s+|(?<=[,;])\s+/)
    let best = parts[0] ?? full
    for (const p of parts) {
      const t = p.trim()
      if (t.length >= 12 && t.length <= 56) {
        best = t
        break
      }
      if (t.length > 8 && t.length < best.length) best = t
    }
    if (best.length > 64) best = best.slice(0, 61).trim() + '…'
    if (best.length >= 6) return best
  }

  const lib = loadHooks()
  if (lib.length) {
    return lib[Math.floor(Math.random() * lib.length)]
  }

  if (clipDurationSec <= 35) return 'Tonton sampai habis 🔥'
  if (clipDurationSec <= 55) return 'Bagian yang paling penting 👇'
  return 'Jangan skip bagian ini'
}

function shiftCuesToLocal(
  cues: SubtitleCue[],
  clipStart: number,
  clipEnd: number,
): SubtitleCue[] {
  return cues
    .map((c, i) => {
      const start = Math.max(0, c.startSec - clipStart)
      const end = Math.min(clipEnd - clipStart, c.endSec - clipStart)
      if (end - start < 0.12) return null
      return {
        ...c,
        id: `local_${i}_${Math.round(start * 10)}`,
        startSec: start,
        endSec: end,
        words: c.words
          ?.map((w) => ({
            ...w,
            startSec: Math.max(0, w.startSec - clipStart),
            endSec: Math.min(clipEnd - clipStart, w.endSec - clipStart),
          }))
          .filter((w) => w.endSec > w.startSec),
      } as SubtitleCue
    })
    .filter(Boolean) as SubtitleCue[]
}

export function buildHookOverlay(
  text: string,
  clipDurationSec: number,
): OverlayItem {
  const brand = loadBrand()
  const preset = resolveHookStyle(brand.hookPresetId)
  const hookEnd = Math.min(3.2, Math.max(2.2, clipDurationSec * 0.28))
  return {
    id: `hook_auto_${Date.now()}`,
    kind: 'hook',
    text,
    x: brand.hookX ?? preset.x ?? 50,
    y: brand.hookY ?? preset.y ?? 18,
    scale: 1,
    color: preset.color ?? '#FFE600',
    fontSize: preset.fontSize ?? 34,
    opacity: 1,
    startSec: 0,
    endSec: hookEnd,
    visible: true,
    fontFamily: preset.fontFamily ?? "'Montserrat', Inter, sans-serif",
    fontWeight: preset.fontWeight ?? 900,
    uppercase: preset.uppercase ?? true,
    background: preset.background,
    outlineColor: preset.outlineColor ?? '#000000',
    outlineWidth: preset.outlineWidth ?? 2,
  }
}

function buildWatermarkOverlay(clipDurationSec: number): OverlayItem | null {
  const brand = loadBrand()
  const name = (brand.channelName || '').trim()
  if (!name && !brand.logoDataUrl) return null

  const timing = brand.watermarkTiming || 'always'
  let startSec = 0
  let endSec: number | null = clipDurationSec
  if (timing === 'start') {
    startSec = 0
    endSec = Math.min(3, clipDurationSec)
  } else if (timing === 'end') {
    startSec = Math.max(0, clipDurationSec - 3)
    endSec = clipDurationSec
  } else {
    startSec = 0
    endSec = null
  }

  return {
    id: `wm_auto_${Date.now()}`,
    kind: 'watermark',
    text: name || ' ',
    x: brand.watermarkX ?? 82,
    y: brand.watermarkY ?? 92,
    scale: 0.85,
    color: '#FFFFFF',
    fontSize: 18,
    opacity: 0.75,
    startSec,
    endSec,
    visible: true,
    fontFamily: 'Inter, sans-serif',
    fontWeight: 600,
    uppercase: false,
    imageUrl: brand.logoDataUrl ?? undefined,
    imageSize: 48,
  }
}

/** Hook + brand watermark for a clip (times are clip-local, starting at 0). */
export function buildOpusOverlays(
  hookText: string | null,
  clipDurationSec: number,
): OverlayItem[] {
  const out: OverlayItem[] = []
  if (hookText) out.push(buildHookOverlay(hookText, clipDurationSec))
  const wm = buildWatermarkOverlay(clipDurationSec)
  if (wm) out.push(wm)
  return out
}

/**
 * Transcribe clip range → local cues + hook overlay (no export yet).
 */
export async function prepareOpusLayers(
  options: Omit<OpusStyleOptions, 'resolution'>,
): Promise<{ cues: SubtitleCue[]; hookText: string | null; overlays: OverlayItem[] }> {
  const {
    file,
    startSec,
    endSec,
    autoSubtitle = true,
    autoHook = true,
    language = 'indonesian',
    signal,
    onProgress,
  } = options

  const duration = Math.max(0.5, endSec - startSec)

  // Already prepared in Auto Clip: reuse it, no second Whisper run
  if (options.prepared) {
    const local = autoSubtitle
      ? shiftCuesToLocal(options.prepared.cues, startSec, endSec)
      : []
    const hook = autoHook
      ? (options.prepared.hook ?? pickHookText(local, duration))
      : null
    return { cues: local, hookText: hook, overlays: buildOpusOverlays(hook, duration) }
  }

  let cues: SubtitleCue[] = []
  let hookText: string | null = null
  const overlays: OverlayItem[] = []

  if (autoSubtitle || autoHook) {
    onProgress?.('Memuat Whisper + transkrip klip…', 0.08)
    try {
      const raw = await transcribeFile(
        file,
        language || null,
        (p: TranscribeProgress) => {
          onProgress?.(p.message, 0.08 + p.ratio * 0.45)
        },
        { startSec, maxSec: Math.min(duration, 180) },
      )
      if (signal?.aborted) throw new DOMException('Dibatalkan', 'AbortError')
      cues = shiftCuesToLocal(raw, startSec, endSec)
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') throw e
      onProgress?.(
        e instanceof Error
          ? `Transkrip gagal (${e.message}), pakai hook library…`
          : 'Transkrip gagal, pakai hook library…',
        0.5,
      )
      cues = []
    }
  }

  if (autoHook) {
    hookText = pickHookText(cues, duration)
    overlays.push(buildHookOverlay(hookText, duration))
  }

  const wm = buildWatermarkOverlay(duration)
  if (wm) overlays.push(wm)

  if (!autoSubtitle) {
    cues = []
  }

  return { cues, hookText, overlays }
}

/**
 * Full pipeline: transcribe → hook → burn-in export 9:16 WebM.
 */
export async function exportOpusStyleClip(
  options: OpusStyleOptions,
): Promise<OpusStyleResult> {
  const {
    file,
    startSec,
    endSec,
    resolution = '720p',
    signal,
    onProgress,
  } = options
  const duration = Math.max(0.5, endSec - startSec)
  const preset = PRESETS_9_16[resolution]

  const { cues, hookText, overlays } = await prepareOpusLayers(options)

  onProgress?.('Merender klip 9:16 + teks…', 0.55)

  const blob = await exportComposition({
    file,
    settings: {
      width: preset.width,
      height: preset.height,
      fps: 30,
      startSec,
      maxDurationSec: duration,
    },
    cues,
    style: resolveSubtitleStyle(),
    overlays,
    signal,
    onProgress: (p: ExportProgress) => {
      onProgress?.(p.message, 0.55 + p.ratio * 0.45)
    },
  })

  onProgress?.('Selesai', 1)
  return { blob, cues, hookText, overlays }
}
