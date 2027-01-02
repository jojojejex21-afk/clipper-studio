import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Captions,
  Loader2,
  Sparkles,
  Scissors,
  Trash2,
  Undo2,
  Redo2,
  Pause,
  Play,
  Layers,
  Film,
  Download,
  AlertTriangle,
} from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { SubtitleOverlay } from '@/components/studio/SubtitleOverlay'
import { OverlayLayer } from '@/components/studio/OverlayLayer'
import { SafeZoneOverlay } from '@/components/studio/SafeZoneOverlay'
import { TimelinePanel } from '@/components/timeline/TimelinePanel'
import { useProjects } from '@/hooks/useProjects'
import { useHistory } from '@/hooks/useHistory'
import { transcribeFile, cuesToSrt, isWhisperReady } from '@/services/whisper'
import {
  createOverlay,
  createHook,
  suggestHooks,
  suggestOverlays,
  STICKER_PACK,
  GRAPHIC_TEMPLATES,
  SUBTITLE_COLOR_CHIPS,
  ANIMATION_OPTIONS,
} from '@/services/overlays'
import { FONT_OPTIONS, HOOK_PRESETS, SUBTITLE_PRESETS, WATERMARK_PRESETS } from '@/lib/styles'
import { saveBrand } from '@/services/brandStore'
import { loadHooks } from '@/services/hookLibrary'
import { captureThumbnail } from '@/services/thumbnail'
import {
  initTimelineFromProject,
  splitClip,
  deleteClip,
  moveClip,
  trimClip,
  updateFx,
  fxToCssFilter,
} from '@/services/timeline'
import type { TimelineState, SubtitleStyle } from '@/types'
import { DEFAULT_SUBTITLE_STYLE } from '@/types'
import { formatDuration } from '@/services/ffmpeg'

