/**
 * Client-side export: composite video + subtitles + overlays to 9:16
 * using Canvas + MediaRecorder (no paid API).
 * Output: webm (browser native) — widely playable; rename/transcode optional via FFmpeg later.
 */

import type {
  OverlayItem,
  SubtitleCue,
  SubtitleStyle,
  TimelineState,
  VideoFx,
} from '@/types'
import { DEFAULT_SUBTITLE_STYLE, DEFAULT_VIDEO_FX } from '@/types'

export type ExportSettings = {
  width: number
  height: number
  fps: number
  /** Max duration to export (seconds); null = full */
  maxDurationSec: number | null
  startSec: number
}

export type ExportProgress = {
  ratio: number
  message: string
  phase: 'prepare' | 'render' | 'encode' | 'done' | 'error'
}

export const PRESETS_9_16 = {
  '720p': { width: 720, height: 1280, label: '720×1280 (9:16)' },
  '1080p': { width: 1080, height: 1920, label: '1080×1920 (9:16)' },
} as const

export type ResKey = keyof typeof PRESETS_9_16

function coverDraw(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  cw: number,
  ch: number,
) {
  const vw = video.videoWidth || cw
  const vh = video.videoHeight || ch
  const scale = Math.max(cw / vw, ch / vh)
  const dw = vw * scale
  const dh = vh * scale
  const dx = (cw - dw) / 2
  const dy = (ch - dh) / 2
  ctx.drawImage(video, dx, dy, dw, dh)
}

/** One continuous piece of the source video placed on the output timeline. */
export type ExportSegment = {
  /** Where the piece starts on the output timeline */
  startSec: number
  /** In-point inside the source file */
  offsetSec: number
  durationSec: number
}

export type ExportPlan = {
  segments: ExportSegment[]
  /** Cues re-timed to the output timeline */
  cues: SubtitleCue[]
  /** Overlays re-timed to the output timeline */
  overlays: OverlayItem[]
  totalSec: number
  /** Video track is muted in the editor */
  muted: boolean
}

/**
 * Translate editor edits (split / trim / delete / move) into what the exporter
 * must render. Output time == timeline time; gaps become black + silence.
 * Without a timeline, the whole source is exported (legacy behaviour).
 */
export function buildExportPlan(input: {
  timeline?: TimelineState | null
  cues: SubtitleCue[]
  overlays: OverlayItem[]
  sourceDurationSec: number
  fallbackStartSec?: number
  fallbackMaxSec?: number | null
}): ExportPlan {
  const { timeline, cues, overlays, sourceDurationSec } = input

  if (!timeline) {
    const offset = Math.max(0, input.fallbackStartSec ?? 0)
    const dur = Math.max(
      0.5,
      Math.min(
        sourceDurationSec - offset,
        input.fallbackMaxSec ?? sourceDurationSec,
      ),
    )
    return {
      segments: [{ startSec: 0, offsetSec: offset, durationSec: dur }],
      cues,
      overlays,
      totalSec: dur,
      muted: false,
    }
  }

  const videoTrackIds = new Set(
    timeline.tracks.filter((t) => t.kind === 'video').map((t) => t.id),
  )
  const muted = timeline.tracks.some((t) => t.kind === 'video' && t.muted)

  const raw = timeline.clips
    .filter((c) => c.sourceType === 'video' && videoTrackIds.has(c.trackId))
    .sort((a, b) => a.startSec - b.startSec)

  const segments: ExportSegment[] = []
  let cursor = 0
  for (const c of raw) {
    // Resolve overlaps: later clip is shifted forward
    const shift = Math.max(0, cursor - c.startSec)
    const startSec = c.startSec + shift
    const offsetSec = c.sourceOffsetSec + shift
    const durationSec = Math.min(
      c.durationSec - shift,
      sourceDurationSec - offsetSec,
    )
    if (durationSec < 0.05) continue
    segments.push({ startSec, offsetSec, durationSec })
    cursor = startSec + durationSec
  }

  if (segments.length === 0) {
    throw new Error('Timeline tidak punya klip video. Tambahkan/undo di Editor dulu.')
  }
  const totalSec = cursor

  const cueById = new Map(cues.map((c) => [c.id, c]))
  const outCues: SubtitleCue[] = []
  for (const clip of timeline.clips) {
    if (clip.sourceType !== 'subtitle' || !clip.sourceId) continue
    const cue = cueById.get(clip.sourceId)
    if (!cue) continue
    const delta = clip.startSec - clip.sourceOffsetSec - cue.startSec
    outCues.push({
      ...cue,
      id: `${cue.id}@${clip.id}`,
      startSec: clip.startSec,
      endSec: clip.startSec + clip.durationSec,
      words: cue.words?.map((w) => ({
        ...w,
        startSec: w.startSec + delta,
        endSec: w.endSec + delta,
      })),
    })
  }
  outCues.sort((a, b) => a.startSec - b.startSec)

  const overlayById = new Map(overlays.map((o) => [o.id, o]))
  const outOverlays: OverlayItem[] = []
  for (const clip of timeline.clips) {
    if (clip.sourceType !== 'overlay' || !clip.sourceId) continue
    const o = overlayById.get(clip.sourceId)
    if (!o) continue
    outOverlays.push({
      ...o,
      id: `${o.id}@${clip.id}`,
      startSec: clip.startSec,
      endSec: clip.startSec + clip.durationSec,
    })
  }

  return { segments, cues: outCues, overlays: outOverlays, totalSec, muted }
}

