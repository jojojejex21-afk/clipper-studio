import type { OverlayItem, SubtitleStyle } from '@/types'
import { DEFAULT_SUBTITLE_STYLE } from '@/types'
import { loadBrand } from '@/services/brandStore'

/** CapCut-like font list (loaded via Google Fonts in index.html) */
export const FONT_OPTIONS = [
  { label: 'Montserrat', value: "'Montserrat', Inter, sans-serif" },
  { label: 'Poppins', value: "'Poppins', Inter, sans-serif" },
  { label: 'Anton', value: "'Anton', Impact, sans-serif" },
  { label: 'Bebas Neue', value: "'Bebas Neue', Impact, sans-serif" },
  { label: 'Oswald', value: "'Oswald', Impact, sans-serif" },
  { label: 'Inter', value: 'Inter, system-ui, sans-serif' },
  { label: 'Roboto', value: "'Roboto', Inter, sans-serif" },
  { label: 'Open Sans', value: "'Open Sans', Inter, sans-serif" },
  { label: 'Lato', value: "'Lato', Inter, sans-serif" },
  { label: 'Nunito', value: "'Nunito', Inter, sans-serif" },
  { label: 'Raleway', value: "'Raleway', Inter, sans-serif" },
  { label: 'Rubik', value: "'Rubik', Inter, sans-serif" },
  { label: 'Work Sans', value: "'Work Sans', Inter, sans-serif" },
  { label: 'Playfair Display', value: "'Playfair Display', Georgia, serif" },
  { label: 'Merriweather', value: "'Merriweather', Georgia, serif" },
  { label: 'Lobster', value: "'Lobster', cursive" },
  { label: 'Pacifico', value: "'Pacifico', cursive" },
  { label: 'Permanent Marker', value: "'Permanent Marker', cursive" },
  { label: 'Bangers', value: "'Bangers', Impact, cursive" },
  { label: 'Archivo Black', value: "'Archivo Black', Impact, sans-serif" },
  { label: 'Teko', value: "'Teko', Impact, sans-serif" },
  { label: 'Kanit', value: "'Kanit', Inter, sans-serif" },
  { label: 'Barlow Condensed', value: "'Barlow Condensed', Impact, sans-serif" },
  { label: 'Comic Neue', value: "'Comic Neue', comic sans ms, cursive" },
] as const

export type SubtitlePreset = {
  id: string
  label: string
  /** Short hint shown in UI */
  hint?: string
  style: SubtitleStyle
}

const base: SubtitleStyle = {
  fontFamily: "'Montserrat', Inter, sans-serif",
  fontSize: 28,
  fontWeight: 800,
  uppercase: true,
  color: '#FFFFFF',
  backgroundColor: 'transparent',
  outlineColor: '#000000',
  outlineWidth: 3,
  shadow: false,
  position: 'bottom',
  highlightColor: '#FFE600',
  animation: 'pop',
  wordsPerChunk: 3,
}

