/**
 * In-browser Whisper via @huggingface/transformers (ONNX).
 * Model: Xenova/whisper-tiny (multilingual, includes Indonesian).
 * First load downloads ~40–80 MB (cached by the browser).
 *
 * No paid API. Runs on device (WASM / WebGPU if available).
 */

import { extractMonoPcm } from '@/services/audioExtract'
import type { SubtitleCue } from '@/types'

export type WhisperLoadProgress = {
  status: string
  progress?: number
  file?: string
  loaded?: number
  total?: number
}

export type TranscribeProgress = {
  status: 'loading_model' | 'extracting_audio' | 'transcribing' | 'done' | 'error'
  ratio: number
  message: string
}

type AsrPipeline = (
  audio: Float32Array | string,
  options?: Record<string, unknown>,
) => Promise<{
  text?: string
  chunks?: Array<{
    text: string
    timestamp: [number, number] | number[]
  }>
}>

const MODEL_ID = 'Xenova/whisper-tiny'
const MAX_TRANSCRIBE_SEC = 180

let worker: Worker | null = null
let ready = false
let seq = 0
let onModelProgress: ((p: WhisperLoadProgress) => void) | undefined
const pending = new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void }>()

/** Kill the worker (timeout / crash); the next call starts a fresh one. */
function resetWorker(reason: string) {
  worker?.terminate()
  worker = null
  ready = false
  for (const p of pending.values()) p.reject(new Error(reason))
  pending.clear()
}

function call(type: 'load' | 'run', audio?: Float32Array, options?: Record<string, unknown>): Promise<any> {
  if (!worker) {
    worker = new Worker(new URL('./whisper.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e) => {
      const m = e.data
      if (m.type === 'progress') return onModelProgress?.(m.p)
      const p = pending.get(m.id)
      pending.delete(m.id)
      if (m.type === 'error') p?.reject(new Error(m.message))
      else {
        ready = true
        p?.resolve(m.result)
      }
    }
    worker.onerror = (e) => resetWorker(e.message || 'Mesin transkripsi gagal dimuat')
  }
  const id = ++seq
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject })
    worker!.postMessage({ id, type, model: MODEL_ID, audio, options })
  })
}

export function isWhisperReady(): boolean {
  return ready
}

export async function loadWhisper(
  onProgress?: (p: WhisperLoadProgress) => void,
): Promise<AsrPipeline> {
  onModelProgress = onProgress
  await call('load')
  return (audio, options) => call('run', audio as Float32Array, options)
}

/** Part of the source to transcribe (source-time seconds). */
export type AudioRange = { startSec: number; maxSec: number }

function sliceAudio(audio: Float32Array, range?: AudioRange): Float32Array {
  if (!range) return audio
  const from = Math.max(0, Math.floor(range.startSec * 16000))
  return audio.subarray(from, from + Math.floor(range.maxSec * 16000))
}

