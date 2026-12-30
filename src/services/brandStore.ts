/** Channel brand kit — localStorage only (Rp0). */

export type BrandKit = {
  channelName: string
  logoDataUrl: string | null
  watermarkTiming: 'always' | 'start' | 'end'
  watermarkX: number
  watermarkY: number
  subtitlePresetId: string
  hookPresetId: string
  hookX: number
  hookY: number
  defaultMusicVolume: number
  musicPreset: 'podcast' | 'gameplay' | 'balanced'
}

const KEY = 'clipper-studio-brand-kit-v1'

export const DEFAULT_BRAND: BrandKit = {
  channelName: '',
  logoDataUrl: null,
  watermarkTiming: 'always',
  watermarkX: 88,
  watermarkY: 92,
  subtitlePresetId: 'tiktok',
  hookPresetId: 'yellow',
  hookX: 50,
  hookY: 18,
  defaultMusicVolume: 0.45,
  musicPreset: 'balanced',
}

export function loadBrand(): BrandKit {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { ...DEFAULT_BRAND }
    return { ...DEFAULT_BRAND, ...JSON.parse(raw) }
  } catch {
    return { ...DEFAULT_BRAND }
  }
}

export function saveBrand(patch: Partial<BrandKit>): BrandKit {
  const next = { ...loadBrand(), ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* quota */
  }
  return next
}

export function musicVolumeForPreset(
  preset: BrandKit['musicPreset'],
  base?: number,
): number {
  const b = base ?? 0.5
  if (preset === 'podcast') return Math.min(0.35, b)
  if (preset === 'gameplay') return Math.min(0.65, b * 1.2)
  return b
}