export function EditorPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const navState = (location.state ?? {}) as {
    projectId?: string
    autoSubtitle?: boolean
    language?: 'id' | 'en'
  }
  const {
    readyProjects,
    getFile,
    getSubtitleTrack,
    setSubtitleTrack,
    updateSubtitleStyle,
    getOverlays,
    setOverlays,
    addOverlay,
    updateOverlay,
    removeOverlay,
    setProjectFx,
    getProjectFx,
    setTimelineState,
    getTimelineState,
  } = useProjects()

  const [projectId, setProjectId] = useState(
    navState.projectId ?? readyProjects[0]?.id ?? '',
  )
  const project =
    readyProjects.find((p) => p.id === projectId) ?? readyProjects[0]
  const effectiveId = project?.id ?? ''

  const track = effectiveId ? getSubtitleTrack(effectiveId) : undefined
  const overlays = effectiveId ? getOverlays(effectiveId) : []
  const style: SubtitleStyle = track?.style ?? DEFAULT_SUBTITLE_STYLE

  const {
    state: timeline,
    set: setTimeline,
    undo,
    redo,
    reset: resetTimeline,
  } = useHistory<TimelineState>(null)

  const [currentTime, setCurrentTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<{ ratio: number; message: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [language, setLanguage] = useState<'id' | 'en' | 'auto'>(
    navState.language ?? 'id',
  )
  const [selectedOverlay, setSelectedOverlay] = useState<string | null>(null)
  const [showSafeZone, setShowSafeZone] = useState(true)
  const [hookLib] = useState(() => loadHooks())
  const videoRef = useRef<HTMLVideoElement>(null)
  const rafRef = useRef<number>(0)
  // Playable range (first→last video clip) and one-shot auto subtitle flag
  const clipRangeRef = useRef({ start: 0, end: 0 })
  const autoRef = useRef(!!navState.autoSubtitle)

  // Init timeline when project changes
  useEffect(() => {
    if (!project?.metadata) return
    // Restore edits made earlier in this session (Export reads the same snapshot)
    const tl =
      getTimelineState(project.id) ??
      initTimelineFromProject(
        project.id,
        project.metadata.durationSec,
        project.title,
        getSubtitleTrack(project.id)?.cues ?? [],
        getOverlays(project.id),
      )
    resetTimeline(tl)
    setSelectedClipId(null)
    const vids = tl.clips
      .filter((c) => c.sourceType === 'video')
      .sort((a, b) => a.startSec - b.startSec)
    const t0 = vids[0]?.startSec ?? 0
    clipRangeRef.current = {
      start: t0,
      end: vids.reduce((m, c) => Math.max(m, c.startSec + c.durationSec), 0),
    }
    setCurrentTime(t0)
    if (videoRef.current) videoRef.current.currentTime = t0
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project?.id])

  // Keep an up-to-date snapshot for Export (split/trim/delete/move must be rendered)
  useEffect(() => {
    if (timeline && timeline.projectId) setTimelineState(timeline.projectId, timeline)
    if (timeline) {
      const vids = timeline.clips.filter((c) => c.sourceType === 'video')
      if (vids.length) {
        clipRangeRef.current = {
          start: Math.min(...vids.map((c) => c.startSec)),
          end: Math.max(...vids.map((c) => c.startSec + c.durationSec)),
        }
      }
    }
  }, [timeline, setTimelineState])

  // Sync playhead
  useEffect(() => {
    if (!playing) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      return
    }
    const tick = () => {
      const v = videoRef.current
      if (v) {
        setCurrentTime(v.currentTime)
        const end = clipRangeRef.current.end
        // Stop at the end of the clip instead of playing the rest of the source
        if (end > 0 && v.currentTime >= end) {
          v.pause()
          setCurrentTime(end)
        }
      }
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [playing])

  const seek = useCallback((t: number) => {
    setCurrentTime(t)
    if (videoRef.current) {
      videoRef.current.currentTime = t
    }
  }, [])

  const togglePlay = () => {
    const v = videoRef.current
    if (!v) return
    if (v.paused) {
      const { start, end } = clipRangeRef.current
      if (end > 0 && (v.currentTime >= end - 0.05 || v.currentTime < start - 0.05)) {
        v.currentTime = start
      }
      void v.play().catch(() => setError('Video tidak bisa diputar di browser ini.'))
      setPlaying(true)
    } else {
      v.pause()
      setPlaying(false)
    }
  }

  // Apply FX to video element
  useEffect(() => {
    const v = videoRef.current
    if (!v || !timeline) return
    v.style.filter = fxToCssFilter(timeline.fx)
    v.playbackRate = timeline.fx.speed
    v.volume = Math.min(1, Math.max(0, timeline.fx.volume))
    v.style.transform = `rotate(${timeline.fx.rotation}deg) scale(${timeline.fx.scale})`
  }, [timeline?.fx])

  const selectedClip = timeline?.clips.find((c) => c.id === selectedClipId)

  const handleSplit = () => {
    if (!timeline || !selectedClipId) return
    setTimeline(splitClip(timeline, selectedClipId, currentTime))
  }

  const handleDeleteClip = () => {
    if (!timeline || !selectedClipId) return
    setTimeline(deleteClip(timeline, selectedClipId))
    setSelectedClipId(null)
  }

  const handleMoveClip = (clipId: string, startSec: number) => {
    if (!timeline) return
    setTimeline(moveClip(timeline, clipId, startSec), false)
  }

  const handleTrimSelected = (edge: 'start' | 'end') => {
    if (!timeline || !selectedClipId) return
    setTimeline(trimClip(timeline, selectedClipId, edge, currentTime))
  }

  /** Timeline position where the first video clip starts (hook goes here) */
  const clipStart = (): number =>
    timeline?.clips
      .filter((c) => c.sourceType === 'video')
      .sort((a, b) => a.startSec - b.startSec)[0]?.startSec ?? 0

  const runTranscribe = async () => {
    if (!project) return
    const file = getFile(project.id)
    if (!file) {
      setError('File tidak ada di memori. Unggah ulang di Import.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      // Only transcribe the part that is actually on the timeline (much faster)
      const vclip = timeline?.clips
        .filter((c) => c.sourceType === 'video')
        .sort((a, b) => a.startSec - b.startSec)[0]
      const range = vclip
        ? {
            startSec: vclip.sourceOffsetSec,
            maxSec: Math.min(vclip.durationSec, 180),
          }
        : undefined

      const cues = await transcribeFile(
        file,
        language === 'auto' ? null : language,
        (p) => setProgress({ ratio: p.ratio, message: p.message }),
        range,
      )
      setSubtitleTrack({
        projectId: project.id,
        language: language === 'auto' ? 'auto' : language,
        cues,
        style: track?.style ?? { ...DEFAULT_SUBTITLE_STYLE },
        createdAt: new Date().toISOString(),
      })

      // Hook appears automatically from the first spoken line
      const hook = createHook(suggestHooks(cues, project.title)[0], clipStart())
      const nextOverlays = [
        ...getOverlays(project.id).filter((o) => o.kind !== 'hook'),
        hook,
      ]
      setOverlays(project.id, nextOverlays)
      setSelectedOverlay(hook.id)

      // Refresh timeline text clips
      if (timeline) {
        const next = initTimelineFromProject(
          project.id,
          project.metadata?.durationSec ?? timeline.durationSec,
          project.title,
          cues,
          nextOverlays,
        )
        next.fx = timeline.fx
        next.pxPerSec = timeline.pxPerSec
        resetTimeline(next)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Transkripsi gagal')
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  // Opened from Auto Clip: build subtitles + hook once the timeline is ready
  useEffect(() => {
    if (!timeline || !autoRef.current) return
    autoRef.current = false
    void runTranscribe()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeline])

  const applyAutoOverlays = () => {
    if (!project || !timeline) return
    const suggested = suggestOverlays(project.title, track?.cues ?? [], clipStart())
    setOverlays(project.id, suggested)
    const next = initTimelineFromProject(
      project.id,
      project.metadata?.durationSec ?? timeline.durationSec,
      project.title,
      getSubtitleTrack(project.id)?.cues ?? [],
      suggested,
    )
    next.fx = timeline.fx
    next.pxPerSec = timeline.pxPerSec
    resetTimeline(next)
  }

  const downloadSrt = () => {
    if (!track?.cues.length || !project) return
    const blob = new Blob([cuesToSrt(track.cues)], {
      type: 'text/plain;charset=utf-8',
    })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${project.title}.srt`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  if (readyProjects.length === 0) {
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-cs-text flex items-center gap-2">
          <Layers className="h-5 w-5 text-cs-gold" />
          Editor
        </h2>
        <Card padding="lg" className="text-center space-y-3">
          <Film className="h-10 w-10 text-cs-text-dim mx-auto" />
          <p className="text-sm text-cs-text-muted">
            Unggah video di Import untuk membuka timeline.
          </p>
          <Button variant="primary" onClick={() => navigate('/import')}>
            Ke Import
          </Button>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-cs-text flex items-center gap-2">
            <Layers className="h-5 w-5 text-cs-gold" />
            Editor Multi-track
          </h2>
          <p className="text-xs text-cs-text-muted mt-0.5">
            Geser hook/watermark di preview · font & preset gaya · subtitle bervariasi
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button variant="ghost" size="sm" onClick={undo} title="Undo">
            <Undo2 className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={redo} title="Redo">
            <Redo2 className="h-4 w-4" />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Scissors className="h-3.5 w-3.5" />}
            onClick={handleSplit}
            disabled={!selectedClipId}
          >
            Split
          </Button>
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={handleDeleteClip}
            disabled={!selectedClipId}
            className="text-cs-danger"
          >
            Hapus
          </Button>
        </div>
      </div>

      <select
        className="w-full sm:w-auto rounded-xl bg-cs-surface border border-cs-border px-3 py-2 text-sm text-cs-text"
        value={effectiveId}
        onChange={(e) => setProjectId(e.target.value)}
      >
        {readyProjects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.title}
          </option>
        ))}
      </select>

      {/* Preview */}
      {project?.previewUrl && (
        <Card padding="none" className="overflow-hidden">
          <div className="relative bg-black flex items-center justify-center min-h-[200px]">
            <video
              ref={videoRef}
              src={project.previewUrl}
              playsInline
              className="w-full max-h-[360px] origin-center transition-transform"
              onLoadedMetadata={(e) => {
                const t = clipRangeRef.current.start
                if (t > 0) e.currentTarget.currentTime = t
              }}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => setPlaying(false)}
              onTimeUpdate={(e) => {
                if (!playing)
                  setCurrentTime((e.target as HTMLVideoElement).currentTime)
              }}
            />
            <div className="absolute inset-0 pointer-events-none">
              <div className="absolute inset-0">
                <SafeZoneOverlay visible={showSafeZone} />
                <OverlayLayer
                  items={overlays}
                  currentTime={currentTime}
                  selectedId={selectedOverlay}
                  onSelect={setSelectedOverlay}
                  onMove={(id, x, y) => {
                    if (!effectiveId) return
                    updateOverlay(effectiveId, id, { x, y })
                    const ov = getOverlays(effectiveId).find((o) => o.id === id)
                    if (ov?.kind === 'hook') {
                      saveBrand({ hookX: x, hookY: y })
                    }
                  }}
                />
              </div>
              {track?.cues && (
                <SubtitleOverlay
                  cues={track.cues}
                  style={style}
                  currentTime={currentTime}
                />
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 px-3 py-2 border-t border-cs-border">
            <Button variant="primary" size="sm" onClick={togglePlay}>
              {playing ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4" />
              )}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowSafeZone((v) => !v)}
              title="Safe zone TikTok/Reels"
            >
              {showSafeZone ? 'Safe zone ON' : 'Safe zone OFF'}
            </Button>
            <span className="text-xs font-mono text-cs-text-muted">
              {formatDuration(currentTime)}
              {timeline ? ` / ${formatDuration(timeline.durationSec)}` : ''}
            </span>
            {selectedClip && (
              <Badge variant="gold" className="ml-auto">
                {selectedClip.label}
              </Badge>
            )}
          </div>
        </Card>
      )}

      {/* Timeline */}
      {timeline && (
        <TimelinePanel
          timeline={timeline}
          currentTime={currentTime}
          selectedClipId={selectedClipId}
          onSeek={seek}
          onSelectClip={setSelectedClipId}
          onMoveClip={handleMoveClip}
          onZoom={(px) => setTimeline({ ...timeline, pxPerSec: px }, false)}
        />
      )}

      {selectedClip && (
        <Card padding="md" className="flex flex-wrap gap-2 items-center">
          <span className="text-xs text-cs-text-muted">Klip dipilih:</span>
          <Badge variant="muted">{selectedClip.sourceType}</Badge>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleTrimSelected('start')}
          >
            Set in di playhead
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleTrimSelected('end')}
          >
            Set out di playhead
          </Button>
        </Card>
      )}

      {/* FX */}
      {timeline && (
        <Card padding="md" className="space-y-3">
          <h3 className="text-sm font-semibold text-cs-text">Video FX (preview)</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {(
              [
                ['brightness', 'Brightness', 50, 150],
                ['contrast', 'Contrast', 50, 150],
                ['saturation', 'Saturation', 0, 200],
              ] as const
            ).map(([key, label, min, max]) => (
              <label key={key} className="text-xs text-cs-text-muted">
                {label}
                <input
                  type="range"
                  min={min}
                  max={max}
                  value={timeline.fx[key]}
                  onChange={(e) =>
                    setTimeline(
                      updateFx(timeline, { [key]: Number(e.target.value) }),
                      false,
                    )
                  }
                  className="w-full accent-cs-gold mt-1"
                />
              </label>
            ))}
            <label className="text-xs text-cs-text-muted">
              Volume
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={timeline.fx.volume}
                onChange={(e) => {
                  const next = updateFx(timeline, { volume: Number(e.target.value) })
                  setTimeline(next, false)
                  if (effectiveId) setProjectFx(effectiveId, next.fx)
                }}
                className="w-full accent-cs-gold mt-1"
              />
            </label>
            <label className="text-xs text-cs-text-muted">
              Speed
              <input
                type="range"
                min={0.5}
                max={2}
                step={0.1}
                value={timeline.fx.speed}
                onChange={(e) => {
                  const next = updateFx(timeline, { speed: Number(e.target.value) })
                  setTimeline(next, false)
                  if (effectiveId) setProjectFx(effectiveId, next.fx)
                }}
                className="w-full accent-cs-gold mt-1"
              />
            </label>
            <label className="text-xs text-cs-text-muted">
              Scale
              <input
                type="range"
                min={0.5}
                max={2}
                step={0.05}
                value={timeline.fx.scale}
                onChange={(e) => {
                  const next = updateFx(timeline, { scale: Number(e.target.value) })
                  setTimeline(next, false)
                  if (effectiveId) setProjectFx(effectiveId, next.fx)
                }}
                className="w-full accent-cs-gold mt-1"
              />
            </label>
          </div>
        </Card>
      )}

      {/* Subtitle tools (Phase 5) */}
      <Card padding="md" className="space-y-3">
        <h3 className="text-sm font-semibold text-cs-text flex items-center gap-2">
          <Captions className="h-4 w-4 text-cs-purple" />
          Subtitle (Whisper)
        </h3>
        <div className="flex flex-wrap gap-2">
          {(['id', 'en', 'auto'] as const).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLanguage(l)}
              className={[
                'px-2.5 py-1 rounded-lg text-xs border',
                language === l
                  ? 'bg-cs-gold/15 border-cs-gold/40 text-cs-gold'
                  : 'border-cs-border text-cs-text-muted',
              ].join(' ')}
            >
              {l === 'id' ? 'Indonesia' : l === 'en' ? 'English' : 'Auto'}
            </button>
          ))}
          <Badge variant={isWhisperReady() ? 'success' : 'muted'}>
            Whisper {isWhisperReady() ? 'siap' : 'belum dimuat'}
          </Badge>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            size="sm"
            disabled={busy}
            leftIcon={
              busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Captions className="h-3.5 w-3.5" />
              )
            }
            onClick={runTranscribe}
          >
            Generate Subtitle
          </Button>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Sparkles className="h-3.5 w-3.5" />}
            onClick={applyAutoOverlays}
          >
            Auto Overlay
          </Button>
          {track?.cues.length ? (
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Download className="h-3.5 w-3.5" />}
              onClick={downloadSrt}
            >
              SRT
            </Button>
          ) : null}
        </div>
        <p className="text-[11px] text-cs-text-dim">
          Subtitle hanya dibuat untuk bagian klip yang ada di timeline (maks 3 menit), jadi
          potong dulu bagian yang Anda pakai agar prosesnya cepat.
        </p>
        {progress && (
          <p className="text-[11px] text-cs-text-muted">
            {progress.message} ({Math.round(progress.ratio * 100)}%)
          </p>
        )}
        {error && (
          <div className="flex gap-2 text-sm text-cs-warning">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}
        {track && (
          <div className="space-y-3">
            <div>
              <p className="text-xs text-cs-text-muted mb-1.5">Gaya siap pakai</p>
              <div className="flex flex-wrap gap-1.5">
                {SUBTITLE_PRESETS.map((pr) => (
                  <button
                    key={pr.id}
                    type="button"
                    onClick={() => updateSubtitleStyle(effectiveId, pr.style)}
                    className="px-2.5 py-1 rounded-lg text-xs border border-cs-border text-cs-text-muted hover:text-cs-text hover:border-cs-gold/40"
                  >
                    {pr.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <label className="text-xs text-cs-text-muted col-span-2">
                Font
                <select
                  className="mt-1 w-full rounded-lg bg-cs-bg border border-cs-border px-2 py-1.5 text-sm text-cs-text"
                  value={style.fontFamily}
                  onChange={(e) =>
                    updateSubtitleStyle(effectiveId, { fontFamily: e.target.value })
                  }
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f.label} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs text-cs-text-muted">
                Kata per layar
                <select
                  className="mt-1 w-full rounded-lg bg-cs-bg border border-cs-border px-2 py-1.5 text-sm text-cs-text"
                  value={style.wordsPerChunk ?? 0}
                  onChange={(e) =>
                    updateSubtitleStyle(effectiveId, {
                      wordsPerChunk: Number(e.target.value),
                    })
                  }
                >
                  <option value={1}>1 kata</option>
                  <option value={2}>2 kata</option>
                  <option value={3}>3 kata</option>
                  <option value={4}>4 kata</option>
                  <option value={5}>5 kata</option>
                  <option value={0}>Satu kalimat</option>
                </select>
              </label>
              <label className="text-xs text-cs-text-muted flex items-end gap-2 pb-1.5">
                <input
                  type="checkbox"
                  checked={!!style.uppercase}
                  onChange={(e) =>
                    updateSubtitleStyle(effectiveId, { uppercase: e.target.checked })
                  }
                  className="accent-cs-gold h-4 w-4"
                />
                HURUF BESAR
              </label>
              <label className="text-xs text-cs-text-muted">
                Ukuran
                <input
                  type="range"
                  min={16}
                  max={56}
                  value={style.fontSize}
                  onChange={(e) =>
                    updateSubtitleStyle(effectiveId, {
                      fontSize: Number(e.target.value),
                    })
                  }
                  className="w-full accent-cs-gold mt-1"
                />
              </label>
              <label className="text-xs text-cs-text-muted">
                Warna
                <input
                  type="color"
                  value={style.color}
                  onChange={(e) =>
                    updateSubtitleStyle(effectiveId, { color: e.target.value })
                  }
                  className="mt-1 h-8 w-full rounded border border-cs-border bg-cs-bg"
                />
              </label>
              <label className="text-xs text-cs-text-muted">
                Highlight
                <input
                  type="color"
                  value={style.highlightColor}
                  onChange={(e) =>
                    updateSubtitleStyle(effectiveId, {
                      highlightColor: e.target.value,
                    })
                  }
                  className="mt-1 h-8 w-full rounded border border-cs-border bg-cs-bg"
                />
              </label>
              <div className="col-span-2">
                <p className="text-xs text-cs-text-muted mb-1.5">Chip warna cepat</p>
                <div className="flex flex-wrap gap-1.5">
                  {SUBTITLE_COLOR_CHIPS.map((c) => (
                    <button
                      key={c.label}
                      type="button"
                      title={c.label}
                      onClick={() =>
                        updateSubtitleStyle(effectiveId, {
                          color: c.color,
                          highlightColor: c.highlight,
                        })
                      }
                      className="h-7 w-7 rounded-full border-2 border-cs-border hover:border-cs-gold"
                      style={{ background: c.color }}
                    />
                  ))}
                </div>
              </div>
              <label className="text-xs text-cs-text-muted">
                Posisi
                <select
                  className="mt-1 w-full rounded-lg bg-cs-bg border border-cs-border px-2 py-1.5 text-sm text-cs-text"
                  value={style.position}
                  onChange={(e) =>
                    updateSubtitleStyle(effectiveId, {
                      position: e.target.value as SubtitleStyle['position'],
                    })
                  }
                >
                  <option value="bottom">Bawah</option>
                  <option value="center">Tengah</option>
                  <option value="top">Atas</option>
                </select>
              </label>
            </div>
          </div>
        )}
      </Card>

      
      {/* Watermark brand */}
      <Card padding="md" className="space-y-3">
        <h3 className="text-sm font-semibold text-cs-text">Watermark channel</h3>
        <p className="text-[11px] text-cs-text-muted">
          Nama channel atau logo. Pilih tampil di awal, akhir, atau sepanjang video.
          Geser di preview untuk posisi.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label className="text-xs text-cs-text-muted">
            Nama channel
            <input
              id="wm-channel-name"
              defaultValue=""
              placeholder="Nama Channel Anda"
              className="mt-1 w-full rounded-lg bg-cs-bg border border-cs-border px-2 py-1.5 text-sm text-cs-text"
            />
          </label>
          <label className="text-xs text-cs-text-muted">
            Timing
            <select
              id="wm-timing"
              className="mt-1 w-full rounded-lg bg-cs-bg border border-cs-border px-2 py-1.5 text-sm text-cs-text"
              defaultValue="always"
            >
              <option value="always">Sepanjang video</option>
              <option value="start">Awal saja (~3 dtk pertama)</option>
              <option value="end">Akhir saja (~3 dtk terakhir)</option>
            </select>
          </label>
        </div>
        <div className="flex flex-wrap gap-1">
          {WATERMARK_PRESETS.map((w) => (
            <button
              key={w.id}
              type="button"
              className="px-2 py-0.5 rounded-md text-[10px] border border-cs-border text-cs-text-muted hover:text-cs-text"
              onClick={() => {
                const el = document.getElementById('wm-channel-name') as HTMLInputElement | null
                const timingEl = document.getElementById('wm-timing') as HTMLSelectElement | null
                const name = el?.value?.trim() || 'Channel'
                const timing = timingEl?.value || 'always'
                if (!effectiveId || !project?.metadata) return
                const dur = project.metadata.durationSec
                let startSec = 0
                let endSec: number | null = null
                if (timing === 'start') {
                  startSec = 0
                  endSec = Math.min(3, dur)
                } else if (timing === 'end') {
                  startSec = Math.max(0, dur - 3)
                  endSec = dur
                }
                const item = createOverlay('watermark', name, {
                  x: w.x,
                  y: w.y,
                  opacity: 0.7,
                  fontSize: 14,
                  startSec,
                  endSec,
                  fontFamily: "'Montserrat', Inter, sans-serif",
                })
                addOverlay(effectiveId, item)
                setSelectedOverlay(item.id)
              }}
            >
              {w.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <label className="text-xs text-cs-text-muted">
            Logo (opsional)
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="mt-1 block text-xs text-cs-text-muted"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (!file || !effectiveId || !project?.metadata) return
                const url = URL.createObjectURL(file)
                const el = document.getElementById('wm-channel-name') as HTMLInputElement | null
                const timingEl = document.getElementById('wm-timing') as HTMLSelectElement | null
                const name = el?.value?.trim() || ''
                const timing = timingEl?.value || 'always'
                const dur = project.metadata.durationSec
                let startSec = 0
                let endSec: number | null = null
                if (timing === 'start') {
                  endSec = Math.min(3, dur)
                } else if (timing === 'end') {
                  startSec = Math.max(0, dur - 3)
                  endSec = dur
                }
                const item = createOverlay('watermark', name, {
                  x: 88,
                  y: 92,
                  opacity: 0.85,
                  fontSize: 12,
                  startSec,
                  endSec,
                  imageUrl: url,
                  imageSize: 56,
                })
                addOverlay(effectiveId, item)
                setSelectedOverlay(item.id)
              }}
            />
          </label>
        </div>
      </Card>

      
      <Card padding="md" className="space-y-2">
        <h3 className="text-sm font-semibold text-cs-text">Thumbnail 1-klik</h3>
        <Button
          variant="outline"
          size="sm"
          onClick={async () => {
            if (!project) return
            const file = getFile(project.id)
            if (!file) return
            const blob = await captureThumbnail(file, currentTime)
            const a = document.createElement('a')
            a.href = URL.createObjectURL(blob)
            a.download = `${project.title}-thumb.jpg`
            a.click()
            URL.revokeObjectURL(a.href)
          }}
        >
          Ambil frame sekarang (JPEG 9:16)
        </Button>
      </Card>

      {/* Overlay quick add */}
      <Card padding="md" className="space-y-2">
        <h3 className="text-sm font-semibold text-cs-text">Hook &amp; Overlay</h3>
        <div className="flex flex-wrap gap-1">
          {(['title', 'hook', 'watermark', 'sticker'] as const).map((kind) => (
            <Button
              key={kind}
              variant="ghost"
              size="sm"
              onClick={() => {
                if (!effectiveId) return
                const item =
                  kind === 'hook'
                    ? createHook(
                        suggestHooks(track?.cues ?? [], project?.title ?? '')[0],
                        clipStart(),
                      )
                    : createOverlay(
                        kind,
                        kind === 'watermark'
                          ? 'Watermark'
                          : kind === 'sticker'
                            ? '🔥'
                            : project?.title.slice(0, 40) || 'Judul',
                      )
                addOverlay(effectiveId, item)
                setSelectedOverlay(item.id)
              }}
            >
              + {kind}
            </Button>
          ))}
        </div>
        {overlays.map((o) => (
          <div
            key={o.id}
            className="flex items-center gap-2 text-xs text-cs-text-muted"
          >
            <button
              type="button"
              className="flex-1 text-left truncate hover:text-cs-text"
              onClick={() => setSelectedOverlay(o.id)}
            >
              <Badge variant="muted">{o.kind}</Badge> {o.text}
            </button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => removeOverlay(effectiveId, o.id)}
            >
              <Trash2 className="h-3.5 w-3.5 text-cs-danger" />
            </Button>
          </div>
        ))}
        {(() => {
          const sel = overlays.find((o) => o.id === selectedOverlay)
          const hooks = suggestHooks(track?.cues ?? [], project?.title ?? '')
          return (
            <>
              {/* Hook ideas */}
              <div className="pt-2 border-t border-cs-border space-y-1.5">
                <p className="text-xs text-cs-text-muted">Ide hook (ketuk untuk memakai)</p>
                <div className="flex flex-wrap gap-1.5">
                  {(hookLib.length ? hookLib : hooks).map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => {
                        if (!effectiveId) return
                        if (sel) {
                          updateOverlay(effectiveId, sel.id, { text: h })
                        } else {
                          const item = createHook(h, clipStart())
                          addOverlay(effectiveId, item)
                          setSelectedOverlay(item.id)
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg text-xs border border-cs-border text-cs-text-muted hover:text-cs-text hover:border-cs-gold/40 text-left"
                    >
                      {h}
                    </button>
                  ))}
                </div>
              </div>

              {sel && (
                <div className="space-y-2 pt-2 border-t border-cs-border">
                  <label className="text-xs text-cs-text-muted block">
                    Teks
                    <input
                      type="text"
                      value={sel.text}
                      onChange={(e) =>
                        updateOverlay(effectiveId, sel.id, { text: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg bg-cs-bg border border-cs-border px-2 py-1.5 text-sm text-cs-text"
                    />
                  </label>
                  {sel.kind === 'hook' && (
                    <div className="flex flex-wrap gap-1.5">
                      {HOOK_PRESETS.map((pr) => (
                        <button
                          key={pr.id}
                          type="button"
                          onClick={() => updateOverlay(effectiveId, sel.id, pr.style)}
                          className="px-2.5 py-1 rounded-lg text-xs border border-cs-border text-cs-text-muted hover:text-cs-text hover:border-cs-gold/40"
                        >
                          {pr.label}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-xs text-cs-text-muted">
                      Font
                      <select
                        className="mt-1 w-full rounded-lg bg-cs-bg border border-cs-border px-2 py-1.5 text-sm text-cs-text"
                        value={sel.fontFamily ?? 'Inter, system-ui, sans-serif'}
                        onChange={(e) =>
                          updateOverlay(effectiveId, sel.id, {
                            fontFamily: e.target.value,
                          })
                        }
                      >
                        {FONT_OPTIONS.map((f) => (
                          <option key={f.label} value={f.value}>
                            {f.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-xs text-cs-text-muted">
                      Ukuran
                      <input
                        type="range"
                        min={14}
                        max={64}
                        value={sel.fontSize}
                        onChange={(e) =>
                          updateOverlay(effectiveId, sel.id, {
                            fontSize: Number(e.target.value),
                          })
                        }
                        className="w-full accent-cs-gold mt-1"
                      />
                    </label>
                    <label className="text-xs text-cs-text-muted">
                      Warna teks
                      <input
                        type="color"
                        value={sel.color}
                        onChange={(e) =>
                          updateOverlay(effectiveId, sel.id, { color: e.target.value })
                        }
                        className="mt-1 h-8 w-full rounded border border-cs-border bg-cs-bg"
                      />
                    </label>
                    <label className="text-xs text-cs-text-muted flex items-end gap-2 pb-1.5">
                      <input
                        type="checkbox"
                        checked={!!sel.uppercase}
                        onChange={(e) =>
                          updateOverlay(effectiveId, sel.id, {
                            uppercase: e.target.checked,
                          })
                        }
                        className="accent-cs-gold h-4 w-4"
                      />
                      HURUF BESAR
                    </label>
                    {(['x', 'y'] as const).map((axis) => (
                      <label key={axis} className="text-xs text-cs-text-muted">
                        Posisi {axis.toUpperCase()} %
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={sel[axis]}
                          onChange={(e) =>
                            updateOverlay(effectiveId, sel.id, {
                              [axis]: Number(e.target.value),
                            })
                          }
                          className="w-full accent-cs-gold mt-1"
                        />
                      </label>
                    ))}
                    <label className="text-xs text-cs-text-muted">
                      Mulai (detik)
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        value={sel.startSec}
                        onChange={(e) =>
                          updateOverlay(effectiveId, sel.id, {
                            startSec: Number(e.target.value) || 0,
                          })
                        }
                        className="mt-1 w-full rounded-lg bg-cs-bg border border-cs-border px-2 py-1.5 text-sm text-cs-text"
                      />
                    </label>
                    <label className="text-xs text-cs-text-muted">
                      Selesai (detik)
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        value={sel.endSec ?? ''}
                        placeholder="sampai akhir"
                        onChange={(e) =>
                          updateOverlay(effectiveId, sel.id, {
                            endSec:
                              e.target.value === '' ? null : Number(e.target.value),
                          })
                        }
                        className="mt-1 w-full rounded-lg bg-cs-bg border border-cs-border px-2 py-1.5 text-sm text-cs-text"
                      />
                    </label>
                  </div>
                </div>
              )}
            </>
          )
        })()}

      {/* Creative FX: sticker, background, graphics */}
      <Card padding="md" className="space-y-4">
        <h3 className="text-sm font-semibold text-cs-text flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-cs-gold" />
          Creative FX (stiker · latar · grafik)
        </h3>
        <p className="text-[11px] text-cs-text-muted leading-relaxed">
          Semua efek ini ikut terbakar ke hasil export (9:16). Geser posisi di
          preview; pilih animasi di item terpilih.
        </p>

        <div>
          <p className="text-xs font-medium text-cs-text mb-1.5">Stiker popup</p>
          <div className="flex flex-wrap gap-1.5">
            {STICKER_PACK.map((s) => (
              <button
                key={s.emoji}
                type="button"
                title={s.label}
                disabled={!effectiveId}
                onClick={() => {
                  if (!effectiveId) return
                  const item = createOverlay('sticker', s.emoji, {
                    startSec: currentTime,
                    endSec: currentTime + 2.8,
                    x: 78 + Math.random() * 10,
                    y: 18 + Math.random() * 12,
                    animation: 'pop',
                    isEmoji: true,
                    fontSize: 52,
                  })
                  addOverlay(effectiveId, item)
                  setSelectedOverlay(item.id)
                }}
                className="h-10 w-10 rounded-xl border border-cs-border bg-cs-bg text-xl hover:border-cs-gold/50"
              >
                {s.emoji}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-cs-text mb-1.5">Grafik animasi</p>
          <div className="flex flex-wrap gap-1.5">
            {GRAPHIC_TEMPLATES.map((g) => (
              <button
                key={g.id}
                type="button"
                disabled={!effectiveId}
                onClick={() => {
                  if (!effectiveId) return
                  const item = createOverlay('graphic', g.text, {
                    ...g.partial,
                    startSec: currentTime,
                    endSec: currentTime + 3.5,
                    kind: 'graphic',
                  })
                  addOverlay(effectiveId, item)
                  setSelectedOverlay(item.id)
                }}
                className="px-2.5 py-1.5 rounded-lg text-xs border border-cs-border text-cs-text-muted hover:text-cs-text hover:border-cs-gold/40"
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-cs-text mb-1.5">Ganti latar (preview + export)</p>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['original', 'Asli'],
                ['blur', 'Blur'],
                ['dim', 'Gelap'],
                ['vignette', 'Vignette'],
                ['solid', 'Solid'],
              ] as const
            ).map(([mode, label]) => {
              const fx = effectiveId ? getProjectFx(effectiveId) : null
              const active = (timeline?.fx.backgroundMode || fx?.backgroundMode || 'original') === mode
              return (
                <button
                  key={mode}
                  type="button"
                  disabled={!timeline}
                  onClick={() => {
                    if (!timeline || !effectiveId) return
                    const next = updateFx(timeline, {
                      backgroundMode: mode,
                      backgroundColor: mode === 'solid' ? '#1a1030' : '#0B0B12',
                      blurPx: 14,
                    })
                    setTimeline(next)
                    setProjectFx(effectiveId, next.fx)
                    if (videoRef.current) {
                      videoRef.current.style.filter = fxToCssFilter(next.fx)
                    }
                  }}
                  className={[
                    'px-2.5 py-1.5 rounded-lg text-xs border transition-colors',
                    active
                      ? 'bg-cs-gold/15 border-cs-gold/40 text-cs-gold'
                      : 'border-cs-border text-cs-text-muted hover:text-cs-text',
                  ].join(' ')}
                >
                  {label}
                </button>
              )
            })}
          </div>
          <p className="text-[11px] text-cs-text-muted mt-1">
            Blur/dim/vignette diterapkan ke seluruh frame. Solid memberi frame warna di belakang video.
          </p>
        </div>

        {selectedOverlay && (
          <label className="text-xs text-cs-text-muted block">
            Animasi item terpilih
            <select
              className="mt-1 w-full rounded-lg bg-cs-bg border border-cs-border px-2 py-1.5 text-sm text-cs-text"
              value={
                overlays.find((o) => o.id === selectedOverlay)?.animation ?? 'none'
              }
              onChange={(e) =>
                updateOverlay(effectiveId, selectedOverlay, {
                  animation: e.target.value as import('@/types').OverlayAnimation,
                })
              }
            >
              {ANIMATION_OPTIONS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </Card>

      </Card>
    </div>
  )
}
