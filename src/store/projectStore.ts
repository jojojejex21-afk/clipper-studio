/**
 * In-memory project store + localStorage metadata.
 * Video blobs stay as Object URLs in memory (not persisted across refresh).
 */

import type {
  AnalysisResult,
  OverlayItem,
  ProjectSummary,
  SubtitleStyle,
  SubtitleTrack,
  TimelineState,
  VideoFx,
  VideoMetadata,
  YouTubeInfo,
} from '@/types'
import { DEFAULT_SUBTITLE_STYLE, DEFAULT_VIDEO_FX } from '@/types'

const STORAGE_KEY = 'clipper-studio-projects-meta-v2'

type Listener = () => void

let projects: ProjectSummary[] = []
const listeners = new Set<Listener>()
const fileMap = new Map<string, File>()
const analysisMap = new Map<string, AnalysisResult>()
const subtitleMap = new Map<string, SubtitleTrack>()
const overlayMap = new Map<string, OverlayItem[]>()
const fxMap = new Map<string, VideoFx>()
const timelineMap = new Map<string, TimelineState>()

function emit() {
  listeners.forEach((l) => l())
  persistMeta()
}

function persistMeta() {
  try {
    const meta = projects.map(({ previewUrl, processedUrl, ...rest }) => rest)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(meta))
  } catch {
    /* quota or private mode */
  }
}

function loadMeta() {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem('clipper-studio-projects-meta-v1')
    if (!raw) return
    const parsed = JSON.parse(raw) as ProjectSummary[]
    projects = parsed.map((p) => ({
      ...p,
      previewUrl: undefined,
      processedUrl: undefined,
      hasLocalFile: false,
      status: p.status === 'processing' ? 'draft' : p.status,
    }))
  } catch {
    projects = []
  }
}

loadMeta()

