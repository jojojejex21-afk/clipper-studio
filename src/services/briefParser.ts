/**
 * Brief kampanye (mis. dari Clippo) → aturan terstruktur.
 * Berbasis pola teks (tanpa AI cloud): hasilnya perlu dicek manusia,
 * terutama untuk brief yang formatnya tidak biasa.
 */

import type { OverlayItem, TimelineState } from '@/types'

export type BriefSegment = {
  fromSec: number
  toSec: number
  text: string
  /** "jangan di-cut" / "tidak boleh dipotong" */
  mustKeep: boolean
}

export type BriefRule = {
  id: string
  text: string
  kind: 'wajib' | 'larangan' | 'info'
}

export type ParsedBrief = {
  category?: string
  platforms: string[]
  language?: string
  startDate?: string
  cpm?: string
  payment?: string
  segments: BriefSegment[]
  rules: BriefRule[]
  /** Teks yang harus ditempel di kolom komentar */
  commentText?: string
  links: string[]
  codes: string[]
  hashtags: string[]
  mentions: string[]
  qrAtEnd: boolean
  /** Durasi minimal yang tersirat dari pembagian detik (mis. 60) */
  minDurationSec: number | null
}

// Bullet / emoji di awal baris (📌, •, -, *, dst.)
const LEAD = /^[\s\p{Extended_Pictographic}\uFE0F\u200D•·▪●○\-–—*>]+/u
const SEGMENT = /detik\s*(\d{1,4})\s*[-–—]\s*(\d{1,4})/i
const KEEP = /(jangan|tidak\s+boleh|dilarang)\s+(di[\s-]*)?(cut|potong|dipotong|edit)/i
const NEGATIVE = /\b(jangan|tidak\s+boleh|dilarang|no\s+)/i
const MUST = /\b(wajib|harus|must|gunakan|sematkan|pakai)\b/i

function clean(line: string): string {
  return line.replace(LEAD, '').replace(/\s+/g, ' ').trim()
}

function splitList(v: string): string[] {
  return v
    .split(/[,/&;]|\sdan\s/i)
    .map((x) => x.trim())
    .filter(Boolean)
}