function drawSubtitles(
  ctx: CanvasRenderingContext2D,
  cues: SubtitleCue[],
  style: SubtitleStyle,
  t: number,
  cw: number,
  ch: number,
) {
  const active = cues.find((c) => t >= c.startSec && t < c.endSec)
  if (!active) return

  const fontSize = Math.round(style.fontSize * (cw / 720))
  ctx.font = `600 ${fontSize}px ${style.fontFamily}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  let y = ch * 0.88
  if (style.position === 'top') y = ch * 0.12
  if (style.position === 'center') y = ch * 0.5

  const padding = 12
  const text = active.text
  const metrics = ctx.measureText(text)
  const tw = metrics.width + padding * 2
  const th = fontSize * 1.4
  const x = cw / 2

  ctx.fillStyle = style.backgroundColor
  ctx.fillRect(x - tw / 2, y - th / 2, tw, th)

  if (active.words && active.words.length) {
    // word-by-word approximate layout
    const words = active.words
    const full = words.map((w) => w.word).join(' ')
    const totalW = ctx.measureText(full).width
    let cx = x - totalW / 2
    for (const w of words) {
      const on = t >= w.startSec && t < w.endSec
      ctx.fillStyle = on ? style.highlightColor : style.color
      const ww = ctx.measureText(w.word + ' ').width
      ctx.fillText(w.word, cx + ctx.measureText(w.word).width / 2, y)
      cx += ww
    }
  } else {
    ctx.fillStyle = style.color
    ctx.shadowColor = style.outlineColor
    ctx.shadowBlur = style.shadow ? 4 : 0
    ctx.fillText(text, x, y)
    ctx.shadowBlur = 0
  }
}

function drawOverlays(
  ctx: CanvasRenderingContext2D,
  items: OverlayItem[],
  t: number,
  cw: number,
  ch: number,
) {
  for (const o of items) {
    if (!o.visible) continue
    if (t < o.startSec) continue
    if (o.endSec !== null && t >= o.endSec) continue
    const x = (o.x / 100) * cw
    const y = (o.y / 100) * ch
    const size = o.fontSize * (cw / 720) * o.scale
    ctx.save()
    ctx.globalAlpha = o.opacity
    ctx.fillStyle = o.color
    ctx.font = `${o.kind === 'title' ? 700 : 500} ${size}px Inter, system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.shadowColor = 'rgba(0,0,0,0.7)'
    ctx.shadowBlur = 3
    ctx.fillText(o.text, x, y)
    ctx.restore()
  }
}

function waitEvent(el: HTMLMediaElement, ev: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const ok = () => {
      cleanup()
      resolve()
    }
    const err = () => {
      cleanup()
      reject(new Error('Media error'))
    }
    const cleanup = () => {
      el.removeEventListener(ev, ok)
      el.removeEventListener('error', err)
    }
    el.addEventListener(ev, ok)
    el.addEventListener('error', err)
  })
}

/** Seek and wait; never hangs if the position is already (nearly) there. */
async function seekTo(video: HTMLVideoElement, t: number): Promise<void> {
  if (Math.abs(video.currentTime - t) < 0.01 && !video.seeking) return
  const done = waitEvent(video, 'seeked')
  video.currentTime = t
  await Promise.race([done, new Promise<void>((r) => setTimeout(r, 4000))])
}

/** rAF-based frame tick that still resolves when the tab is hidden. */
function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    let finished = false
    const fin = () => {
      if (finished) return
      finished = true
      resolve()
    }
    requestAnimationFrame(fin)
    setTimeout(fin, 500)
  })
}

