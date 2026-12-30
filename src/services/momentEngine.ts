/**
 * Local moment / highlight engine (zero-cost, browser-only).
 *
 * Signals used:
 * 1. Audio RMS energy over time (Web Audio API decode)
 * 2. Optional scene-change proxy via sparse canvas frame sampling
 * 3. Silence / boundary detection for natural cut points
 *
 * This is heuristic analysis — NOT a cloud LLM and does NOT guarantee FYP.
 * Labels like "potensi viral" are ranking hints only.
 */

import { extractMonoPcm, extractMonoPcmSegments } from '@/services/audioExtract'
import type {
  AnalysisProgress,
  AnalysisResult,
  ClipCandidate,
  ClipDurationPreset,
  MomentReason,
} from '@/types'

export type AnalyzeOptions = {
  targetDuration: ClipDurationPreset
  maxClips?: number
  /** Sample energy every N seconds */
  hopSec?: number
  /** Enable sparse visual scene sampling (slower) */
  enableScene?: boolean
  /**
   * Max seconds of audio to analyse in total (default 120).
   * Long videos are sampled as several short windows across the timeline.
   */
  maxAnalysisSec?: number
  onProgress?: (p: AnalysisProgress) => void
  signal?: AbortSignal
}

function assertNotAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw new DOMException('Analisis dibatalkan', 'AbortError')
}

/** Preferred: FFmpeg 8 kHz mono with time limit. Fallback: Web Audio (capped). */
async function decodeMonoSegment(
  file: File,
  startSec: number,
  maxSeconds: number,
  signal?: AbortSignal,
  onMsg?: (m: string) => void,
): Promise<{ samples: Float32Array; sampleRate: number }> {
  assertNotAborted(signal)
  onMsg?.('Mengekstrak audio (FFmpeg, 8 kHz)…')
  try {
    const samples = await extractMonoPcm(file, {
      sampleRate: 8000,
      maxSeconds,
      startSec,
      signal,
    })
    if (samples.length > 0) return { samples, sampleRate: 8000 }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    onMsg?.('FFmpeg gagal, mencoba Web Audio…')
  }

  const buf = await file.arrayBuffer()
  assertNotAborted(signal)
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  const ctx = new Ctx()
  try {
    const audio = await ctx.decodeAudioData(buf.slice(0))
    const rate = audio.sampleRate
    const startS = Math.floor(startSec * rate)
    const len = Math.floor(maxSeconds * rate)
    const ch0 = audio.getChannelData(0)
    const endS = Math.min(ch0.length, startS + len)
    const slice = ch0.subarray(Math.max(0, startS), endS)
    if (audio.numberOfChannels > 1) {
      const mixed = new Float32Array(slice.length)
      for (let c = 0; c < audio.numberOfChannels; c++) {
        const data = audio.getChannelData(c)
        const part = data.subarray(Math.max(0, startS), endS)
        for (let i = 0; i < part.length; i++) mixed[i] += part[i] / audio.numberOfChannels
      }
      return { samples: mixed, sampleRate: rate }
    }
    return { samples: new Float32Array(slice), sampleRate: rate }
  } finally {
    await ctx.close().catch(() => undefined)
  }
}

/**
 * Long videos: several short windows spread across the timeline
 * so we never decode the full 20–40 minutes in one go.
 */
function planWindows(
  durationSec: number,
  maxAnalysisSec: number,
): Array<{ startSec: number; maxSeconds: number }> {
  // Short video: one pass
  if (durationSec <= maxAnalysisSec + 10) {
    return [{ startSec: 0, maxSeconds: Math.min(durationSec, maxAnalysisSec) }]
  }

  // Long video (30–60+ min): many short probes spread evenly across full length.
  // Total audio decoded ≈ maxAnalysisSec, never the full hour.
  const windowLen = durationSec >= 3600 ? 12 : durationSec >= 1800 ? 15 : 20
  const n = Math.min(
    24,
    Math.max(8, Math.round(maxAnalysisSec / windowLen)),
  )
  const each = maxAnalysisSec / n
  const usable = Math.max(0, durationSec - each)
  const windows: Array<{ startSec: number; maxSeconds: number }> = []
  for (let i = 0; i < n; i++) {
    const frac = n === 1 ? 0 : i / (n - 1)
    const start = Math.floor(frac * usable)
    windows.push({ startSec: start, maxSeconds: Math.ceil(each) })
  }
  return windows
}

