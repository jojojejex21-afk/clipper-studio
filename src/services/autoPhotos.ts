/** Pick moments from the subtitles and fetch a matching stock photo (Pexels). */
import type { SubtitleCue } from '@/types'
import type { KineticPhoto } from '@/services/kineticStyle'

const STOP = new Set(
  'yang dan di ke dari itu ini gue gua lu lo aku kamu kita mereka dia saya untuk dengan pada adalah ada akan atau juga jadi kalau kalo biar sama aja saja udah sudah belum nggak gak ga tidak bukan bisa mau lagi banget kayak seperti karena tapi terus nah sih dong deh kan ya apa gimana sesuatu sebelum sesudah the and for you this that with'.split(' '),
)

export function keywordsOf(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w))
    .sort((a, b) => b.length - a.length)
    .slice(0, 2)
    .join(' ')
}

/** At most one photo every `gapSec`, skipping the opening hook and the end CTA. */
export function pickMoments(cues: SubtitleCue[], totalSec: number, gapSec = 7) {
  const out: Array<{ startSec: number; durSec: number; query: string }> = []
  let next = 3
  for (const c of cues) {
    if (c.startSec < next || c.startSec > totalSec - 5) continue
    const query = keywordsOf(c.text)
    if (!query) continue
    out.push({ startSec: c.startSec, durSec: 2.5, query })
    next = c.startSec + gapSec
  }
  return out
}

export async function fetchPexelsPhoto(query: string, apiKey: string): Promise<Blob | null> {
  const res = await fetch(
    `https://api.pexels.com/v1/search?per_page=1&locale=id-ID&query=${encodeURIComponent(query)}`,
    { headers: { Authorization: apiKey }, signal: AbortSignal.timeout(15000) },
  )
  if (!res.ok) throw new Error(`Pexels menolak permintaan (${res.status}). Cek API key.`)
  const url: string | undefined = (await res.json()).photos?.[0]?.src?.large
  if (!url) return null
  const img = await fetch(url, { signal: AbortSignal.timeout(20000) })
  return img.ok ? img.blob() : null
}

export const newPhoto = (blob: Blob, startSec: number, label: string): KineticPhoto => ({
  id: `ph_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
  startSec,
  durSec: 2.5,
  blob,
  label,
})
