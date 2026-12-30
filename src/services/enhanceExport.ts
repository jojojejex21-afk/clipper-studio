/**
 * Export a time-range clip with optional music + image/video overlay.
 * Canvas + MediaRecorder + Web Audio (Rp0, browser-only).
 */

import type {
  MediaOverlayLayer,
  MusicLayer,
  ProPolishOptions,
  VideoFx,
} from '@/types'
import { DEFAULT_VIDEO_FX } from '@/types'

export type EnhanceExportSettings = {
  width: number
  height: number
  fps: number
  clipStartSec: number
  clipEndSec: number
}

export type EnhanceProgress = {
  ratio: number
  message: string
}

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
  ctx.drawImage(video, (cw - dw) / 2, (ch - dh) / 2, dw, dh)
}

function pipRect(
  position: MediaOverlayLayer['position'],
  cw: number,
  ch: number,
  scale: number,
) {
  const w = cw * 0.32 * scale
  const h = ch * 0.28 * scale
  const pad = 16
  switch (position) {
    case 'pip-tl':
      return { x: pad, y: pad, w, h }
    case 'pip-tr':
      return { x: cw - w - pad, y: pad, w, h }
    case 'pip-bl':
      return { x: pad, y: ch - h - pad, w, h }
    case 'pip-br':
      return { x: cw - w - pad, y: ch - h - pad, w, h }
    case 'center':
      return { x: (cw - w * 1.2) / 2, y: (ch - h * 1.2) / 2, w: w * 1.2, h: h * 1.2 }
    case 'full':
    default:
      return { x: 0, y: 0, w: cw, h: ch }
  }
}

function loadVideo(file: File): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const v = document.createElement('video')
    v.muted = true
    v.playsInline = true
    v.preload = 'auto'
    v.src = url
    v.onloadeddata = () => resolve(v)
    v.onerror = () => reject(new Error('Gagal memuat video overlay'))
  })
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Gagal memuat gambar overlay'))
    img.src = url
  })
}

async function decodeAudioFile(file: File): Promise<AudioBuffer> {
  const ctx = new AudioContext()
  try {
    const buf = await file.arrayBuffer()
    return await ctx.decodeAudioData(buf.slice(0))
  } finally {
    await ctx.close().catch(() => undefined)
  }
}