/** RMS energy per hop window */
function computeEnergySeries(
  samples: Float32Array,
  sampleRate: number,
  hopSec: number,
): number[] {
  const hop = Math.max(1, Math.floor(sampleRate * hopSec))
  const series: number[] = []
  for (let i = 0; i < samples.length; i += hop) {
    const end = Math.min(samples.length, i + hop)
    let sum = 0
    for (let j = i; j < end; j++) {
      const v = samples[j]
      sum += v * v
    }
    const rms = Math.sqrt(sum / Math.max(1, end - i))
    series.push(rms)
  }
  return series
}

function smooth(series: number[], window = 3): number[] {
  if (series.length === 0) return series
  const out = new Array(series.length)
  const half = Math.floor(window / 2)
  for (let i = 0; i < series.length; i++) {
    let s = 0
    let n = 0
    for (let k = i - half; k <= i + half; k++) {
      if (k >= 0 && k < series.length) {
        s += series[k]
        n++
      }
    }
    out[i] = s / n
  }
  return out
}

function percentile(sortedCopy: number[], p: number): number {
  if (!sortedCopy.length) return 0
  const idx = Math.min(
    sortedCopy.length - 1,
    Math.max(0, Math.floor((p / 100) * (sortedCopy.length - 1))),
  )
  return sortedCopy[idx]
}

/**
 * Sparse scene change: sample frames every `stepSec`, compare grayscale mean abs diff.
 */
async function computeSceneSeries(
  file: File,
  durationSec: number,
  stepSec: number,
  onProgress?: (ratio: number) => void,
  signal?: AbortSignal,
): Promise<number[]> {
  assertNotAborted(signal)
  const url = URL.createObjectURL(file)
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'

  const canvas = document.createElement('canvas')
  const w = 64
  const h = 36
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) {
    URL.revokeObjectURL(url)
    return []
  }

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve()
      video.onerror = () => reject(new Error('Gagal memuat video untuk analisis visual'))
      video.src = url
    })

    const series: number[] = []
    let prev: Uint8ClampedArray | null = null
    const times: number[] = []
    for (let t = 0; t < durationSec; t += stepSec) times.push(t)
    if (times.length === 0) times.push(0)

    for (let i = 0; i < times.length; i++) {
      assertNotAborted(signal)
      const t = times[i]
      await seekVideo(video, t)
      ctx.drawImage(video, 0, 0, w, h)
      const frame = ctx.getImageData(0, 0, w, h).data
      const gray = new Uint8ClampedArray(w * h)
      for (let p = 0, g = 0; p < frame.length; p += 4, g++) {
        gray[g] = (frame[p] * 0.299 + frame[p + 1] * 0.587 + frame[p + 2] * 0.114) | 0
      }
      if (prev) {
        let diff = 0
        for (let g = 0; g < gray.length; g++) diff += Math.abs(gray[g] - prev[g])
        series.push(diff / gray.length / 255)
      } else {
        series.push(0)
      }
      prev = gray
      onProgress?.((i + 1) / times.length)
    }
    return series
  } finally {
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
  }
}

function seekVideo(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const onSeeked = () => {
      cleanup()
      resolve()
    }
    const onErr = () => {
      cleanup()
      reject(new Error('Seek gagal'))
    }
    const cleanup = () => {
      video.removeEventListener('seeked', onSeeked)
      video.removeEventListener('error', onErr)
    }
    video.addEventListener('seeked', onSeeked)
    video.addEventListener('error', onErr)
    try {
      video.currentTime = Math.min(time, Math.max(0, (video.duration || time) - 0.05))
    } catch (e) {
      cleanup()
      reject(e)
    }
  })
}