export async function exportComposition(options: {
  file: File
  settings: ExportSettings
  cues?: SubtitleCue[]
  style?: SubtitleStyle
  overlays?: OverlayItem[]
  fx?: VideoFx
  /** Editor timeline; when given, cuts/trims/moves are rendered */
  timeline?: TimelineState | null
  signal?: AbortSignal
  onProgress?: (p: ExportProgress) => void
}): Promise<Blob> {
  const {
    file,
    settings,
    cues = [],
    style = DEFAULT_SUBTITLE_STYLE,
    overlays = [],
    fx = DEFAULT_VIDEO_FX,
    timeline = null,
    signal,
    onProgress,
  } = options

  let hiddenWhileRendering = false
  const onVisibility = () => {
    if (document.hidden) hiddenWhileRendering = true
  }

  const guard = () => {
    if (signal?.aborted) throw new DOMException('Dibatalkan', 'AbortError')
    if (hiddenWhileRendering) {
      throw new Error(
        'Export berhenti karena layar mati atau tab berpindah. Biarkan layar tetap menyala lalu coba lagi.',
      )
    }
  }

  onProgress?.({ phase: 'prepare', ratio: 0.05, message: 'Menyiapkan video…' })

  const url = URL.createObjectURL(file)
  const video = document.createElement('video')
  video.muted = false
  video.playsInline = true
  video.preload = 'auto'
  video.src = url

  let wakeLock: WakeLockSentinel | null = null
  let audioCtx: AudioContext | null = null

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve()
      video.onerror = () => reject(new Error('Gagal memuat video untuk export'))
    })
    guard()

    const plan = buildExportPlan({
      timeline,
      cues,
      overlays,
      sourceDurationSec: video.duration || 0,
      fallbackStartSec: settings.startSec,
      fallbackMaxSec: settings.maxDurationSec,
    })

    const canvas = document.createElement('canvas')
    canvas.width = settings.width
    canvas.height = settings.height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas tidak tersedia')
    // Safari has no ctx.filter: skip FX there instead of throwing/ignoring silently
    const supportsFilter = 'filter' in ctx

    const stream = canvas.captureStream(settings.fps)

    // Audio: element -> gain -> recorder only. NOT connected to speakers,
    // so the user hears nothing while exporting.
    audioCtx = new AudioContext()
    await audioCtx.resume().catch(() => undefined)
    const source = audioCtx.createMediaElementSource(video)
    const dest = audioCtx.createMediaStreamDestination()
    const gain = audioCtx.createGain()
    gain.gain.value = plan.muted ? 0 : fx.volume
    source.connect(gain)
    gain.connect(dest)
    for (const track of dest.stream.getAudioTracks()) stream.addTrack(track)

    const mimeCandidates = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ]
    const mime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || ''
    if (!mime) {
      throw new Error(
        'MediaRecorder WebM tidak didukung browser ini. Coba Chrome/Edge terbaru.',
      )
    }

    const chunks: Blob[] = []
    const recorder = new MediaRecorder(stream, {
      mimeType: mime,
      videoBitsPerSecond: settings.width >= 1080 ? 6_000_000 : 3_500_000,
    })
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data)
    }
    const stopped = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve()
    })

    // Keep the screen on while rendering in real time
    try {
      wakeLock = (await navigator.wakeLock?.request('screen')) ?? null
    } catch {
      wakeLock = null
    }
    document.addEventListener('visibilitychange', onVisibility)

    const speed = Math.max(0.25, fx.speed)
    const total = plan.totalSec

    const drawFrame = (t: number, showVideo: boolean) => {
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      if (showVideo) {
        ctx.save()
        if (supportsFilter) {
          ctx.filter = `brightness(${fx.brightness}%) contrast(${fx.contrast}%) saturate(${fx.saturation}%)`
        }
        coverDraw(ctx, video, canvas.width, canvas.height)
        ctx.restore()
      }
      drawOverlays(ctx, plan.overlays, t, canvas.width, canvas.height)
      drawSubtitles(ctx, plan.cues, style, t, canvas.width, canvas.height)
    }

    const report = (t: number) => {
      onProgress?.({
        phase: 'render',
        ratio: 0.1 + 0.75 * Math.min(1, t / total),
        message: `Merender ${t.toFixed(1)}s / ${total.toFixed(1)}s`,
      })
    }

    onProgress?.({ phase: 'render', ratio: 0.1, message: 'Merender frame…' })
    recorder.start(100)

    let tl = 0
    for (const seg of plan.segments) {
      // Gap before this segment: black frames + silence
      if (seg.startSec > tl + 0.02) {
        let last = performance.now()
        while (tl < seg.startSec) {
          await nextFrame()
          guard()
          const now = performance.now()
          tl += ((now - last) / 1000) * speed
          last = now
          drawFrame(Math.min(tl, seg.startSec), false)
          report(Math.min(tl, seg.startSec))
        }
      }

      await seekTo(video, seg.offsetSec)
      guard()
      video.playbackRate = speed
      await video.play()

      const endSrc = seg.offsetSec + seg.durationSec
      const wallStart = performance.now()
      const wallBudget = (seg.durationSec / speed) * 1000 + 3000
      for (;;) {
        await nextFrame()
        guard()
        const ct = video.currentTime
        if (ct >= endSrc - 0.04 || video.ended) break
        tl = seg.startSec + (ct - seg.offsetSec)
        drawFrame(tl, true)
        report(tl)
        if (performance.now() - wallStart > wallBudget) break
      }
      video.pause()
      tl = seg.startSec + seg.durationSec
    }

    onProgress?.({ phase: 'encode', ratio: 0.9, message: 'Menyelesaikan encode…' })
    if (recorder.state !== 'inactive') recorder.stop()
    await stopped

    try {
      source.disconnect()
      gain.disconnect()
    } catch {
      /* ignore */
    }

    const blob = new Blob(chunks, { type: mime.split(';')[0] })
    if (!blob.size) throw new Error('Export menghasilkan file kosong')

    onProgress?.({ phase: 'done', ratio: 1, message: 'Selesai' })
    return blob
  } finally {
    document.removeEventListener('visibilitychange', onVisibility)
    await wakeLock?.release().catch(() => undefined)
    await audioCtx?.close().catch(() => undefined)
    video.pause()
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
  }
}