/** Decode file to mono 16 kHz Float32 for Whisper */
export async function extractAudioFloat32(
  file: File,
  onProgress?: (ratio: number) => void,
  range?: AudioRange,
): Promise<Float32Array> {
  onProgress?.(0.1)

  // Preferred path: FFmpeg → 16 kHz mono, first 3 minutes only (low RAM).
  try {
    const pcm = await extractMonoPcm(file, {
      sampleRate: 16000,
      startSec: range?.startSec ?? 0,
      maxSeconds: range?.maxSec ?? MAX_TRANSCRIBE_SEC,
    })
    if (pcm.length > 0) {
      onProgress?.(1)
      return pcm
    }
  } catch {
    // fall through to Web Audio fallback
  }

  const buf = await file.arrayBuffer()
  onProgress?.(0.3)

  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext
  const ctx = new Ctx()
  try {
    const audio = await ctx.decodeAudioData(buf)
    onProgress?.(0.6)
    const ch0 = audio.getChannelData(0)
    let mono: Float32Array
    if (audio.numberOfChannels > 1) {
      mono = new Float32Array(ch0.length)
      for (let c = 0; c < audio.numberOfChannels; c++) {
        const d = audio.getChannelData(c)
        for (let i = 0; i < d.length; i++) mono[i] += d[i] / audio.numberOfChannels
      }
    } else {
      mono = ch0
    }

    // Resample to 16 kHz
    const targetRate = 16000
    if (audio.sampleRate === targetRate) {
      onProgress?.(1)
      return sliceAudio(mono, range)
    }
    const ratio = audio.sampleRate / targetRate
    const newLen = Math.floor(mono.length / ratio)
    const out = new Float32Array(newLen)
    for (let i = 0; i < newLen; i++) {
      const src = i * ratio
      const i0 = Math.floor(src)
      const i1 = Math.min(mono.length - 1, i0 + 1)
      const t = src - i0
      out[i] = mono[i0] * (1 - t) + mono[i1] * t
    }
    onProgress?.(1)
    return sliceAudio(out, range)
  } finally {
    await ctx.close().catch(() => undefined)
  }
}

function chunksToCues(
  chunks: Array<{ text: string; timestamp: [number, number] | number[] }>,
): SubtitleCue[] {
  return chunks
    .map((c, i) => {
      const ts = c.timestamp
      const start = Array.isArray(ts) ? Number(ts[0]) || 0 : 0
      const end = Array.isArray(ts) ? Number(ts[1]) || start + 1 : start + 1
      const text = (c.text || '').trim()
      if (!text) return null
      return {
        id: `cue_${i}_${Math.round(start * 100)}`,
        startSec: start,
        endSec: Math.max(start + 0.2, end),
        text,
      } as SubtitleCue
    })
    .filter(Boolean) as SubtitleCue[]
}

/** Split long cues into roughly word-level for highlight (approximation) */
function approximateWords(cues: SubtitleCue[]): SubtitleCue[] {
  return cues.map((cue) => {
    const parts = cue.text.split(/\s+/).filter(Boolean)
    if (parts.length <= 1) {
      return {
        ...cue,
        words: [{ word: cue.text, startSec: cue.startSec, endSec: cue.endSec }],
      }
    }
    const dur = cue.endSec - cue.startSec
    // Longer words take longer to say: weight by letters (+1 for the pause)
    const weights = parts.map((w) => w.length + 1)
    const total = weights.reduce((a, b) => a + b, 0)
    let acc = 0
    const words = parts.map((word, i) => {
      const s = cue.startSec + (dur * acc) / total
      acc += weights[i]
      const e = cue.startSec + (dur * acc) / total
      return { word, startSec: s, endSec: e }
    })
    return { ...cue, words }
  })
}

