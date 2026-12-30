const KEY = 'clipper-studio-hook-library-v1'

export const DEFAULT_HOOKS = [
  'Tonton sampai akhir 👇',
  'Ini yang orang jarang tahu…',
  'Stop scroll dulu.',
  '3 detik yang mengubah segalanya',
  'Jangan lewatkan bagian ini',
  'Fakta aneh tapi nyata',
  'Coba tebak endingnya',
  'Kenapa semua orang bahas ini?',
  'Dari live tadi malam 🔥',
  'Bagian yang paling seru',
]

export function loadHooks(): string[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return [...DEFAULT_HOOKS]
    const parsed = JSON.parse(raw) as string[]
    return parsed.length ? parsed : [...DEFAULT_HOOKS]
  } catch {
    return [...DEFAULT_HOOKS]
  }
}

export function saveHooks(hooks: string[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(hooks.slice(0, 40)))
  } catch {
    /* ignore */
  }
}

export function addHook(text: string): string[] {
  const t = text.trim()
  if (!t) return loadHooks()
  const next = [t, ...loadHooks().filter((h) => h !== t)].slice(0, 40)
  saveHooks(next)
  return next
}