export async function exportEnhancedClip(options: {
  mainFile: File
  settings: EnhanceExportSettings
  musicFile?: File | null
  music?: MusicLayer | null
  overlayFile?: File | null
  overlay?: MediaOverlayLayer | null
  polish?: ProPolishOptions
  fx?: VideoFx
  signal?: AbortSignal
  onProgress?: (p: EnhanceProgress) => void
}): Promise<Blob> {
  const {
    mainFile,
    settings,
    musicFile,
    music,
    overlayFile,
    overlay,
    polish = {
      autoMusicFade: true,
      duckMusic: true,
      videoEdgeFade: true,
    },
    fx = DEFAULT_VIDEO_FX,
    signal,
    onProgress,
  } = options

  const assert = () => {
    if (signal?.aborted) throw new DOMException('Dibatalkan', 'AbortError')
  }

  const clipStart = settings.clipStartSec
  const clipEnd = settings.clipEndSec
  const duration = Math.max(0.5, clipEnd - clipStart)

  onProgress?.({ ratio: 0.05, message: 'Menyiapkan media…' })

  const mainUrl = URL.createObjectURL(mainFile)
  const main = document.createElement('video')
  main.playsInline = true
  main.preload = 'auto'
  main.src = mainUrl

  let overlayVideo: HTMLVideoElement | null = null
  let overlayImage: HTMLImageElement | null = null
  let overlayUrl: string | null = null

  try {
    await new Promise<void>((resolve, reject) => {
      main.onloadeddata = () => resolve()
      main.onerror = () => reject(new Error('Gagal memuat video utama'))
    })
    assert()

    if (overlayFile && overlay) {
      if (overlay.kind === 'image' || overlayFile.type.startsWith('image/')) {
        overlayImage = await loadImage(overlayFile)
      } else {
        overlayVideo = await loadVideo(overlayFile)
        overlayUrl = overlayVideo.src
      }
    }

    const canvas = document.createElement('canvas')
    canvas.width = settings.width
    canvas.height = settings.height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas tidak tersedia')

    const fps = settings.fps
    const stream = canvas.captureStream(fps)

    // --- Audio graph: main video + optional music ---
    const audioCtx = new AudioContext()
    const dest = audioCtx.createMediaStreamDestination()
    const mainSource = audioCtx.createMediaElementSource(main)
    const mainGain = audioCtx.createGain()
    mainGain.gain.value = fx.volume
    mainSource.connect(mainGain)
    mainGain.connect(dest)
    mainGain.connect(audioCtx.destination)

    let musicSource: AudioBufferSourceNode | null = null
    let musicGain: GainNode | null = null

    if (musicFile && music) {
      onProgress?.({ ratio: 0.12, message: 'Menyiapkan lagu…' })
      const buffer = await decodeAudioFile(musicFile)
      musicSource = audioCtx.createBufferSource()
      musicSource.buffer = buffer
      musicGain = audioCtx.createGain()
      const baseVol = Math.min(1, Math.max(0, music.volume)) * (polish.duckMusic ? 0.45 : 0.7)
      const fadeIn = polish.autoMusicFade ? Math.max(music.fadeInSec, 0.6) : music.fadeInSec
      const fadeOut = polish.autoMusicFade ? Math.max(music.fadeOutSec, 0.8) : music.fadeOutSec
      const t0 = audioCtx.currentTime
      musicGain.gain.setValueAtTime(0, t0)
      musicGain.gain.linearRampToValueAtTime(baseVol, t0 + fadeIn)
      const playDur = Math.min(
        buffer.duration,
        music.endSec != null
          ? music.endSec - music.startSec
          : duration - (music.startSec - clipStart),
      )
      if (playDur > fadeOut && fadeOut > 0) {
        musicGain.gain.setValueAtTime(baseVol, t0 + Math.max(0, playDur - fadeOut))
        musicGain.gain.linearRampToValueAtTime(0, t0 + playDur)
      }
      musicSource.connect(musicGain)
      musicGain.connect(dest)
      // offset into music file = 0; when on timeline relative to clip:
      const delay = Math.max(0, music.startSec - clipStart)
      musicSource.start(t0 + delay, 0, Math.max(0.1, playDur))
    }

    for (const track of dest.stream.getAudioTracks()) {
      stream.addTrack(track)
    }

    const mimeCandidates = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ]
    const mime =
      mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || ''
    if (!mime) throw new Error('MediaRecorder WebM tidak didukung di browser ini')

    const chunks: Blob[] = []
    const recorder = new MediaRecorder(stream, {
      mimeType: mime,
      videoBitsPerSecond: settings.width >= 1080 ? 5_000_000 : 3_000_000,
    })
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data)
    }
    const stopped = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve()
    })

    main.currentTime = clipStart
    await new Promise<void>((resolve, reject) => {
      const ok = () => {
        main.removeEventListener('seeked', ok)
        resolve()
      }
      main.addEventListener('seeked', ok)
      main.addEventListener('error', () => reject(new Error('Seek gagal')))
    })
    assert()

    main.playbackRate = fx.speed
    recorder.start(100)
    await main.play()

    const edgeFade = polish.videoEdgeFade ? 0.4 : 0

    await new Promise<void>((resolve, reject) => {
      const draw = () => {
        try {
          assert()
          const t = main.currentTime
          if (t >= clipEnd - 0.04 || main.ended) {
            main.pause()
            resolve()
            return
          }

          ctx.fillStyle = '#000'
          ctx.fillRect(0, 0, canvas.width, canvas.height)

          // edge fade opacity
          let fade = 1
          if (edgeFade > 0) {
            const local = t - clipStart
            if (local < edgeFade) fade = local / edgeFade
            const remain = clipEnd - t
            if (remain < edgeFade) fade = Math.min(fade, remain / edgeFade)
          }

          ctx.save()
          ctx.globalAlpha = fade
          ctx.filter = `brightness(${fx.brightness}%) contrast(${fx.contrast}%) saturate(${fx.saturation}%)`
          coverDraw(ctx, main, canvas.width, canvas.height)
          ctx.restore()

          if (overlay && (overlayImage || overlayVideo)) {
            if (t >= overlay.startSec && t < overlay.endSec) {
              const r = pipRect(overlay.position, canvas.width, canvas.height, overlay.scale)
              ctx.save()
              ctx.globalAlpha = overlay.opacity * fade
              if (overlayImage) {
                ctx.drawImage(overlayImage, r.x, r.y, r.w, r.h)
              } else if (overlayVideo) {
                const localT = t - overlay.startSec
                if (Math.abs(overlayVideo.currentTime - localT) > 0.35) {
                  overlayVideo.currentTime = Math.max(0, localT)
                }
                if (overlayVideo.paused) void overlayVideo.play().catch(() => undefined)
                ctx.drawImage(overlayVideo, r.x, r.y, r.w, r.h)
              }
              // thin border for PIP look
              if (overlay.position !== 'full') {
                ctx.strokeStyle = 'rgba(255,255,255,0.35)'
                ctx.lineWidth = 2
                ctx.strokeRect(r.x, r.y, r.w, r.h)
              }
              ctx.restore()
            }
          }

          const ratio = 0.15 + 0.75 * Math.min(1, (t - clipStart) / duration)
          onProgress?.({
            ratio,
            message: `Render ${format(t - clipStart)} / ${format(duration)}`,
          })
          requestAnimationFrame(draw)
        } catch (e) {
          reject(e)
        }
      }
      requestAnimationFrame(draw)
    })

    onProgress?.({ ratio: 0.92, message: 'Menyelesaikan encode…' })
    if (recorder.state !== 'inactive') recorder.stop()
    await stopped

    try {
      musicSource?.stop()
    } catch {
      /* ignore */
    }
    try {
      mainSource.disconnect()
      mainGain.disconnect()
      musicGain?.disconnect()
      await audioCtx.close()
    } catch {
      /* ignore */
    }

    const blob = new Blob(chunks, { type: mime.split(';')[0] })
    if (!blob.size) throw new Error('Export kosong')
    onProgress?.({ ratio: 1, message: 'Selesai' })
    return blob
  } finally {
    main.pause()
    main.removeAttribute('src')
    main.load()
    URL.revokeObjectURL(mainUrl)
    if (overlayVideo) {
      overlayVideo.pause()
      overlayVideo.removeAttribute('src')
      overlayVideo.load()
    }
    if (overlayUrl) URL.revokeObjectURL(overlayUrl)
  }
}

function format(s: number) {
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${m}:${String(sec).padStart(2, '0')}`
}