export function subscribe(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getProjects(): ProjectSummary[] {
  return projects
}

export function getProject(id: string): ProjectSummary | undefined {
  return projects.find((p) => p.id === id)
}

export function getFile(id: string): File | undefined {
  return fileMap.get(id)
}

function newId(): string {
  return `proj_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

export function createProjectFromFile(
  file: File,
  metadata: VideoMetadata,
): ProjectSummary {
  const id = newId()
  const previewUrl = URL.createObjectURL(file)
  fileMap.set(id, file)

  const project: ProjectSummary = {
    id,
    title: file.name.replace(/\.[^.]+$/, '') || 'Video tanpa judul',
    status: 'ready',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    sourceType: 'upload',
    metadata,
    previewUrl,
    hasLocalFile: true,
  }

  projects = [project, ...projects]
  emit()
  return project
}

export function createProjectFromYouTube(info: YouTubeInfo): ProjectSummary {
  const existing = projects.find(
    (p) => p.sourceType === 'youtube' && p.youtube?.videoId === info.videoId,
  )
  if (existing) {
    updateProject(existing.id, {
      title: info.title,
      youtube: info,
    })
    return getProject(existing.id)!
  }

  const project: ProjectSummary = {
    id: newId(),
    title: info.title,
    status: 'draft',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    sourceType: 'youtube',
    youtube: info,
    hasLocalFile: false,
  }

  projects = [project, ...projects]
  emit()
  return project
}

export function attachLocalFile(
  id: string,
  file: File,
  metadata: VideoMetadata,
): void {
  const prev = getProject(id)
  if (prev?.previewUrl) {
    try {
      URL.revokeObjectURL(prev.previewUrl)
    } catch {
      /* ignore */
    }
  }
  if (prev?.processedUrl) {
    try {
      URL.revokeObjectURL(prev.processedUrl)
    } catch {
      /* ignore */
    }
  }

  const previewUrl = URL.createObjectURL(file)
  fileMap.set(id, file)
  updateProject(id, {
    previewUrl,
    processedUrl: undefined,
    metadata,
    hasLocalFile: true,
    status: 'ready',
    errorMessage: undefined,
  })
}

export function updateProject(id: string, patch: Partial<ProjectSummary>): void {
  projects = projects.map((p) =>
    p.id === id
      ? { ...p, ...patch, updatedAt: new Date().toISOString() }
      : p,
  )
  emit()
}

export function setProcessedBlob(id: string, blob: Blob): string {
  const url = URL.createObjectURL(blob)
  const prev = getProject(id)
  if (prev?.processedUrl) {
    try {
      URL.revokeObjectURL(prev.processedUrl)
    } catch {
      /* ignore */
    }
  }
  updateProject(id, { processedUrl: url, status: 'ready' })
  return url
}

export function removeProject(id: string): void {
  const p = getProject(id)
  if (p?.previewUrl) {
    try {
      URL.revokeObjectURL(p.previewUrl)
    } catch {
      /* ignore */
    }
  }
  if (p?.processedUrl) {
    try {
      URL.revokeObjectURL(p.processedUrl)
    } catch {
      /* ignore */
    }
  }
  fileMap.delete(id)
  analysisMap.delete(id)
  subtitleMap.delete(id)
  overlayMap.delete(id)
  fxMap.delete(id)
  timelineMap.delete(id)
  projects = projects.filter((x) => x.id !== id)
  emit()
}

export function clearAllProjects(): void {
  projects.forEach((p) => {
    if (p.previewUrl) URL.revokeObjectURL(p.previewUrl)
    if (p.processedUrl) URL.revokeObjectURL(p.processedUrl)
  })
  fileMap.clear()
  analysisMap.clear()
  subtitleMap.clear()
  overlayMap.clear()
  fxMap.clear()
  timelineMap.clear()
  projects = []
  emit()
}

export function setAnalysis(result: AnalysisResult): void {
  analysisMap.set(result.projectId, result)
  emit()
}

export function getAnalysis(projectId: string): AnalysisResult | undefined {
  return analysisMap.get(projectId)
}

export function clearAnalysis(projectId: string): void {
  analysisMap.delete(projectId)
  emit()
}

let analysesCache: AnalysisResult[] = []

/**
 * Used as a useSyncExternalStore snapshot, so it MUST return the same array
 * reference until the contents change (a fresh array every call makes React
 * loop forever: error #185).
 */
export function getAllAnalyses(): AnalysisResult[] {
  const cur = [...analysisMap.values()]
  if (
    cur.length === analysesCache.length &&
    cur.every((v, i) => v === analysesCache[i])
  ) {
    return analysesCache
  }
  analysesCache = cur
  return cur
}


export function setSubtitleTrack(track: SubtitleTrack): void {
  subtitleMap.set(track.projectId, track)
  emit()
}

export function getSubtitleTrack(projectId: string): SubtitleTrack | undefined {
  return subtitleMap.get(projectId)
}

export function updateSubtitleStyle(projectId: string, style: Partial<SubtitleStyle>): void {
  const t = subtitleMap.get(projectId)
  if (!t) return
  subtitleMap.set(projectId, { ...t, style: { ...t.style, ...style } })
  emit()
}

export function getOverlays(projectId: string): OverlayItem[] {
  return overlayMap.get(projectId) ?? []
}

export function setOverlays(projectId: string, items: OverlayItem[]): void {
  overlayMap.set(projectId, items)
  emit()
}

export function addOverlay(projectId: string, item: OverlayItem): void {
  const list = overlayMap.get(projectId) ?? []
  overlayMap.set(projectId, [...list, item])
  emit()
}

export function updateOverlay(
  projectId: string,
  overlayId: string,
  patch: Partial<OverlayItem>,
): void {
  const list = overlayMap.get(projectId) ?? []
  overlayMap.set(
    projectId,
    list.map((o) => (o.id === overlayId ? { ...o, ...patch } : o)),
  )
  emit()
}

export function removeOverlay(projectId: string, overlayId: string): void {
  const list = overlayMap.get(projectId) ?? []
  overlayMap.set(
    projectId,
    list.filter((o) => o.id !== overlayId),
  )
  emit()
}

export function ensureDefaultStyle(): SubtitleStyle {
  return { ...DEFAULT_SUBTITLE_STYLE }
}


export function setProjectFx(projectId: string, fx: VideoFx): void {
  fxMap.set(projectId, { ...fx })
  emit()
}

export function getProjectFx(projectId: string): VideoFx {
  return { ...(fxMap.get(projectId) ?? DEFAULT_VIDEO_FX) }
}


/**
 * Timeline snapshot used by Export. Intentionally does NOT emit: the editor
 * writes here on every drag/trim and nothing needs to re-render for it.
 */
export function setTimelineState(projectId: string, state: TimelineState): void {
  timelineMap.set(projectId, state)
}

export function getTimelineState(projectId: string): TimelineState | undefined {
  return timelineMap.get(projectId)
}
