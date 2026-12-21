/**
 * Legitimate YouTube integration only:
 * - Parse video ID from public URL formats
 * - Fetch title/thumbnail via official oEmbed endpoint (no API key)
 * - Embed preview via official YouTube iframe
 *
 * Does NOT download, scrape, or bypass YouTube. For clipping/processing,
 * the user must supply a file they are allowed to use (e.g. YouTube Studio
 * download if they own the video, Creative Commons, etc.).
 */

import type { YouTubeInfo } from '@/types'

const YT_ID_RE =
  /(?:youtube\.com\/(?:watch\?(?:[^&]*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/

export function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim()
  if (!trimmed) return null

  // Bare 11-char id
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed

  try {
    const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`)
    if (url.hostname.includes('youtu.be')) {
      const id = url.pathname.replace(/^\//, '').slice(0, 11)
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null
    }
    const v = url.searchParams.get('v')
    if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v
  } catch {
    /* fall through to regex */
  }

  const m = trimmed.match(YT_ID_RE)
  return m ? m[1] : null
}

export function isYouTubeUrl(input: string): boolean {
  return extractYouTubeId(input) !== null
}

export function canonicalWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`
}

export function embedUrl(videoId: string): string {
  return `https://www.youtube.com/embed/${videoId}`
}

/**
 * Split textarea / paste into individual link candidates
 */
export function splitLinkInput(text: string): string[] {
  return text
    .split(/[\n,;\s]+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export type OEmbedResult =
  | { ok: true; info: YouTubeInfo }
  | { ok: false; error: string; videoId?: string }

/**
 * Official oEmbed — public, no API key.
 * https://oembed.com / YouTube provider
 */
export async function fetchYouTubeOEmbed(input: string): Promise<OEmbedResult> {
  const videoId = extractYouTubeId(input)
  if (!videoId) {
    return { ok: false, error: 'URL atau ID YouTube tidak valid.' }
  }

  const watch = canonicalWatchUrl(videoId)
  const oembed = `https://www.youtube.com/oembed?url=${encodeURIComponent(watch)}&format=json`

  try {
    const res = await fetch(oembed)
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        return {
          ok: false,
          error: 'Video privat atau tidak mengizinkan embed/oEmbed.',
          videoId,
        }
      }
      if (res.status === 404) {
        return { ok: false, error: 'Video tidak ditemukan.', videoId }
      }
      return {
        ok: false,
        error: `Gagal mengambil info (HTTP ${res.status}).`,
        videoId,
      }
    }

    const data = (await res.json()) as {
      title?: string
      author_name?: string
      author_url?: string
      thumbnail_url?: string
      html?: string
      provider_name?: string
    }

    const info: YouTubeInfo = {
      videoId,
      url: watch,
      title: data.title?.trim() || `YouTube ${videoId}`,
      authorName: data.author_name,
      authorUrl: data.author_url,
      thumbnailUrl: data.thumbnail_url,
      html: data.html,
      providerName: data.provider_name,
    }

    return { ok: true, info }
  } catch {
    return {
      ok: false,
      error:
        'Tidak bisa menghubungi YouTube oEmbed. Periksa koneksi internet, atau video memblokir oEmbed.',
      videoId,
    }
  }
}

export async function fetchManyYouTube(
  inputs: string[],
): Promise<{ results: OEmbedResult[]; uniqueIds: string[] }> {
  const seen = new Set<string>()
  const ordered: string[] = []

  for (const raw of inputs) {
    const id = extractYouTubeId(raw)
    if (!id || seen.has(id)) continue
    seen.add(id)
    ordered.push(raw)
  }

  const results: OEmbedResult[] = []
  for (const raw of ordered) {
    // Sequential to be gentle on the public endpoint
    results.push(await fetchYouTubeOEmbed(raw))
  }

  return { results, uniqueIds: [...seen] }
}
