export type NavItem = {
  id: string
  label: string
  path: string
  icon: string
  description?: string
  phase: number
  available: boolean
}

export type ProjectStatus = 'draft' | 'processing' | 'ready' | 'exported' | 'error'

export type VideoMetadata = {
  durationSec: number
  width: number
  height: number
  sizeBytes: number
  mimeType: string
  fileName: string
  videoCodec?: string
  audioCodec?: string
  fps?: number
  bitrate?: string
}

export type YouTubeInfo = {
  videoId: string
  url: string
  title: string
  authorName?: string
  authorUrl?: string
  thumbnailUrl?: string
  html?: string
  providerName?: string
}

export type ProjectSummary = {
  id: string
  title: string
  status: ProjectStatus
  updatedAt: string
  createdAt: string
  sourceType: 'upload' | 'youtube' | 'unknown'
  metadata?: VideoMetadata
  previewUrl?: string
  processedUrl?: string
  errorMessage?: string
  youtube?: YouTubeInfo
  hasLocalFile?: boolean
}

export type FeatureCard = {
  id: string
  title: string
  description: string
  icon: string
  phase: number
  available: boolean
  path: string
}

export type FFmpegLoadState = 'idle' | 'loading' | 'ready' | 'error'

export type ProcessProgress = {
  ratio: number
  time?: string
  message?: string
}

/** Target clip duration presets (seconds) */
export type ClipDurationPreset = 30 | 45 | 60 | 90 | 'auto'

export type MomentReason =
  | 'energy_peak'
  | 'scene_change'
  | 'speech_burst'
  | 'silence_boundary'
  | 'balanced'

export type ClipCandidate = {
  id: string
  projectId: string
  startSec: number
  endSec: number
  durationSec: number
  score: number
  reasons: MomentReason[]
  label: string
  /** 0–100 heuristic "viral potential" — not a guarantee */
  viralHint: number
}

export type AnalysisProgress = {
  phase: 'audio' | 'video' | 'scoring' | 'done'
  ratio: number
  message: string
}

export type AnalysisResult = {
  projectId: string
  durationSec: number
  energySeries: number[]
  sceneSeries: number[]
  sampleRateHz: number
  candidates: ClipCandidate[]
  analyzedAt: string
}

/** Word or segment from Whisper */
export type SubtitleCue = {
  id: string
  startSec: number
  endSec: number
  text: string
  words?: Array<{ word: string; startSec: number; endSec: number }>
}

export type SubtitleStyle = {
  fontFamily: string
  fontSize: number
  color: string
  backgroundColor: string
  outlineColor: string
  outlineWidth: number
  shadow: boolean
  position: 'bottom' | 'center' | 'top'
  highlightColor: string
  animation: 'none' | 'fade' | 'pop'
  /** 100–900, default 700 */
  fontWeight?: number
  /** Render text in UPPERCASE */
  uppercase?: boolean
  /** Show only N words at a time (TikTok style). 0/undefined = whole cue */
  wordsPerChunk?: number
}

export type OverlayAnimation =
  | 'none'
  | 'pop'
  | 'bounce'
  | 'fade'
  | 'pulse'
  | 'slide-up'

export type OverlayKind =
  | 'title'
  | 'hook'
  | 'watermark'
  | 'sticker'
  | 'frame'
  | 'graphic'

export type OverlayItem = {
  id: string
  kind: OverlayKind
  text: string
  x: number // 0–100 %
  y: number
  scale: number // 0.5–2
  color: string
  fontSize: number
  opacity: number
  startSec: number
  endSec: number | null // null = full duration
  visible: boolean
  fontFamily?: string
  fontWeight?: number
  uppercase?: boolean
  /** Box color behind the text; undefined = none */
  background?: string
  outlineColor?: string
  outlineWidth?: number
  /** Optional logo / watermark image (object URL) */
  imageUrl?: string
  imageSize?: number
  /** Entrance / loop animation for stickers & graphics */
  animation?: OverlayAnimation
  /** Emoji / sticker treat text as large emoji glyph */
  isEmoji?: boolean
}

export type SubtitleTrack = {
  projectId: string
  language: string
  cues: SubtitleCue[]
  style: SubtitleStyle
  createdAt: string
}

export const DEFAULT_SUBTITLE_STYLE: SubtitleStyle = {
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

/** Timeline editor (Phase 6) */
export type TrackKind = 'video' | 'audio' | 'text' | 'overlay'

export type TimelineClip = {
  id: string
  trackId: string
  /** Start on timeline (seconds) */
  startSec: number
  /** Duration on timeline */
  durationSec: number
  /** In-point offset into source media */
  sourceOffsetSec: number
  label: string
  /** Link to project media / subtitle cue / overlay */
  sourceType: 'video' | 'subtitle' | 'overlay' | 'audio'
  sourceId?: string
  color?: string
}

export type TimelineTrack = {
  id: string
  kind: TrackKind
  name: string
  locked: boolean
  muted: boolean
  height: number
}

export type BackgroundMode = 'original' | 'blur' | 'dim' | 'solid' | 'vignette'

export type VideoFx = {
  brightness: number
  contrast: number
  saturation: number
  volume: number
  speed: number
  rotation: number
  scale: number
  /** Background look applied at export + preview */
  backgroundMode?: BackgroundMode
  backgroundColor?: string
  blurPx?: number
}

export type TimelineState = {
  projectId: string
  tracks: TimelineTrack[]
  clips: TimelineClip[]
  durationSec: number
  fx: VideoFx
  pxPerSec: number
}

export const DEFAULT_VIDEO_FX: VideoFx = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  volume: 1,
  speed: 1,
  rotation: 0,
  scale: 1,
  backgroundMode: 'original',
  backgroundColor: '#0B0B12',
  blurPx: 12,
}

/** Manual enhance: music + media overlay on a time range */
export type MusicLayer = {
  id: string
  fileName: string
  /** When music starts on the main timeline (sec) */
  startSec: number
  /** Optional end; null = play until clip end or music ends */
  endSec: number | null
  volume: number
  fadeInSec: number
  fadeOutSec: number
}

export type MediaOverlayLayer = {
  id: string
  fileName: string
  kind: 'image' | 'video'
  startSec: number
  endSec: number
  /** Position preset */
  position: 'pip-tr' | 'pip-tl' | 'pip-br' | 'pip-bl' | 'full' | 'center'
  opacity: number
  scale: number
}

export type ProPolishOptions = {
  /** Auto fade music in/out */
  autoMusicFade: boolean
  /** Duck music slightly (fixed gain) under assumed speech */
  duckMusic: boolean
  /** Soft fade video in/out at clip edges */
  videoEdgeFade: boolean
}


/** Subtitles + hook prepared ahead of time for one Auto Clip candidate. */
export type ClipPrep = {
  clipId: string
  cues: SubtitleCue[]
  hook: string
  preparedAt: string
}
