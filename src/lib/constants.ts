import type { FeatureCard, NavItem } from '@/types'

export const APP_NAME = 'CLIPPER STUDIO'
export const APP_VERSION = '0.10.0-full-pack'
export const APP_TAGLINE = 'AI Auto Clipper & Professional Video Editor'

export const MAX_UPLOAD_BYTES = 200 * 1024 * 1024
export const MAX_UPLOAD_LABEL = '200 MB'

export const ACCEPTED_VIDEO_TYPES = [
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-msvideo',
  'video/x-matroska',
  'video/3gpp',
  'video/3gpp2',
]

export const ACCEPTED_VIDEO_EXT = '.mp4,.webm,.mov,.avi,.mkv,.3gp'

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    path: '/',
    icon: 'LayoutDashboard',
    description: 'Ringkasan & akses cepat',
    phase: 1,
    available: true,
  },
  {
    id: 'import',
    label: 'Import',
    path: '/import',
    icon: 'Upload',
    description: 'Upload video & link YouTube',
    phase: 2,
    available: true,
  },
  {
    id: 'brief',
    label: 'Brief',
    path: '/brief',
    icon: 'ClipboardList',
    description: 'Aturan kampanye & cek klip',
    phase: 9,
    available: true,
  },
  {
    id: 'auto-clip',
    label: 'Auto Clip',
    path: '/auto-clip',
    icon: 'Scissors',
    description: 'AI pencari momen viral',
    phase: 4,
    available: true,
  },
  {
    id: 'editor',
    label: 'Editor',
    path: '/editor',
    icon: 'Clapperboard',
    description: 'Timeline multi-track ala CapCut',
    phase: 6,
    available: true,
  },
  {
    id: 'export',
    label: 'Export',
    path: '/export',
    icon: 'Download',
    description: 'Export 9:16 ke WebM',
    phase: 7,
    available: true,
  },
  {
    id: 'settings',
    label: 'Pengaturan',
    path: '/settings',
    icon: 'Settings',
    description: 'Preferensi aplikasi',
    phase: 1,
    available: true,
  },
]

export const FEATURE_CARDS: FeatureCard[] = [
  {
    id: 'upload',
    title: 'Upload Video',
    description: 'Unggah dari galeri perangkat. FFmpeg.wasm memproses di browser.',
    icon: 'Upload',
    phase: 2,
    available: true,
    path: '/import',
  },
  {
    id: 'youtube',
    title: 'Link YouTube',
    description:
      'Tambah satu/banyak link. Info via oEmbed resmi. Proses hanya dengan file yang Anda izinkan.',
    icon: 'Link2',
    phase: 3,
    available: true,
    path: '/import',
  },
  {
    id: 'ai-clip',
    title: 'AI Auto Clipper',
    description:
      'Deteksi momen dari energi audio & adegan. Durasi 30–90 dtk atau otomatis. Rekomendasi, bukan jaminan FYP.',
    icon: 'Sparkles',
    phase: 4,
    available: true,
    path: '/auto-clip',
  },
  {
    id: 'brief',
    title: 'Brief Kampanye',
    description: 'Tempel brief kampanye: aturan, checklist, teks komentar, dan cek klip.',
    icon: 'ClipboardList',
    phase: 9,
    available: true,
    path: '/brief',
  },
  {
    id: 'subtitle',
    title: 'Auto Subtitle',
    description: 'Whisper tiny di browser + highlight kata. Bahasa Indonesia didukung.',
    icon: 'Captions',
    phase: 5,
    available: true,
    path: '/editor',
  },
  {
    id: 'timeline',
    title: 'Editor Timeline',
    description: 'Multi-track video, audio, teks, overlay. Split, trim, undo, FX preview.',
    icon: 'Layers',
    phase: 6,
    available: true,
    path: '/editor',
  },
  {
    id: 'export',
    title: 'Export 9:16',
    description: '720p/1080p, burn subtitle & overlay, unduh ke perangkat.',
    icon: 'Share2',
    phase: 7,
    available: true,
    path: '/export',
  },
]

export const PHASE_LABELS: Record<number, string> = {
  1: 'Fase 1 — Dashboard & Navigasi',
  2: 'Fase 2 — Upload & FFmpeg',
  3: 'Fase 3 — Input Link YouTube',
  4: 'Fase 4 — AI Auto Clipper',
  5: 'Fase 5 — Subtitle & Overlay',
  6: 'Fase 6 — Editor Multi-layer',
  7: 'Fase 7 — Remotion & Export',
  8: 'Fase 8 — Pengujian',
}

export const CURRENT_PHASE = 8
