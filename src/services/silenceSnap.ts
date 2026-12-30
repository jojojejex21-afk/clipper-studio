/**
 * Snap a cut point toward a quieter neighbourhood (avoid mid-word cuts).
 * Uses a coarse RMS scan of a short window via Web Audio or provided energy.
 */

export function snapToQuiet(
  energy: number[],
  hopSec: number,
  timeSec: number,
  searchSec = 2.5,
): number {
  if (!energy.length || hopSec <= 0) return timeSec
  const idx = Math.round(timeSec / hopSec)
  const radius = Math.max(1, Math.floor(searchSec / hopSec))
  let best = idx
  let bestE = energy[idx] ?? 1
  for (let i = Math.max(0, idx - radius); i <= Math.min(energy.length - 1, idx + radius); i++) {
    const e = energy[i] ?? 1
    if (e < bestE) {
      bestE = e
      best = i
    }
  }
  return best * hopSec
}

/** Local RMS around a time using decoded mono samples (optional). */
export function findQuietNearSamples(
  samples: Float32Array,
  sampleRate: number,
  timeSec: number,
  searchSec = 2.5,
  winSec = 0.08,
): number {
  const center = Math.floor(timeSec * sampleRate)
  const radius = Math.floor(searchSec * sampleRate)
  const win = Math.max(32, Math.floor(winSec * sampleRate))
  let bestT = timeSec
  let bestE = Infinity
  for (let c = center - radius; c <= center + radius; c += Math.floor(win / 2)) {
    if (c < 0 || c + win >= samples.length) continue
    let sum = 0
    for (let i = c; i < c + win; i++) sum += samples[i] * samples[i]
    const rms = Math.sqrt(sum / win)
    if (rms < bestE) {
      bestE = rms
      bestT = c / sampleRate
    }
  }
  return bestT
}
