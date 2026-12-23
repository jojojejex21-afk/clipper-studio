export const BRIEF_STORAGE_KEY = 'clipper-studio-brief-v1'

export type SavedBrief = { text: string; checks: Record<string, boolean> }

export function loadBrief(): SavedBrief {
  try {
    const raw = localStorage.getItem(BRIEF_STORAGE_KEY)
    if (raw) return JSON.parse(raw) as SavedBrief
  } catch {
    /* ignore */
  }
  return { text: '', checks: {} }
}

export function saveBrief(b: SavedBrief): void {
  try {
    localStorage.setItem(BRIEF_STORAGE_KEY, JSON.stringify(b))
  } catch {
    /* storage full / blocked */
  }
}