/** CapCut / TikTok style pack — pilih di Settings → dipakai Opus-style export */
export const SUBTITLE_PRESETS: SubtitlePreset[] = [
  {
    id: 'tiktok',
    label: 'TikTok Kuning',
    hint: 'Karaoke 3 kata, highlight kuning',
    style: { ...base },
  },
  {
    id: 'hormozi',
    label: 'MrBeast / Hormozi',
    hint: 'Huruf besar tebal, outline keras',
    style: {
      ...base,
      fontFamily: "'Anton', Impact, sans-serif",
      fontWeight: 400,
      fontSize: 36,
      outlineWidth: 5,
      highlightColor: '#22E36B',
      wordsPerChunk: 2,
    },
  },
  {
    id: 'box',
    label: 'Kotak Hitam',
    hint: 'Background hitam, kalimat utuh',
    style: {
      ...base,
      fontFamily: "'Poppins', Inter, sans-serif",
      fontWeight: 600,
      fontSize: 24,
      uppercase: false,
      backgroundColor: 'rgba(0,0,0,0.78)',
      outlineWidth: 0,
      highlightColor: '#FFD60A',
      wordsPerChunk: 0,
      animation: 'fade',
    },
  },
  {
    id: 'box-yellow',
    label: 'Kotak Kuning',
    hint: 'Background kuning, teks hitam',
    style: {
      ...base,
      fontFamily: "'Poppins', Inter, sans-serif",
      fontWeight: 700,
      fontSize: 26,
      uppercase: false,
      color: '#111111',
      backgroundColor: '#FFE600',
      outlineWidth: 0,
      highlightColor: '#111111',
      wordsPerChunk: 0,
      animation: 'pop',
    },
  },
  {
    id: 'neon',
    label: 'Neon Ungu',
    hint: 'Glow outline ungu + cyan',
    style: {
      ...base,
      fontFamily: "'Bebas Neue', Impact, sans-serif",
      fontWeight: 400,
      fontSize: 38,
      outlineColor: '#7C3AED',
      outlineWidth: 4,
      highlightColor: '#00E5FF',
      wordsPerChunk: 3,
    },
  },
  {
    id: 'minimal',
    label: 'Minimal Shadow',
    hint: 'Tanpa outline, bayangan halus',
    style: {
      ...base,
      fontFamily: 'Inter, system-ui, sans-serif',
      fontWeight: 600,
      fontSize: 24,
      uppercase: false,
      outlineWidth: 0,
      shadow: true,
      highlightColor: '#FFFFFF',
      animation: 'none',
      wordsPerChunk: 6,
    },
  },
  {
    id: 'gold',
    label: 'Emas Studio',
    hint: 'Highlight emas brand',
    style: {
      ...base,
      fontFamily: "'Poppins', Inter, sans-serif",
      fontWeight: 700,
      fontSize: 26,
      uppercase: false,
      highlightColor: '#D4AF37',
      wordsPerChunk: 4,
    },
  },
  {
    id: 'comic',
    label: 'Komik Pop',
    hint: 'Font Bangers, oranye',
    style: {
      ...base,
      fontFamily: "'Bangers', Impact, cursive",
      fontWeight: 400,
      fontSize: 34,
      uppercase: true,
      outlineWidth: 3,
      highlightColor: '#FF6B00',
      wordsPerChunk: 3,
    },
  },
  {
    id: 'elegant',
    label: 'Elegan Serif',
    hint: 'Playfair, lembut',
    style: {
      ...base,
      fontFamily: "'Playfair Display', Georgia, serif",
      fontWeight: 700,
      fontSize: 26,
      uppercase: false,
      outlineWidth: 1,
      highlightColor: '#F5E6C8',
      animation: 'fade',
      wordsPerChunk: 5,
    },
  },
  {
    id: 'marker',
    label: 'Spidol',
    hint: 'Tulisan tangan merah',
    style: {
      ...base,
      fontFamily: "'Permanent Marker', cursive",
      fontWeight: 400,
      fontSize: 30,
      uppercase: false,
      outlineWidth: 2,
      highlightColor: '#FF3B5C',
      wordsPerChunk: 4,
    },
  },
  {
    id: 'clean-id',
    label: 'Indonesia Bersih',
    hint: 'Kanit + kotak transparan',
    style: {
      ...base,
      fontFamily: "'Kanit', Inter, sans-serif",
      fontWeight: 700,
      fontSize: 26,
      uppercase: false,
      backgroundColor: 'rgba(0,0,0,0.55)',
      outlineWidth: 0,
      highlightColor: '#D4AF37',
      wordsPerChunk: 4,
    },
  },
  {
    id: 'white-stroke',
    label: 'Putih Stroke Tebal',
    hint: 'Klasik CapCut default',
    style: {
      ...base,
      fontFamily: "'Montserrat', Inter, sans-serif",
      fontWeight: 900,
      fontSize: 30,
      outlineWidth: 5,
      highlightColor: '#FFFFFF',
      wordsPerChunk: 3,
      animation: 'pop',
    },
  },
  {
    id: 'red-alert',
    label: 'Merah Viral',
    hint: 'Highlight merah, tegas',
    style: {
      ...base,
      fontFamily: "'Archivo Black', Impact, sans-serif",
      fontWeight: 400,
      fontSize: 30,
      outlineWidth: 4,
      highlightColor: '#FF2D55',
      wordsPerChunk: 3,
    },
  },
  {
    id: 'blue-viral',
    label: 'Biru Viral',
    hint: 'Highlight biru muda',
    style: {
      ...base,
      fontFamily: "'Oswald', Impact, sans-serif",
      fontWeight: 700,
      fontSize: 30,
      outlineWidth: 3,
      highlightColor: '#3B82F6',
      wordsPerChunk: 3,
    },
  },
  {
    id: 'pink-soft',
    label: 'Pink Soft',
    hint: 'Background pink, teks putih',
    style: {
      ...base,
      fontFamily: "'Nunito', Inter, sans-serif",
      fontWeight: 800,
      fontSize: 26,
      uppercase: false,
      backgroundColor: 'rgba(236,72,153,0.85)',
      outlineWidth: 0,
      highlightColor: '#FFFFFF',
      wordsPerChunk: 0,
      animation: 'fade',
    },
  },
  {
    id: 'center-drama',
    label: 'Tengah Drama',
    hint: 'Posisi tengah, 2 kata',
    style: {
      ...base,
      fontFamily: "'Anton', Impact, sans-serif",
      fontWeight: 400,
      fontSize: 40,
      position: 'center',
      outlineWidth: 5,
      highlightColor: '#FFE600',
      wordsPerChunk: 2,
      animation: 'pop',
    },
  },
  {
    id: 'top-caption',
    label: 'Caption Atas',
    hint: 'Di atas frame, bar kecil',
    style: {
      ...base,
      fontFamily: "'Barlow Condensed', Impact, sans-serif",
      fontWeight: 700,
      fontSize: 24,
      position: 'top',
      backgroundColor: 'rgba(0,0,0,0.65)',
      outlineWidth: 0,
      uppercase: true,
      wordsPerChunk: 0,
      animation: 'none',
      highlightColor: '#FFE600',
    },
  },
  {
    id: 'podcast',
    label: 'Podcast Soft',
    hint: 'Huruf kecil, mudah dibaca',
    style: {
      ...base,
      fontFamily: "'Inter', system-ui, sans-serif",
      fontWeight: 600,
      fontSize: 22,
      uppercase: false,
      backgroundColor: 'rgba(15,15,20,0.7)',
      outlineWidth: 0,
      shadow: false,
      highlightColor: '#A78BFA',
      wordsPerChunk: 0,
      animation: 'fade',
    },
  },
  {
    id: 'word-pop',
    label: '1 Kata Pop',
    hint: 'Satu kata besar berganti',
    style: {
      ...base,
      fontFamily: "'Bebas Neue', Impact, sans-serif",
      fontWeight: 400,
      fontSize: 48,
      position: 'center',
      outlineWidth: 6,
      highlightColor: '#FFE600',
      wordsPerChunk: 1,
      animation: 'pop',
    },
  },
  {
    id: 'teko-sport',
    label: 'Sport / Esport',
    hint: 'Font Teko condensed',
    style: {
      ...base,
      fontFamily: "'Teko', Impact, sans-serif",
      fontWeight: 600,
      fontSize: 34,
      outlineWidth: 3,
      highlightColor: '#22D3EE',
      wordsPerChunk: 3,
    },
  },
  {
    id: 'cinematic',
    label: 'Sinematik',
    hint: 'Kecil bawah, huruf normal',
    style: {
      ...base,
      fontFamily: "'Merriweather', Georgia, serif",
      fontWeight: 400,
      fontSize: 20,
      uppercase: false,
      outlineWidth: 1,
      outlineColor: '#000000',
      shadow: true,
      highlightColor: '#E5E5E5',
      wordsPerChunk: 0,
      animation: 'none',
      position: 'bottom',
    },
  },
]