export function parseBrief(raw: string): ParsedBrief {
  const text = raw.replace(/\r/g, '')
  const lines = text.split('\n')

  const brief: ParsedBrief = {
    platforms: [],
    segments: [],
    rules: [],
    links: [],
    codes: [],
    hashtags: [],
    mentions: [],
    qrAtEnd: /\bQR\b/i.test(text),
    minDurationSec: null,
  }

  // ---- key: value ----
  for (const l of lines) {
    const line = clean(l)
    let m: RegExpMatchArray | null
    if ((m = line.match(/^(?:category|kategori)\s*:\s*(.+)$/i))) brief.category = m[1].trim()
    else if ((m = line.match(/^platforms?\s*:\s*(.+)$/i))) brief.platforms = splitList(m[1])
    else if ((m = line.match(/^(?:languages?|bahasa)\s*:\s*(.+)$/i))) brief.language = m[1].trim()
    else if ((m = line.match(/^(?:campaign\s+)?mulai\s*:?\s*(.+)$/i))) brief.startDate = m[1].trim()
    else if ((m = line.match(/^cpm\s*:?\s*(.+)$/i))) brief.cpm = m[1].trim()
    else if ((m = line.match(/^(?:payment(?:\s+method)?|pembayaran)\s*:\s*(.+)$/i))) brief.payment = m[1].trim()
  }

  // ---- segments + rules (with continuation of wrapped lines) ----
  let n = 0
  let last: BriefRule | BriefSegment | null = null
  for (const l of lines) {
    const line = clean(l)
    if (!line) {
      last = null
      continue
    }
    if (/^(category|kategori|platforms?|languages?|bahasa|campaign|mulai|cpm|payment|pembayaran)\b/i.test(line)) {
      last = null
      continue
    }

    const startsBullet = LEAD.test(l) && l.replace(LEAD, '') !== l
    const seg = line.match(SEGMENT)
    if (seg) {
      const s: BriefSegment = {
        fromSec: Number(seg[1]),
        toSec: Number(seg[2]),
        text: clean(line.replace(SEGMENT, '')),
        mustKeep: KEEP.test(line),
      }
      brief.segments.push(s)
      last = s
      continue
    }

    // continuation of a wrapped line
    if (last && !startsBullet && /^[a-z(]/.test(line)) {
      if ('fromSec' in last) {
        last.text = `${last.text} ${line}`.trim()
        last.mustKeep = last.mustKeep || KEEP.test(line)
      } else {
        last.text = `${last.text} ${line}`.trim()
        if (NEGATIVE.test(last.text)) last.kind = 'larangan'
      }
      continue
    }

    if (startsBullet || /^wajib\b/i.test(line)) {
      if (/^wajib\s*$/i.test(line)) {
        last = null
        continue
      }
      const rule: BriefRule = {
        id: `r${n++}`,
        text: line,
        kind: NEGATIVE.test(line) ? 'larangan' : MUST.test(line) ? 'wajib' : 'info',
      }
      brief.rules.push(rule)
      last = rule
    } else {
      last = null
    }
  }

  // ---- comment text to paste ----
  // Baris pembuka berakhiran ':' dan menyebut komentar, mis. "Sematkan link ... di column comment:"
  const ci = lines.findIndex((l) => /(komentar|comment|komen)\b[^:]*:\s*$/i.test(l))
  if (ci >= 0) {
    const out: string[] = []
    for (let i = ci + 1; i < lines.length; i++) {
      const raw = lines[i]
      if (!raw.trim()) break
      if (LEAD.test(raw) && raw.replace(LEAD, '') !== raw) break
      out.push(raw.trim())
    }
    if (out.length) brief.commentText = out.join('\n')
  }

  // ---- links, codes, hashtags, mentions ----
  const links = text.match(/\b(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s)]*)?/gi) ?? []
  brief.links = [...new Set(links.map((x) => x.replace(/[.,;:!?]+$/, '')).filter((x) => /[a-z]/i.test(x) && /\/|\.(com|id|ly|co|me|app|link|io)\b/i.test(x)))]
  brief.codes = [...new Set([...text.matchAll(/kode\s+([A-Z0-9]{3,})/gi)].map((m) => m[1].toUpperCase()))]
  brief.hashtags = [...new Set(text.match(/#[\p{L}\p{N}_]+/gu) ?? [])]
  brief.mentions = [...new Set(text.match(/@[\w.]+/g) ?? [])]

  if (brief.segments.length) {
    brief.minDurationSec = Math.max(...brief.segments.map((s) => s.toSec))
  }
  return brief
}

// ---------------------------------------------------------------------------
// Cek klip terhadap brief
// ---------------------------------------------------------------------------

export type CheckItem = {
  id: string
  label: string
  status: 'ok' | 'warn' | 'fail'
  detail: string
}

export function checkAgainstBrief(
  brief: ParsedBrief,
  input: {
    timeline: TimelineState | null
    hasSubtitles: boolean
    overlays: OverlayItem[]
  },
): CheckItem[] {
  const out: CheckItem[] = []
  const { timeline, hasSubtitles, overlays } = input
  if (!timeline) return out

  const clips = timeline.clips
    .filter((c) => c.sourceType === 'video')
    .sort((a, b) => a.startSec - b.startSec)
  if (clips.length === 0) return out
  // Brief times are relative to the start of the clip, not of the source file
  const t0 = clips[0].startSec
  const total = clips.reduce((m, c) => Math.max(m, c.startSec + c.durationSec), 0) - t0

  if (brief.minDurationSec) {
    out.push(
      total >= brief.minDurationSec - 0.5
        ? { id: 'dur', label: 'Durasi', status: 'ok', detail: `${total.toFixed(0)} dtk (butuh ≥ ${brief.minDurationSec} dtk)` }
        : { id: 'dur', label: 'Durasi', status: 'fail', detail: `Klip ${total.toFixed(0)} dtk, brief butuh sampai detik ${brief.minDurationSec}` },
    )
  }

  for (const s of brief.segments.filter((x) => x.mustKeep)) {
    // Bagian ini harus utuh: tidak ada celah di timeline dan tidak ada footage yang dilewati
    const from = t0 + s.fromSec
    const to = t0 + s.toSec
    const inRange = clips.filter((c) => c.startSec + c.durationSec > from && c.startSec < to)
    let ok = inRange.length > 0 && inRange[0].startSec <= from + 0.3
    for (let i = 1; ok && i < inRange.length; i++) {
      const prev = inRange[i - 1]
      const cur = inRange[i]
      const gap = cur.startSec - (prev.startSec + prev.durationSec)
      const skipped = cur.sourceOffsetSec - (prev.sourceOffsetSec + prev.durationSec)
      if (Math.abs(gap) > 0.3 || Math.abs(skipped) > 0.3) ok = false
    }
    const last = inRange[inRange.length - 1]
    if (ok && last && last.startSec + last.durationSec < to - 0.3) ok = false
    out.push({
      id: `keep-${s.fromSec}`,
      label: `Detik ${s.fromSec}–${s.toSec} tidak di-cut`,
      status: ok ? 'ok' : 'fail',
      detail: ok ? 'Footage utuh' : 'Ada bagian yang dipotong atau dihapus di rentang ini',
    })
  }

  const hook = overlays.find((o) => o.kind === 'hook' && o.visible && o.startSec - t0 <= 3)
  out.push(
    hook
      ? { id: 'hook', label: 'Hook di awal', status: 'ok', detail: hook.text }
      : { id: 'hook', label: 'Hook di awal', status: 'warn', detail: 'Belum ada hook di 3 detik pertama' },
  )

  out.push(
    hasSubtitles
      ? { id: 'sub', label: 'Subtitle', status: 'ok', detail: 'Sudah dibuat' }
      : { id: 'sub', label: 'Subtitle', status: 'warn', detail: 'Belum dibuat di Editor' },
  )

  if (brief.qrAtEnd) {
    const cta = overlays.find((o) => o.visible && o.startSec - t0 >= total - 8)
    out.push(
      cta
        ? { id: 'qr', label: 'QR / ajakan di akhir', status: 'ok', detail: cta.text }
        : {
            id: 'qr',
            label: 'QR / ajakan di akhir',
            status: 'warn',
            detail: 'Brief meminta QR di akhir. Gambar QR belum didukung editor: tempel manual atau tambahkan teks ajakan.',
          },
    )
  }
  return out
}