export async function transcribeFile(
  file: File,
  language: string | null,
  onProgress?: (p: TranscribeProgress) => void,
  range?: AudioRange,
): Promise<SubtitleCue[]> {
  // Model download and audio extraction run in PARALLEL (both can be slow
  // the first time), with one combined status line.
  let modelPct = isWhisperReady() ? 1 : 0
  let audioPct = 0
  const prep = () => {
    onProgress?.({
      status: 'loading_model',
      ratio: 0.05 + 0.5 * ((modelPct + audioPct) / 2),
      message: `Menyiapkan: model ${Math.round(modelPct * 100)}% · audio ${Math.round(audioPct * 100)}%`,
    })
  }
  prep()

  const files = new Map<string, { loaded: number; total: number }>()
  const [asr, audio] = await Promise.all([
    loadWhisper((lp) => {
      if (lp.file && typeof lp.total === 'number' && typeof lp.loaded === 'number') {
        files.set(lp.file, { loaded: lp.loaded, total: lp.total })
      } else if (lp.file && lp.status === 'done') {
        const f = files.get(lp.file)
        if (f) f.loaded = f.total
      }
      let loaded = 0
      let total = 0
      for (const f of files.values()) {
        loaded += f.loaded
        total += f.total
      }
      if (total > 0) modelPct = Math.min(1, loaded / total)
      prep()
    }).then((m) => {
      modelPct = 1
      prep()
      return m
    }),
    extractAudioFloat32(
      file,
      (r) => {
        audioPct = r
        prep()
      },
      range,
    ).then((a) => {
      audioPct = 1
      prep()
      return a
    }),
  ])

  // Limit very long audio for browser stability (~3 min @ 16k)
  const maxSamples = 16000 * MAX_TRANSCRIBE_SEC
  const clipped =
    audio.length > maxSamples ? audio.subarray(0, maxSamples) : audio
  if (audio.length >= maxSamples - 16000) {
    onProgress?.({
      status: 'transcribing',
      ratio: 0.62,
      message: 'Bagian yang diproses dibatasi maksimal 3 menit…',
    })
  }


  const options: Record<string, unknown> = {
    return_timestamps: true,
    chunk_length_s: 30,
    stride_length_s: 5,
  }
  if (language) {
    options.language = language
    options.task = 'transcribe'
  }

  // Inference is a single long call with no progress events: show a live
  // timer so it never looks frozen, and give up after 10 minutes.
  const audioSec = clipped.length / 16000
  const t0 = Date.now()
  const tick = setInterval(() => {
    const secs = (Date.now() - t0) / 1000
    onProgress?.({
      status: 'transcribing',
      ratio: Math.min(0.95, 0.6 + 0.35 * (secs / (audioSec * 1.5 + 20))),
      message: `Mentranskripsi… ${Math.round(secs)} dtk berlalu (di HP bisa 1–3 menit)`,
    })
  }, 1000)
  let timer: ReturnType<typeof setTimeout> | undefined
  let result: Awaited<ReturnType<AsrPipeline>>
  try {
    result = await Promise.race([
      asr(clipped, options),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => {
            resetWorker('Transkripsi dihentikan')
            reject(
              new Error(
                'Transkripsi terlalu lama (lebih dari 10 menit). Coba klip yang lebih pendek.',
              ),
            )
          },
          600_000,
        )
      }),
    ])
  } finally {
    clearInterval(tick)
    if (timer) clearTimeout(timer)
  }

  let cues: SubtitleCue[] = []
  if (result.chunks && result.chunks.length) {
    cues = chunksToCues(result.chunks)
  } else if (result.text) {
    cues = [
      {
        id: 'cue_0',
        startSec: 0,
        endSec: Math.max(1, clipped.length / 16000),
        text: result.text.trim(),
      },
    ]
  }

  cues = approximateWords(cues)

  // Whisper times are relative to the extracted part: shift to source time
  const offset = range?.startSec ?? 0
  if (offset > 0) {
    cues = cues.map((c) => ({
      ...c,
      id: `${c.id}_${Math.round(offset)}`,
      startSec: c.startSec + offset,
      endSec: c.endSec + offset,
      words: c.words?.map((w) => ({
        ...w,
        startSec: w.startSec + offset,
        endSec: w.endSec + offset,
      })),
    }))
  }

  onProgress?.({
    status: 'done',
    ratio: 1,
    message: `Selesai — ${cues.length} segmen`,
  })

  return cues
}

export function cuesToSrt(cues: SubtitleCue[]): string {
  const fmt = (s: number) => {
    const h = Math.floor(s / 3600)
    const m = Math.floor((s % 3600) / 60)
    const sec = Math.floor(s % 60)
    const ms = Math.floor((s % 1) * 1000)
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(ms).padStart(3, '0')}`
  }
  return cues
    .map(
      (c, i) =>
        `${i + 1}\n${fmt(c.startSec)} --> ${fmt(c.endSec)}\n${c.text}\n`,
    )
    .join('\n')
}