function reasonLabel(reasons: MomentReason[]): string {
  if (reasons.includes('energy_peak') && reasons.includes('scene_change'))
    return 'Energi tinggi + ganti adegan'
  if (reasons.includes('energy_peak')) return 'Puncak energi audio'
  if (reasons.includes('scene_change')) return 'Perubahan adegan'
  if (reasons.includes('speech_burst')) return 'Ledakan aktivitas suara'
  if (reasons.includes('silence_boundary')) return 'Batas hening (potongan alami)'
  return 'Segmen seimbang'
}

/**
 * Build clip windows around energy peaks, snapped toward quieter boundaries
 * to reduce mid-sentence cuts (heuristic).
 */
function buildCandidates(
  projectId: string,
  durationSec: number,
  energy: number[],
  scene: number[],
  hopSec: number,
  targetDuration: ClipDurationPreset,
  maxClips: number,
): ClipCandidate[] {
  if (durationSec < 3 || energy.length === 0) return []

  const smoothed = smooth(energy, 5)
  const sorted = [...smoothed].sort((a, b) => a - b)
  const p70 = percentile(sorted, 70)
  const p40 = percentile(sorted, 40)
  const p20 = percentile(sorted, 20)

  const sceneSmooth = scene.length ? smooth(scene, 3) : []
  const sceneSorted = [...sceneSmooth].sort((a, b) => a - b)
  const sceneP75 = sceneSorted.length ? percentile(sceneSorted, 75) : 0

  // Peak indices: local maxima above p70
  const peaks: number[] = []
  for (let i = 1; i < smoothed.length - 1; i++) {
    if (
      smoothed[i] >= smoothed[i - 1] &&
      smoothed[i] >= smoothed[i + 1] &&
      smoothed[i] >= p70
    ) {
      peaks.push(i)
    }
  }
  // Fallback: top energy bins
  if (peaks.length < 3) {
    const ranked = smoothed
      .map((v, i) => ({ v, i }))
      .sort((a, b) => b.v - a.v)
      .slice(0, 8)
    for (const r of ranked) {
      if (!peaks.includes(r.i)) peaks.push(r.i)
    }
  }

  const durations =
    targetDuration === 'auto'
      ? [30, 45, 60, 90].filter((d) => d <= durationSec + 1)
      : [Math.min(targetDuration, durationSec)]

  if (durations.length === 0) {
    durations.push(Math.max(5, Math.min(30, durationSec)))
  }

  const candidates: ClipCandidate[] = []
  const usedWindows: Array<{ s: number; e: number }> = []

  const overlaps = (s: number, e: number) =>
    usedWindows.some((w) => Math.min(e, w.e) - Math.max(s, w.s) > (e - s) * 0.45)

  for (const peakIdx of peaks) {
    const peakTime = peakIdx * hopSec
    for (const dur of durations) {
      if (dur > durationSec) continue

      // Center window on peak, then snap start toward nearby quiet
      let start = Math.max(0, peakTime - dur * 0.35)
      let end = Math.min(durationSec, start + dur)
      start = Math.max(0, end - dur)

      // Snap start to quieter region within ±3s (avoid cutting mid-burst)
      const searchHops = Math.max(1, Math.floor(3 / hopSec))
      const startIdx = Math.round(start / hopSec)
      let bestIdx = startIdx
      let bestEnergy = smoothed[startIdx] ?? 1
      for (
        let k = Math.max(0, startIdx - searchHops);
        k <= Math.min(smoothed.length - 1, startIdx + searchHops);
        k++
      ) {
        if ((smoothed[k] ?? 1) < bestEnergy) {
          bestEnergy = smoothed[k]
          bestIdx = k
        }
      }
      start = bestIdx * hopSec
      end = Math.min(durationSec, start + dur)
      if (end - start < dur * 0.85) {
        start = Math.max(0, end - dur)
      }

      if (overlaps(start, end)) continue

      const reasons: MomentReason[] = []
      const midIdx = Math.round(((start + end) / 2) / hopSec)
      const localEnergy = smoothed[Math.min(smoothed.length - 1, midIdx)] ?? 0
      if (localEnergy >= p70) reasons.push('energy_peak')
      if (localEnergy >= p40 && localEnergy < p70) reasons.push('speech_burst')

      // Scene change inside window?
      if (sceneSmooth.length) {
        const a = Math.floor(start / hopSec)
        const b = Math.min(sceneSmooth.length - 1, Math.ceil(end / hopSec))
        let maxScene = 0
        for (let i = a; i <= b; i++) maxScene = Math.max(maxScene, sceneSmooth[i] ?? 0)
        if (maxScene >= sceneP75 && sceneP75 > 0) reasons.push('scene_change')
      }

      // Started near silence?
      if ((smoothed[bestIdx] ?? 1) <= p20) reasons.push('silence_boundary')

      if (reasons.length === 0) reasons.push('balanced')

      // Score: energy + scene + duration fit + uniqueness
      const energyScore = Math.min(1, localEnergy / Math.max(p70, 1e-6))
      const sceneScore = reasons.includes('scene_change') ? 0.25 : 0
      const boundaryBonus = reasons.includes('silence_boundary') ? 0.1 : 0
      const score = energyScore * 0.65 + sceneScore + boundaryBonus

      const viralHint = Math.round(
        Math.min(95, Math.max(15, score * 70 + reasons.length * 6 + Math.random() * 5)),
      )

      candidates.push({
        id: `clip_${projectId}_${candidates.length}_${Math.round(start * 10)}`,
        projectId,
        startSec: round1(start),
        endSec: round1(end),
        durationSec: round1(end - start),
        score,
        reasons,
        label: reasonLabel(reasons),
        viralHint,
      })
      usedWindows.push({ s: start, e: end })
    }
  }

  // Sort by score, take top N with diversity
  candidates.sort((a, b) => b.score - a.score || b.viralHint - a.viralHint)
  const final: ClipCandidate[] = []
  for (const c of candidates) {
    if (final.length >= maxClips) break
    if (
      final.some(
        (f) =>
          Math.min(c.endSec, f.endSec) - Math.max(c.startSec, f.startSec) >
          c.durationSec * 0.5,
      )
    ) {
      continue
    }
    final.push(c)
  }

  return final
}