export type HookPreset = {
  id: string
  label: string
  hint?: string
  style: Partial<OverlayItem>
}

export const HOOK_PRESETS: HookPreset[] = [
  {
    id: 'yellow',
    label: 'Kotak Kuning',
    hint: 'Teks hitam di box kuning',
    style: {
      fontFamily: "'Anton', Impact, sans-serif",
      fontWeight: 400,
      fontSize: 34,
      uppercase: true,
      color: '#111111',
      background: '#FFE600',
      outlineWidth: 0,
      y: 18,
      x: 50,
    },
  },
  {
    id: 'outline',
    label: 'Putih Outline',
    hint: 'Putih + stroke hitam',
    style: {
      fontFamily: "'Montserrat', Inter, sans-serif",
      fontWeight: 900,
      fontSize: 34,
      uppercase: true,
      color: '#FFFFFF',
      background: undefined,
      outlineColor: '#000000',
      outlineWidth: 4,
      y: 16,
      x: 50,
    },
  },
  {
    id: 'red',
    label: 'Merah Viral',
    hint: 'Box merah solid',
    style: {
      fontFamily: "'Anton', Impact, sans-serif",
      fontWeight: 400,
      fontSize: 32,
      uppercase: true,
      color: '#FFFFFF',
      background: '#E11D48',
      outlineWidth: 0,
      y: 20,
      x: 50,
    },
  },
  {
    id: 'gold',
    label: 'Emas',
    hint: 'Teks emas outline',
    style: {
      fontFamily: "'Poppins', Inter, sans-serif",
      fontWeight: 700,
      fontSize: 30,
      uppercase: false,
      color: '#D4AF37',
      background: undefined,
      outlineColor: '#000000',
      outlineWidth: 4,
      y: 18,
      x: 50,
    },
  },
  {
    id: 'neon-hook',
    label: 'Neon Hook',
    hint: 'Cyan + outline ungu',
    style: {
      fontFamily: "'Bebas Neue', Impact, sans-serif",
      fontWeight: 400,
      fontSize: 36,
      uppercase: true,
      color: '#00E5FF',
      outlineColor: '#7C3AED',
      outlineWidth: 3,
      y: 15,
      x: 50,
    },
  },
  {
    id: 'bottom-bar',
    label: 'Bar Bawah',
    hint: 'Strip di bawah frame',
    style: {
      fontFamily: "'Barlow Condensed', Impact, sans-serif",
      fontWeight: 700,
      fontSize: 28,
      uppercase: true,
      color: '#FFFFFF',
      background: 'rgba(0,0,0,0.75)',
      outlineWidth: 0,
      y: 88,
      x: 50,
    },
  },
  {
    id: 'marker-hook',
    label: 'Spidol',
    hint: 'Tulisan tangan merah',
    style: {
      fontFamily: "'Permanent Marker', cursive",
      fontWeight: 400,
      fontSize: 32,
      uppercase: false,
      color: '#FF3B5C',
      outlineColor: '#FFFFFF',
      outlineWidth: 2,
      y: 22,
      x: 50,
    },
  },
  {
    id: 'comic-hook',
    label: 'Komik',
    hint: 'Bangers kuning',
    style: {
      fontFamily: "'Bangers', Impact, cursive",
      fontWeight: 400,
      fontSize: 36,
      uppercase: true,
      color: '#FFE600',
      outlineColor: '#000000',
      outlineWidth: 3,
      y: 20,
      x: 50,
    },
  },
  {
    id: 'green-box',
    label: 'Hijau Hormozi',
    hint: 'Box hijau, teks hitam',
    style: {
      fontFamily: "'Anton', Impact, sans-serif",
      fontWeight: 400,
      fontSize: 34,
      uppercase: true,
      color: '#0A0A0A',
      background: '#22E36B',
      outlineWidth: 0,
      y: 18,
      x: 50,
    },
  },
  {
    id: 'white-bar-top',
    label: 'Bar Atas Putih',
    hint: 'Strip atas',
    style: {
      fontFamily: "'Montserrat', Inter, sans-serif",
      fontWeight: 800,
      fontSize: 26,
      uppercase: true,
      color: '#111111',
      background: '#FFFFFF',
      outlineWidth: 0,
      y: 10,
      x: 50,
    },
  },
  {
    id: 'purple-glow',
    label: 'Ungu Glow',
    hint: 'Ungu outline tebal',
    style: {
      fontFamily: "'Oswald', Impact, sans-serif",
      fontWeight: 700,
      fontSize: 34,
      uppercase: true,
      color: '#FFFFFF',
      outlineColor: '#A855F7',
      outlineWidth: 4,
      background: 'rgba(0,0,0,0.4)',
      y: 17,
      x: 50,
    },
  },
  {
    id: 'question',
    label: 'Hook Tanya',
    hint: 'Gaya pertanyaan besar',
    style: {
      fontFamily: "'Archivo Black', Impact, sans-serif",
      fontWeight: 400,
      fontSize: 32,
      uppercase: true,
      color: '#FFE600',
      outlineColor: '#000000',
      outlineWidth: 4,
      y: 16,
      x: 50,
    },
  },
]

