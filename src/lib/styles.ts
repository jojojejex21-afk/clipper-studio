import type { OverlayItem, SubtitleStyle } from '@/types'

export const FONT_OPTIONS = [
  { label: 'Montserrat', value: "'Montserrat', Inter, sans-serif" },
  { label: 'Poppins', value: "'Poppins', Inter, sans-serif" },
  { label: 'Anton', value: "'Anton', Impact, sans-serif" },
  { label: 'Bebas Neue', value: "'Bebas Neue', Impact, sans-serif" },
  { label: 'Oswald', value: "'Oswald', Impact, sans-serif" },
  { label: 'Inter', value: 'Inter, system-ui, sans-serif' },
] as const

export type SubtitlePreset = { id: string; label: string; style: SubtitleStyle }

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

export const SUBTITLE_PRESETS: SubtitlePreset[] = [
  { id: 'tiktok', label: 'TikTok Kuning', style: { ...base } },
  {
    id: 'hormozi',
    label: 'Bold Hijau',
    style: {
      ...base,
      fontFamily: "'Anton', Impact, sans-serif",
      fontWeight: 400,
      fontSize: 34,
      outlineWidth: 4,
      highlightColor: '#22E36B',
    },
  },
  {
    id: 'box',
    label: 'Kotak Hitam',
    style: {
      ...base,
      fontFamily: "'Poppins', Inter, sans-serif",
      fontWeight: 600,
      fontSize: 24,
      uppercase: false,
      backgroundColor: 'rgba(0,0,0,0.72)',
      outlineWidth: 0,
      highlightColor: '#FFD60A',
      wordsPerChunk: 5,
    },
  },
  {
    id: 'neon',
    label: 'Neon',
    style: {
      ...base,
      fontFamily: "'Bebas Neue', Impact, sans-serif",
      fontWeight: 400,
      fontSize: 38,
      outlineColor: '#7C3AED',
      outlineWidth: 4,
      highlightColor: '#00E5FF',
    },
  },
  {
    id: 'minimal',
    label: 'Minimal',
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
    label: 'Emas',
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
]

export type HookPreset = { id: string; label: string; style: Partial<OverlayItem> }

export const HOOK_PRESETS: HookPreset[] = [
  {
    id: 'yellow',
    label: 'Kotak Kuning',
    style: {
      fontFamily: "'Anton', Impact, sans-serif",
      fontWeight: 400,
      fontSize: 34,
      uppercase: true,
      color: '#111111',
      background: '#FFE600',
      outlineWidth: 0,
    },
  },
  {
    id: 'outline',
    label: 'Putih Outline',
    style: {
      fontFamily: "'Montserrat', Inter, sans-serif",
      fontWeight: 900,
      fontSize: 34,
      uppercase: true,
      color: '#FFFFFF',
      background: undefined,
      outlineColor: '#000000',
      outlineWidth: 4,
    },
  },
  {
    id: 'red',
    label: 'Merah',
    style: {
      fontFamily: "'Anton', Impact, sans-serif",
      fontWeight: 400,
      fontSize: 32,
      uppercase: true,
      color: '#FFFFFF',
      background: '#E11D48',
      outlineWidth: 0,
    },
  },
  {
    id: 'gold',
    label: 'Emas',
    style: {
      fontFamily: "'Poppins', Inter, sans-serif",
      fontWeight: 700,
      fontSize: 30,
      uppercase: false,
      color: '#D4AF37',
      background: undefined,
      outlineColor: '#000000',
      outlineWidth: 4,
    },
  },
]
