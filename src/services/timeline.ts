/**
 * Timeline document helpers — CapCut-like multi-track (client-only).
 */

import type {
  OverlayItem,
  SubtitleCue,
  TimelineClip,
  TimelineState,
  TimelineTrack,
  VideoFx,
} from '@/types'
import { DEFAULT_VIDEO_FX } from '@/types'

function nid(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
}

export function createDefaultTracks(): TimelineTrack[] {
  return [
    { id: 'trk_video', kind: 'video', name: 'Video', locked: false, muted: false, height: 56 },
    { id: 'trk_audio', kind: 'audio', name: 'Audio', locked: false, muted: false, height: 40 },
    { id: 'trk_text', kind: 'text', name: 'Teks / Subtitle', locked: false, muted: false, height: 36 },
    { id: 'trk_overlay', kind: 'overlay', name: 'Overlay', locked: false, muted: false, height: 36 },
  ]
}

export function initTimelineFromProject(
  projectId: string,
  durationSec: number,
  title: string,
  cues: SubtitleCue[] = [],
  overlays: OverlayItem[] = [],
): TimelineState {
  const tracks = createDefaultTracks()
  const clips: TimelineClip[] = [
    {
      id: nid('clip'),
      trackId: 'trk_video',
      startSec: 0,
      durationSec: Math.max(0.1, durationSec),
      sourceOffsetSec: 0,
      label: title || 'Video',
      sourceType: 'video',
      color: '#D4AF37',
    },
    {
      id: nid('clip'),
      trackId: 'trk_audio',
      startSec: 0,
      durationSec: Math.max(0.1, durationSec),
      sourceOffsetSec: 0,
      label: 'Audio utama',
      sourceType: 'audio',
      color: '#22c55e',
    },
  ]

  for (const c of cues) {
    clips.push({
      id: nid('clip'),
      trackId: 'trk_text',
      startSec: c.startSec,
      durationSec: Math.max(0.2, c.endSec - c.startSec),
      sourceOffsetSec: 0,
      label: c.text.slice(0, 28),
      sourceType: 'subtitle',
      sourceId: c.id,
      color: '#8B5CF6',
    })
  }

  for (const o of overlays) {
    const end = o.endSec ?? durationSec
    clips.push({
      id: nid('clip'),
      trackId: 'trk_overlay',
      startSec: o.startSec,
      durationSec: Math.max(0.2, end - o.startSec),
      sourceOffsetSec: 0,
      label: o.text.slice(0, 24) || o.kind,
      sourceType: 'overlay',
      sourceId: o.id,
      color: '#f59e0b',
    })
  }

  return {
    projectId,
    tracks,
    clips,
    durationSec: Math.max(durationSec, ...clips.map((c) => c.startSec + c.durationSec), 1),
    fx: { ...DEFAULT_VIDEO_FX },
    pxPerSec: 48,
  }
}

export function splitClip(
  state: TimelineState,
  clipId: string,
  atSec: number,
): TimelineState {
  const clip = state.clips.find((c) => c.id === clipId)
  if (!clip) return state
  const local = atSec - clip.startSec
  if (local <= 0.15 || local >= clip.durationSec - 0.15) return state

  const left: TimelineClip = {
    ...clip,
    id: nid('clip'),
    durationSec: local,
  }
  const right: TimelineClip = {
    ...clip,
    id: nid('clip'),
    startSec: atSec,
    durationSec: clip.durationSec - local,
    sourceOffsetSec: clip.sourceOffsetSec + local,
  }
  return {
    ...state,
    clips: state.clips.flatMap((c) => (c.id === clipId ? [left, right] : [c])),
  }
}

export function deleteClip(state: TimelineState, clipId: string): TimelineState {
  return { ...state, clips: state.clips.filter((c) => c.id !== clipId) }
}

export function moveClip(
  state: TimelineState,
  clipId: string,
  newStartSec: number,
  newTrackId?: string,
): TimelineState {
  return {
    ...state,
    clips: state.clips.map((c) => {
      if (c.id !== clipId) return c
      const track = state.tracks.find((t) => t.id === (newTrackId ?? c.trackId))
      if (track?.locked) return c
      return {
        ...c,
        startSec: Math.max(0, newStartSec),
        trackId: newTrackId ?? c.trackId,
      }
    }),
    durationSec: Math.max(
      state.durationSec,
      ...state.clips.map((c) =>
        c.id === clipId
          ? Math.max(0, newStartSec) + c.durationSec
          : c.startSec + c.durationSec,
      ),
    ),
  }
}

export function trimClip(
  state: TimelineState,
  clipId: string,
  edge: 'start' | 'end',
  newEdgeSec: number,
): TimelineState {
  return {
    ...state,
    clips: state.clips.map((c) => {
      if (c.id !== clipId) return c
      if (edge === 'start') {
        const end = c.startSec + c.durationSec
        const start = Math.min(Math.max(0, newEdgeSec), end - 0.1)
        const delta = start - c.startSec
        return {
          ...c,
          startSec: start,
          durationSec: end - start,
          sourceOffsetSec: Math.max(0, c.sourceOffsetSec + delta),
        }
      }
      const end = Math.max(c.startSec + 0.1, newEdgeSec)
      return { ...c, durationSec: end - c.startSec }
    }),
  }
}

export function updateFx(state: TimelineState, patch: Partial<VideoFx>): TimelineState {
  return { ...state, fx: { ...state.fx, ...patch } }
}

export function fxToCssFilter(fx: VideoFx): string {
  let f = `brightness(${fx.brightness}%) contrast(${fx.contrast}%) saturate(${fx.saturation}%)`
  if (fx.backgroundMode === 'blur') {
    f += ` blur(${fx.blurPx ?? 12}px)`
  }
  return f
}

/**
 * Keep only [startSec, endSec] of the source on the timeline (video + audio
 * clips); subtitle/overlay clips outside the range are dropped. Timeline time
 * stays equal to source time, so the playhead and cues keep lining up.
 */
export function focusRange(
  state: TimelineState,
  startSec: number,
  endSec: number,
): TimelineState {
  const s = Math.max(0, startSec)
  const e = Math.max(s + 0.1, endSec)
  const clips = state.clips
    .map((c) => {
      if (c.sourceType !== 'video' && c.sourceType !== 'audio') return c
      const start = Math.max(s, c.startSec)
      const end = Math.min(e, c.startSec + c.durationSec)
      if (end - start < 0.1) return c
      return {
        ...c,
        startSec: start,
        sourceOffsetSec: c.sourceOffsetSec + (start - c.startSec),
        durationSec: end - start,
      }
    })
    .filter(
      (c) =>
        c.sourceType === 'video' ||
        c.sourceType === 'audio' ||
        (c.startSec + c.durationSec > s && c.startSec < e),
    )
  return { ...state, clips }
}
