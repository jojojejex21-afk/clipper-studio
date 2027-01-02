import type { NavItem } from '@/types'

export const APP_NAME = 'CLIPPER STUDIO'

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
    label: 'Beranda',
    path: '/',
    icon: 'LayoutDashboard',
    description: 'Ringkasan & akses cepat',
    phase: 1,
    available: true,
  },
  {
    id: 'import',
    label: 'Video',
    path: '/import',
    icon: 'Upload',
    description: 'Upload video & link YouTube',
    phase: 2,
    available: true,
  },
  {
    id: 'brief',
    label: 'Brief (opsional)',
    path: '/brief',
    icon: 'ClipboardList',
    description: 'Aturan kampanye & cek klip',
    phase: 9,
    available: true,
  },
  {
    id: 'auto-clip',
    label: 'Potong',
    path: '/auto-clip',
    icon: 'Scissors',
    description: 'AI pencari momen viral',
    phase: 4,
    available: true,
  },
  {
    id: 'editor',
    label: 'Edit',
    path: '/editor',
    icon: 'Clapperboard',
    description: 'Timeline multi-track ala CapCut',
    phase: 6,
    available: true,
  },
  {
    id: 'export',
    label: 'Simpan',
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