export type WatermarkTiming = 'always' | 'start' | 'end'

export const WATERMARK_PRESETS = [
  { id: 'corner-br', label: 'Kanan bawah', x: 88, y: 92 },
  { id: 'corner-bl', label: 'Kiri bawah', x: 12, y: 92 },
  { id: 'corner-tr', label: 'Kanan atas', x: 88, y: 8 },
  { id: 'corner-tl', label: 'Kiri atas', x: 12, y: 8 },
  { id: 'center-bottom', label: 'Tengah bawah', x: 50, y: 90 },
] as const

/** Resolve subtitle style from Brand Kit preset id */
export function resolveSubtitleStyle(presetId?: string): SubtitleStyle {
  const id = presetId || loadBrand().subtitlePresetId || 'tiktok'
  const found = SUBTITLE_PRESETS.find((p) => p.id === id)
  return found ? { ...found.style } : { ...DEFAULT_SUBTITLE_STYLE }
}

/** Resolve hook visual style from Brand Kit */
export function resolveHookStyle(presetId?: string): Partial<OverlayItem> {
  const id = presetId || loadBrand().hookPresetId || 'yellow'
  const found = HOOK_PRESETS.find((p) => p.id === id)
  return found ? { ...found.style } : { ...HOOK_PRESETS[0].style }
}

export function getSubtitlePresetLabel(id: string): string {
  return SUBTITLE_PRESETS.find((p) => p.id === id)?.label ?? id
}

export function getHookPresetLabel(id: string): string {
  return HOOK_PRESETS.find((p) => p.id === id)?.label ?? id
}
