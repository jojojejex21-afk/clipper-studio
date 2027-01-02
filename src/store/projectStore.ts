/**
 * Project store. Metadata lives in localStorage; the source video and all
 * editing state (analysis, subtitles, overlays, timeline, prepared clips) are
 * saved to IndexedDB and restored on startup, so a refresh no longer loses
 * the work.
 */

import type {
  AnalysisResult,
  ClipPrep,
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
import {
  clearAllData,
  deleteProjectData,
  loadFile,
  loadState,
  requestPersistentStorage,
  saveFile,
  saveState,
} from '@/services/persist'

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
const prepMap = new Map<string, Record<string, ClipPrep>>()

/** Bumped on every change so React consumers re-render (see useProjects). */
let version = 0
export function getVersion(): number {
  return version
}

type Snapshot = {
  analysis?: AnalysisResult
  subtitle?: SubtitleTrack
  overlays?: OverlayItem[]
  fx?: VideoFx
  timeline?: TimelineState
  prep?: Record<string, ClipPrep>
}

const dirty = new Set<string>()
let persistTimer: ReturnType<typeof setTimeout> | null = null

function snapshotOf(id: string): Snapshot {
  return {
    analysis: analysisMap.get(id),
    subtitle: subtitleMap.get(id),
    overlays: overlayMap.get(id),
    fx: fxMap.get(id),
    timeline: timelineMap.get(id),
    prep: prepMap.get(id),
  }
}

function schedulePersist() {
  if (persistTimer) return
  persistTimer = setTimeout(() => {
    persistTimer = null
    persistMeta()
    for (const id of dirty) void saveState(id, snapshotOf(id))
    dirty.clear()
  }, 700)
}

function markDirty(projectId: string) {
  dirty.add(projectId)
  schedulePersist()
}

function emit(projectId?: string) {
  version++
  listeners.forEach((l) => l())
  if (projectId) dirty.add(projectId)
  schedulePersist()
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

/** Restore videos and editing state saved in a previous session. */
async function hydrate() {
  requestPersistentStorage()
  for (const p of [...projects]) {
    const st = await loadState<Snapshot>(p.id)
    if (st) {
      if (st.analysis) analysisMap.set(p.id, st.analysis)
      if (st.subtitle) subtitleMap.set(p.id, st.subtitle)
      if (st.overlays) overlayMap.set(p.id, st.overlays)
      if (st.fx) fxMap.set(p.id, st.fx)
      if (st.timeline) timelineMap.set(p.id, st.timeline)
      if (st.prep) prepMap.set(p.id, st.prep)
    }
    const file = await loadFile(p.id)
    if (file) {
      fileMap.set(p.id, file)
      const url = URL.createObjectURL(file)
      projects = projects.map((x) =>
        x.id === p.id ? { ...x, previewUrl: url, hasLocalFile: true } : x,
      )
    }
    const trim = await loadState<Blob>(`trim_${p.id}`)
    if (trim) {
      const processedUrl = URL.createObjectURL(trim)
      projects = projects.map((x) => (x.id === p.id ? { ...x, processedUrl } : x))
    }
  }
  emit()
}
void hydrate()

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
  void saveFile(id, file)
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
  void saveFile(id, file)
  // New source: old results no longer belong to it
  void saveState(`trim_${id}`, null)
  void saveState(`result_${id}`, null)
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
  void saveState(`trim_${id}`, blob)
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
  prepMap.delete(id)
  dirty.delete(id)
  void deleteProjectData(id)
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
  prepMap.clear()
  dirty.clear()
  void clearAllData()
  projects = []
  emit()
}

export function setAnalysis(result: AnalysisResult): void {
  analysisMap.set(result.projectId, result)
  emit(result.projectId)
}

export function getAnalysis(projectId: string): AnalysisResult | undefined {
  return analysisMap.get(projectId)
}

export function clearAnalysis(projectId: string): void {
  analysisMap.delete(projectId)
  emit(projectId)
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
  emit(track.projectId)
}

export function getSubtitleTrack(projectId: string): SubtitleTrack | undefined {
  return subtitleMap.get(projectId)
}

export function updateSubtitleStyle(projectId: string, style: Partial<SubtitleStyle>): void {
  const t = subtitleMap.get(projectId)
  if (!t) return
  subtitleMap.set(projectId, { ...t, style: { ...t.style, ...style } })
  emit(projectId)
}

export function getOverlays(projectId: string): OverlayItem[] {
  return overlayMap.get(projectId) ?? []
}

export function setOverlays(projectId: string, items: OverlayItem[]): void {
  overlayMap.set(projectId, items)
  emit(projectId)
}

export function addOverlay(projectId: string, item: OverlayItem): void {
  const list = overlayMap.get(projectId) ?? []
  overlayMap.set(projectId, [...list, item])
  emit(projectId)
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
  emit(projectId)
}

export function removeOverlay(projectId: string, overlayId: string): void {
  const list = overlayMap.get(projectId) ?? []
  overlayMap.set(
    projectId,
    list.filter((o) => o.id !== overlayId),
  )
  emit(projectId)
}

export function ensureDefaultStyle(): SubtitleStyle {
  return { ...DEFAULT_SUBTITLE_STYLE }
}


export function setProjectFx(projectId: string, fx: VideoFx): void {
  fxMap.set(projectId, { ...fx })
  emit(projectId)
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
  markDirty(projectId)
}

export function getTimelineState(projectId: string): TimelineState | undefined {
  return timelineMap.get(projectId)
}


/** Prepared subtitles + hook per Auto Clip candidate (stable reference). */
const EMPTY_PREPS: Record<string, ClipPrep> = {}
export function getClipPreps(projectId: string): Record<string, ClipPrep> {
  return prepMap.get(projectId) ?? EMPTY_PREPS
}

export function setClipPrep(projectId: string, prep: ClipPrep): void {
  prepMap.set(projectId, { ...(prepMap.get(projectId) ?? {}), [prep.clipId]: prep })
  emit(projectId)
}
