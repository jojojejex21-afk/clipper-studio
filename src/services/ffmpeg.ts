/**
 * CLIPPER STUDIO — FFmpeg.wasm service (single-thread core)
 * Runs entirely in the browser. No upload to any server.
 *
 * Single-thread core is used so COOP/COEP headers are NOT required.
 * Multi-thread can be added later when cross-origin isolation is configured.
 */

import { FFmpeg } from '@ffmpeg/ffmpeg'
import { fetchFile, toBlobURL } from '@ffmpeg/util'
import type { ProcessProgress, VideoMetadata } from '@/types'

// Single-thread core from CDN (cached by browser after first load ~25–32 MB)
const CORE_VERSION = '0.12.10'
const CORE_BASE = `https://cdn.jsdelivr.net/npm/@ffmpeg/core@${CORE_VERSION}/dist/esm`

let ffmpegInstance: FFmpeg | null = null
let loadPromise: Promise<FFmpeg> | null = null
let loaded = false

export function isFFmpegLoaded(): boolean {
  return loaded
}

export async function getFFmpeg(
  onLog?: (msg: string) => void,
  onProgress?: (p: ProcessProgress) => void,
): Promise<FFmpeg> {
  if (ffmpegInstance && loaded) {
    if (onLog) {
      ffmpegInstance.on('log', ({ message }) => onLog(message))
    }
    if (onProgress) {
      ffmpegInstance.on('progress', ({ progress, time }) => {
        onProgress({
          ratio: progress,
          time: typeof time === 'number' ? `${(time / 1_000_000).toFixed(1)}s` : undefined,
        })
      })
    }
    return ffmpegInstance
  }

  if (loadPromise) return loadPromise

  loadPromise = (async () => {
    const ffmpeg = new FFmpeg()

    if (onLog) {
      ffmpeg.on('log', ({ message }) => onLog(message))
    }
    if (onProgress) {
      ffmpeg.on('progress', ({ progress, time }) => {
        onProgress({
          ratio: progress,
          time: typeof time === 'number' ? `${(time / 1_000_000).toFixed(1)}s` : undefined,
        })
      })
    }

    await ffmpeg.load({
      coreURL: await toBlobURL(`${CORE_BASE}/ffmpeg-core.js`, 'text/javascript'),
      wasmURL: await toBlobURL(`${CORE_BASE}/ffmpeg-core.wasm`, 'application/wasm'),
    })

    ffmpegInstance = ffmpeg
    loaded = true
    return ffmpeg
  })()

  try {
    return await loadPromise
  } catch (err) {
    loadPromise = null
    ffmpegInstance = null
    loaded = false
    throw err
  }
}

export function terminateFFmpeg(): void {
  if (ffmpegInstance) {
    try {
      ffmpegInstance.terminate()
    } catch {
      /* ignore */
    }
  }
  ffmpegInstance = null
  loadPromise = null
  loaded = false
}

/** Read basic metadata from HTML5 video element (fast, no WASM needed) */
export function probeVideoElement(
  file: File,
): Promise<Pick<VideoMetadata, 'durationSec' | 'width' | 'height'>> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.muted = true
    video.playsInline = true

    const cleanup = () => {
      video.removeAttribute('src')
      video.load()
      URL.revokeObjectURL(url)
    }

    video.onloadedmetadata = () => {
      const durationSec = Number.isFinite(video.duration) ? video.duration : 0
      const width = video.videoWidth || 0
      const height = video.videoHeight || 0
      cleanup()
      resolve({ durationSec, width, height })
    }

    video.onerror = () => {
      cleanup()
      reject(new Error('Gagal membaca metadata video. Format mungkin tidak didukung browser.'))
    }

    video.src = url
  })
}

/**
 * Probe with FFmpeg (-i) and parse stderr/log for codec info.
 * Falls back gracefully if parsing fails.
 */
export async function probeWithFFmpeg(
  file: File,
  onLog?: (msg: string) => void,
): Promise<Partial<VideoMetadata>> {
  const ffmpeg = await getFFmpeg(onLog)
  const inputName = 'probe_input' + extensionOf(file.name)

  const logs: string[] = []
  const logHandler = ({ message }: { message: string }) => {
    logs.push(message)
    onLog?.(message)
  }
  ffmpeg.on('log', logHandler)

  try {
    await ffmpeg.writeFile(inputName, await fetchFile(file))
    // FFmpeg returns non-zero when only probing; we still get logs
    try {
      await ffmpeg.exec(['-i', inputName])
    } catch {
      /* expected — no output file */
    }

    const joined = logs.join('\n')
    const videoCodec = matchCodec(joined, /Video:\s*([a-zA-Z0-9_]+)/)
    const audioCodec = matchCodec(joined, /Audio:\s*([a-zA-Z0-9_]+)/)
    const fpsMatch = joined.match(/,\s*([\d.]+)\s*fps/)
    const bitrateMatch = joined.match(/bitrate:\s*([\d.]+\s*\w+\/s)/i)

    return {
      videoCodec: videoCodec ?? undefined,
      audioCodec: audioCodec ?? undefined,
      fps: fpsMatch ? parseFloat(fpsMatch[1]) : undefined,
      bitrate: bitrateMatch ? bitrateMatch[1] : undefined,
    }
  } finally {
    try {
      await ffmpeg.deleteFile(inputName)
    } catch {
      /* ignore */
    }
  }
}

/**
 * Fast trim using stream copy (no re-encode) when possible.
 * startSec / durationSec in seconds.
 */
export async function trimVideo(
  file: File,
  startSec: number,
  durationSec: number,
  onProgress?: (p: ProcessProgress) => void,
  onLog?: (msg: string) => void,
): Promise<Blob> {
  const ffmpeg = await getFFmpeg(onLog, onProgress)
  const ext = extensionOf(file.name) || '.mp4'
  const inputName = 'input' + ext
  const outputName = 'output' + ext

  await ffmpeg.writeFile(inputName, await fetchFile(file))

  // -ss before -i for fast seek; -c copy avoids re-encode (fast, low memory)
  await ffmpeg.exec([
    '-ss',
    String(Math.max(0, startSec)),
    '-i',
    inputName,
    '-t',
    String(Math.max(0.1, durationSec)),
    '-c',
    'copy',
    '-avoid_negative_ts',
    'make_zero',
    outputName,
  ])

  const data = await ffmpeg.readFile(outputName)
  const bytes = data instanceof Uint8Array ? data : new TextEncoder().encode(String(data))
  // Ensure we pass a real ArrayBuffer-backed Uint8Array for BlobPart
  const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
  const blob = new Blob([ab], { type: file.type || 'video/mp4' })

  try {
    await ffmpeg.deleteFile(inputName)
    await ffmpeg.deleteFile(outputName)
  } catch {
    /* ignore */
  }

  return blob
}

function extensionOf(name: string): string {
  const i = name.lastIndexOf('.')
  return i >= 0 ? name.slice(i).toLowerCase() : '.mp4'
}

function matchCodec(text: string, re: RegExp): string | null {
  const m = text.match(re)
  return m ? m[1] : null
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

export function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '—'
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = Math.floor(sec % 60)
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}
