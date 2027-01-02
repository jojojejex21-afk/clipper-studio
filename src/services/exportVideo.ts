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
import { findActiveCue, layoutWords } from '@/services/subtitleLayout'
import { animTransform } from '@/services/overlays'
import { drawKinetic, drawIntro, drawWipeLine, zoomAt, INTRO_SEC, WIPE_END_SEC, type KineticRender } from '@/services/kineticStyle'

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

  // Output starts at the first video clip (e.g. a clip cut from minute 12)
  const t0 = segments[0].startSec
  if (t0 > 0.01) {
    return {
      segments: segments.map((g) => ({ ...g, startSec: g.startSec - t0 })),
      cues: outCues
        .filter((c) => c.endSec > t0)
        .map((c) => ({
          ...c,
          startSec: Math.max(0, c.startSec - t0),
          endSec: c.endSec - t0,
          words: c.words?.map((w) => ({
            ...w,
            startSec: w.startSec - t0,
            endSec: w.endSec - t0,
          })),
        })),
      overlays: outOverlays
        .filter((o) => o.endSec === null || o.endSec > t0)
        .map((o) => ({
          ...o,
          startSec: Math.max(0, o.startSec - t0),
          endSec: o.endSec === null ? null : o.endSec - t0,
        })),
      totalSec: totalSec - t0,
      muted,
    }
  }

  return { segments, cues: outCues, overlays: outOverlays, totalSec, muted }
}

function rrect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, r)
  else ctx.rect(x, y, w, h)
  ctx.fill()
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxW: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w
    if (cur && ctx.measureText(next).width > maxW) {
      lines.push(cur)
      cur = w
    } else {
      cur = next
    }
  }
  if (cur) lines.push(cur)
  return lines.length ? lines : ['']
}

function drawSubtitles(
  ctx: CanvasRenderingContext2D,
  cues: SubtitleCue[],
  style: SubtitleStyle,
  t: number,
  cw: number,
  ch: number,
) {
  const active = findActiveCue(cues, t)
  if (!active) return
  const words = layoutWords(active, t, style)
  if (!words.length) return

  const scale = cw / 720
  const fontSize = Math.round(style.fontSize * scale)
  ctx.save()
  ctx.font = `${style.fontWeight ?? 700} ${fontSize}px ${style.fontFamily}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'

  const space = ctx.measureText(' ').width
  const maxW = cw * 0.88
  type Item = { text: string; on: boolean; w: number }
  const items: Item[] = words.map((w) => ({ ...w, w: ctx.measureText(w.text).width }))
  const lines: Item[][] = [[]]
  let lineW = 0
  for (const it of items) {
    const cur = lines[lines.length - 1]
    const add = (cur.length ? space : 0) + it.w
    if (cur.length && lineW + add > maxW) {
      lines.push([it])
      lineW = it.w
    } else {
      cur.push(it)
      lineW += add
    }
  }

  const lineH = fontSize * 1.25
  const blockH = lines.length * lineH
  const yc =
    (style.position === 'top' ? 0.14 : style.position === 'center' ? 0.5 : 0.78) * ch
  const hasBg = !!style.backgroundColor && style.backgroundColor !== 'transparent'
  const pad = fontSize * 0.3

  lines.forEach((line, li) => {
    const w = line.reduce((a, it, i) => a + it.w + (i ? space : 0), 0)
    let x = (cw - w) / 2
    const y = yc - blockH / 2 + li * lineH + lineH / 2
    if (hasBg) {
      ctx.fillStyle = style.backgroundColor
      rrect(ctx, x - pad * 1.5, y - lineH / 2, w + pad * 3, lineH, fontSize * 0.35)
    }
    for (const it of line) {
      if (style.shadow) {
        ctx.shadowColor = 'rgba(0,0,0,0.85)'
        ctx.shadowBlur = 6 * scale
        ctx.shadowOffsetY = 2 * scale
      }
      if (style.outlineWidth > 0) {
        ctx.lineWidth = style.outlineWidth * scale * 2
        ctx.strokeStyle = style.outlineColor
        ctx.strokeText(it.text, x, y)
      }
      ctx.fillStyle = it.on ? style.highlightColor : style.color
      ctx.fillText(it.text, x, y)
      ctx.shadowColor = 'transparent'
      x += it.w + space
    }
  })
  ctx.restore()
}

function drawOverlays(
  ctx: CanvasRenderingContext2D,
  items: OverlayItem[],
  t: number,
  cw: number,
  ch: number,
) {
  const scale = cw / 720
  for (const o of items) {
    if (!o.visible) continue
    if (t < o.startSec) continue
    if (o.endSec !== null && t >= o.endSec) continue

    const localT = t - o.startSec
    const dur =
      o.endSec !== null ? Math.max(0.2, o.endSec - o.startSec) : 4
    const anim = animTransform(o.animation, localT, dur)

    const size = o.fontSize * scale * o.scale * anim.scale * (o.isEmoji ? 1.35 : 1)
    const family = o.isEmoji
      ? 'Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif'
      : (o.fontFamily ?? 'Inter, system-ui, sans-serif')
    const text = o.uppercase && !o.isEmoji ? o.text.toUpperCase() : o.text

    ctx.save()
    ctx.globalAlpha = o.opacity * anim.opacity
    ctx.font = `${o.fontWeight ?? (o.kind === 'title' ? 700 : 600)} ${size}px ${family}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'

    const lines = wrapText(ctx, text, cw * 0.85)
    const lineH = size * 1.2
    const blockH = lines.length * lineH
    const maxLine = Math.max(1, ...lines.map((l) => ctx.measureText(l).width))
    const x = (o.x / 100) * cw
    const yc = (o.y / 100) * ch + anim.dy * scale

    if (o.background) {
      const px = size * 0.55
      const py = size * 0.28
      ctx.fillStyle = o.background
      rrect(
        ctx,
        x - maxLine / 2 - px,
        yc - blockH / 2 - py,
        maxLine + px * 2,
        blockH + py * 2,
        size * 0.35,
      )
    }

    lines.forEach((l, i) => {
      const y = yc - blockH / 2 + i * lineH + lineH / 2
      if (o.outlineWidth && o.outlineWidth > 0 && !o.isEmoji) {
        ctx.lineWidth = o.outlineWidth * scale * 2
        ctx.strokeStyle = o.outlineColor ?? '#000'
        ctx.strokeText(l, x, y)
      } else if (!o.background && !o.isEmoji) {
        ctx.shadowColor = 'rgba(0,0,0,0.8)'
        ctx.shadowBlur = 4
      }
      if (o.isEmoji) {
        ctx.shadowColor = 'rgba(0,0,0,0.35)'
        ctx.shadowBlur = 8
      }
      ctx.fillStyle = o.color
      ctx.fillText(l, x, y)
      ctx.shadowColor = 'transparent'
    })
    ctx.restore()
  }
}

