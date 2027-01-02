import { useSyncExternalStore } from 'react'
import {
  getProjects,
  subscribe,
  createProjectFromFile,
  createProjectFromYouTube,
  attachLocalFile,
  removeProject,
  updateProject,
  getFile,
  setProcessedBlob,
  getProject,
  setAnalysis,
  getAnalysis,
  clearAnalysis,
  getAllAnalyses,
  setSubtitleTrack,
  getSubtitleTrack,
  updateSubtitleStyle,
  getOverlays,
  setOverlays,
  addOverlay,
  updateOverlay,
  removeOverlay,
  ensureDefaultStyle,
  setProjectFx,
  getProjectFx,
  setTimelineState,
  getTimelineState,
  getClipPreps,
  setClipPrep,
  getVersion,
} from '@/store/projectStore'
import type {
  AnalysisResult,
  OverlayItem,
  ProjectSummary,
  SubtitleCue,
  SubtitleStyle,
  SubtitleTrack,
  VideoMetadata,
  YouTubeInfo,
} from '@/types'
import { DEFAULT_SUBTITLE_STYLE } from '@/types'

export function useProjects() {
  const projects = useSyncExternalStore(subscribe, getProjects, getProjects)
  useSyncExternalStore(subscribe, getAllAnalyses, getAllAnalyses)
  // Re-render on ANY store change (overlays, subtitles, fx, prepared clips…)
  useSyncExternalStore(subscribe, getVersion, getVersion)

  return {
    projects,
    count: projects.length,
    youtubeCount: projects.filter((p) => p.sourceType === 'youtube').length,
    uploadCount: projects.filter((p) => p.sourceType === 'upload').length,
    readyProjects: projects.filter((p) => p.hasLocalFile && p.metadata),
    createFromFile: (file: File, metadata: VideoMetadata) =>
      createProjectFromFile(file, metadata),
    createFromYouTube: (info: YouTubeInfo) => createProjectFromYouTube(info),
    attachLocalFile,
    remove: removeProject,
    update: updateProject,
    getFile,
    getProject,
    setProcessedBlob,
    setAnalysis,
    getAnalysis,
    clearAnalysis,
    setSubtitleTrack,
    getSubtitleTrack,
    updateSubtitleStyle,
    getOverlays,
    setOverlays,
    addOverlay,
    updateOverlay,
    removeOverlay,
    ensureDefaultStyle,
    setProjectFx,
    getProjectFx,
    setTimelineState,
    getTimelineState,
    getClipPreps,
    setClipPrep,
    DEFAULT_SUBTITLE_STYLE,
  }
}

export type {
  ProjectSummary,
  AnalysisResult,
  SubtitleCue,
  SubtitleTrack,
  SubtitleStyle,
  OverlayItem,
}
