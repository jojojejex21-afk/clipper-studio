import type { SubtitleCue, SubtitleStyle } from '@/types'

export type LaidOutWord = { text: string; on: boolean }

export function findActiveCue(
  cues: SubtitleCue[],
  t: number,
): SubtitleCue | undefined {
  return cues.find((c) => t >= c.startSec && t < c.endSec)
}

/**
 * Words to show for a cue at time t. Used by BOTH the editor preview and the
 * exporter so the two always look the same.
 */
export function layoutWords(
  cue: SubtitleCue,
  t: number,
  style: SubtitleStyle,
): LaidOutWord[] {
  let words = cue.words?.length ? cue.words : null
  if (!words) {
    const parts = cue.text.split(/\s+/).filter(Boolean)
    const dur = Math.max(0.1, cue.endSec - cue.startSec)
    words = parts.map((word, i) => ({
      word,
      startSec: cue.startSec + (dur * i) / parts.length,
      endSec: cue.startSec + (dur * (i + 1)) / parts.length,
    }))
  }
  if (words.length === 0) return []

  let active = words.findIndex((w) => t >= w.startSec && t < w.endSec)
  if (active < 0) {
    active = 0
    for (let i = 0; i < words.length; i++) {
      if (words[i].startSec <= t) active = i
    }
  }

  const n = style.wordsPerChunk && style.wordsPerChunk > 0 ? style.wordsPerChunk : words.length
  const from = Math.floor(active / n) * n
  return words.slice(from, from + n).map((w, i) => {
    const text = style.uppercase ? w.word.toUpperCase() : w.word
    return { text, on: from + i === active }
  })
}