/** Make sure web fonts used by subtitles/overlays are ready before drawing. */
async function loadFonts(style: SubtitleStyle, items: OverlayItem[]) {
  const families = new Set<string>([style.fontFamily])
  for (const o of items) if (o.fontFamily) families.add(o.fontFamily)
  try {
    await Promise.all(
      [...families].flatMap((f) => [
        document.fonts.load(`400 32px ${f}`),
        document.fonts.load(`700 32px ${f}`),
        document.fonts.load(`900 32px ${f}`),
      ]),
    )
  } catch {
    /* fall back to default fonts */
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
  /** "Gaya Kinetik" look; omit for the plain export */
  kinetic?: KineticRender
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
    kinetic,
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

    await loadFonts(style, plan.overlays)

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

    const drawStyled = (t: number, showVideo: boolean) => {
      const bgMode = fx.backgroundMode || 'original'
      const bgColor = fx.backgroundColor || '#0B0B12'
      ctx.fillStyle = bgMode === 'solid' ? bgColor : '#000'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      if (showVideo) {
        ctx.save()
        if (kinetic) {
          const z = zoomAt(plan.cues, t)
          ctx.translate(canvas.width / 2, canvas.height * 0.4)
          ctx.scale(z, z)
          ctx.translate(-canvas.width / 2, -canvas.height * 0.4)
        }
        if (supportsFilter) {
          let filter = `brightness(${fx.brightness}%) contrast(${fx.contrast}%) saturate(${fx.saturation}%)`
          if (bgMode === 'blur') {
            filter += ` blur(${fx.blurPx ?? 12}px)`
          }
          ctx.filter = filter
        }
        if (bgMode === 'dim') {
          coverDraw(ctx, video, canvas.width, canvas.height)
          ctx.fillStyle = 'rgba(0,0,0,0.45)'
          ctx.fillRect(0, 0, canvas.width, canvas.height)
        } else if (bgMode === 'vignette') {
          coverDraw(ctx, video, canvas.width, canvas.height)
          const g = ctx.createRadialGradient(
            canvas.width / 2,
            canvas.height / 2,
            canvas.height * 0.2,
            canvas.width / 2,
            canvas.height / 2,
            canvas.height * 0.75,
          )
          g.addColorStop(0, 'rgba(0,0,0,0)')
          g.addColorStop(1, 'rgba(0,0,0,0.65)')
          ctx.fillStyle = g
          ctx.fillRect(0, 0, canvas.width, canvas.height)
        } else if (bgMode === 'solid') {
          // video slightly inset over solid color
          const inset = 0.06
          const iw = canvas.width * (1 - inset * 2)
          const ih = canvas.height * (1 - inset * 2)
          const vw = video.videoWidth || iw
          const vh = video.videoHeight || ih
          const sc = Math.min(iw / vw, ih / vh)
          const dw = vw * sc
          const dh = vh * sc
          ctx.drawImage(
            video,
            (canvas.width - dw) / 2,
            (canvas.height - dh) / 2,
            dw,
            dh,
          )
        } else {
          coverDraw(ctx, video, canvas.width, canvas.height)
        }
        ctx.restore()
      }
      drawOverlays(ctx, plan.overlays, t, canvas.width, canvas.height)
      if (kinetic) drawKinetic(ctx, kinetic, t, total, canvas.width, canvas.height)
      // Subtitles are hidden behind the end CTA card
      if (kinetic?.cta && total > 4 && total - t <= 2.5) return
      drawSubtitles(ctx, plan.cues, style, t, canvas.width, canvas.height)
    }

    const drawFrame = (t: number, showVideo: boolean) => {
      drawStyled(t, showVideo)
      if (!kinetic) return
      const { width: cw, height: ch } = canvas
      // Short clips skip the wipe so it never collides with the end card
      if (kinetic.beforeAfter && showVideo && total > 8 && t < WIPE_END_SEC) {
        const from = kinetic.intro ? INTRO_SEC : 0
        if (t >= from) {
          // Line moves left to right, revealing the edited look behind it
          const lineX = cw * Math.min(1, Math.max(0, (t - from - 0.6) / (WIPE_END_SEC - from - 0.6)))
          ctx.save()
          ctx.beginPath()
          ctx.rect(lineX, 0, cw - lineX, ch)
          ctx.clip()
          coverDraw(ctx, video, cw, ch)
          ctx.restore()
          drawWipeLine(ctx, lineX, cw, ch)
        }
      }
      if (kinetic.intro) drawIntro(ctx, kinetic.intro, t, cw, ch)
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