function round1(n: number): number {
  return Math.round(n * 10) / 10
}

export async function analyzeMoments(
  projectId: string,
  file: File,
  durationSec: number,
  options: AnalyzeOptions,
): Promise<AnalysisResult> {
  // Defaults tuned for 30–60 min long-form → many short clips
  const maxAnalysisSec =
    options.maxAnalysisSec ??
    (durationSec >= 3600 ? 180 : durationSec >= 1800 ? 150 : durationSec >= 600 ? 120 : 90)
  const hopSec =
    options.hopSec ?? (durationSec > 1800 ? 1.5 : durationSec > 600 ? 1.0 : 0.5)
  const maxClips =
    options.maxClips ??
    (durationSec >= 3600 ? 16 : durationSec >= 1800 ? 12 : durationSec >= 600 ? 10 : 6)
  const enableScene = options.enableScene === true && durationSec <= 400
  const onProgress = options.onProgress
  const signal = options.signal

  const windows = planWindows(durationSec, maxAnalysisSec)
  const sampleRate = 4000 // energy-only; half of 8 kHz → faster + less RAM

  onProgress?.({
    phase: 'audio',
    ratio: 0.04,
    message:
      durationSec >= 600
        ? `Video ~${Math.round(durationSec / 60)} mnt → ${windows.length} titik sampel (total audio ≤${maxAnalysisSec}s)`
        : 'Menyiapkan ekstraksi audio…',
  })

  const binCount = Math.max(1, Math.ceil(durationSec / hopSec))
  const energyAcc = new Float32Array(binCount)
  const energyN = new Uint16Array(binCount)

  // Batch extract: one FFmpeg mount for all windows
  onProgress?.({
    phase: 'audio',
    ratio: 0.08,
    message: 'FFmpeg: mengekstrak jendela audio…',
  })

  let pcmParts: Float32Array[] = []
  try {
    pcmParts = await extractMonoPcmSegments(
      file,
      sampleRate,
      windows,
      signal,
      (i, total) => {
        onProgress?.({
          phase: 'audio',
          ratio: 0.08 + (i / Math.max(1, total)) * 0.55,
          message: `Sampel audio ${i + 1}/${total} @ ${windows[i]?.startSec ?? 0}s…`,
        })
      },
    )
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    // Fallback: sequential decodeMonoSegment if available path fails
    onProgress?.({
      phase: 'audio',
      ratio: 0.1,
      message: 'Batch gagal, mode cadangan per jendela…',
    })
    for (let wi = 0; wi < windows.length; wi++) {
      assertNotAborted(signal)
      const w = windows[wi]
      try {
        const { samples } = await decodeMonoSegment(
          file,
          w.startSec,
          w.maxSeconds,
          signal,
        )
        pcmParts.push(samples)
      } catch {
        pcmParts.push(new Float32Array(0))
      }
      onProgress?.({
        phase: 'audio',
        ratio: 0.1 + (wi / windows.length) * 0.5,
        message: `Cadangan ${wi + 1}/${windows.length}…`,
      })
    }
  }

  for (let wi = 0; wi < windows.length; wi++) {
    const samples = pcmParts[wi]
    if (!samples?.length) continue
    const w = windows[wi]
    const local = computeEnergySeries(samples, sampleRate, hopSec)
    for (let i = 0; i < local.length; i++) {
      const tSec = w.startSec + i * hopSec
      const bin = Math.min(binCount - 1, Math.max(0, Math.floor(tSec / hopSec)))
      energyAcc[bin] += local[i]
      energyN[bin] += 1
    }
  }

  const energySeries: number[] = []
  for (let i = 0; i < binCount; i++) {
    energySeries.push(energyN[i] ? energyAcc[i] / energyN[i] : 0)
  }
  for (let i = 1; i < energySeries.length - 1; i++) {
    if (energySeries[i] === 0 && (energySeries[i - 1] > 0 || energySeries[i + 1] > 0)) {
      energySeries[i] = ((energySeries[i - 1] || 0) + (energySeries[i + 1] || 0)) / 2
    }
  }

  let sceneSeries: number[] = []
  if (enableScene) {
    onProgress?.({
      phase: 'video',
      ratio: 0.7,
      message: 'Scene scan (video pendek saja)…',
    })
    try {
      const sceneStep = Math.max(1, Math.min(durationSec, 120) / 60)
      const coarse = await computeSceneSeries(
        file,
        Math.min(durationSec, 120),
        sceneStep,
        (r) =>
          onProgress?.({
            phase: 'video',
            ratio: 0.7 + r * 0.15,
            message: 'Memindai adegan…',
          }),
        signal,
      )
      sceneSeries = Array.from({ length: energySeries.length }, (_, i) =>
        coarse.length
          ? coarse[Math.min(coarse.length - 1, Math.floor((i * hopSec) / sceneStep))]
          : 0,
      )
    } catch {
      sceneSeries = []
    }
  }

  onProgress?.({
    phase: 'scoring',
    ratio: 0.92,
    message: 'Menyusun kandidat klip tersebar…',
  })

  const candidates = buildCandidates(
    projectId,
    durationSec,
    energySeries,
    sceneSeries,
    hopSec,
    options.targetDuration,
    maxClips,
  )

  onProgress?.({
    phase: 'done',
    ratio: 1,
    message: candidates.length
      ? `Selesai — ${candidates.length} klip kandidat dari video ${Math.round(durationSec / 60)} mnt`
      : 'Selesai — tidak ada kandidat (coba mode Teliti)',
  })

  return {
    projectId,
    durationSec,
    energySeries,
    sceneSeries,
    sampleRateHz: 1 / hopSec,
    candidates,
    analyzedAt: new Date().toISOString(),
  }
}
