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
import { useNavigate } from 'react-router-dom'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { SubtitleOverlay } from '@/components/studio/SubtitleOverlay'
import { OverlayLayer } from '@/components/studio/OverlayLayer'
import { TimelinePanel } from '@/components/timeline/TimelinePanel'
import { useProjects } from '@/hooks/useProjects'
import { useHistory } from '@/hooks/useHistory'
import { transcribeFile, cuesToSrt, isWhisperReady } from '@/services/whisper'
import { createOverlay, suggestOverlays } from '@/services/overlays'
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
    setTimelineState,
    getTimelineState,
  } = useProjects()

  const [projectId, setProjectId] = useState(readyProjects[0]?.id ?? '')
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
  const [language, setLanguage] = useState<'id' | 'en' | 'auto'>('id')
  const [selectedOverlay, setSelectedOverlay] = useState<string | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const rafRef = useRef<number>(0)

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
    setCurrentTime(0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project?.id])

  // Keep an up-to-date snapshot for Export (split/trim/delete/move must be rendered)
  useEffect(() => {
    if (timeline && timeline.projectId) setTimelineState(timeline.projectId, timeline)
  }, [timeline, setTimelineState])

  // Sync playhead
  useEffect(() => {
    if (!playing) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      return
    }
    const tick = () => {
      const v = videoRef.current
      if (v) setCurrentTime(v.currentTime)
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
      void v.play()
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
      const cues = await transcribeFile(
        file,
        language === 'auto' ? null : language,
        (p) => setProgress({ ratio: p.ratio, message: p.message }),
      )
      setSubtitleTrack({
        projectId: project.id,
        language: language === 'auto' ? 'auto' : language,
        cues,
        style: track?.style ?? { ...DEFAULT_SUBTITLE_STYLE },
        createdAt: new Date().toISOString(),
      })
      // Refresh timeline text clips
      if (timeline) {
        const next = initTimelineFromProject(
          project.id,
          project.metadata?.durationSec ?? timeline.durationSec,
          project.title,
          cues,
          getOverlays(project.id),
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

  const applyAutoOverlays = () => {
    if (!project || !timeline) return
    const suggested = suggestOverlays(project.title, project.sourceType)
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
            Timeline · split/trim · undo · FX preview · subtitle & overlay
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
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => setPlaying(false)}
              onTimeUpdate={(e) => {
                if (!playing)
                  setCurrentTime((e.target as HTMLVideoElement).currentTime)
              }}
            />
            <div className="absolute inset-0 pointer-events-none">
              <div className="pointer-events-auto absolute inset-0">
                <OverlayLayer
                  items={overlays}
                  currentTime={currentTime}
                  selectedId={selectedOverlay}
                  onSelect={setSelectedOverlay}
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
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <label className="text-xs text-cs-text-muted">
              Ukuran
              <input
                type="range"
                min={14}
                max={40}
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
        )}
      </Card>

      {/* Overlay quick add */}
      <Card padding="md" className="space-y-2">
        <h3 className="text-sm font-semibold text-cs-text">Overlay</h3>
        <div className="flex flex-wrap gap-1">
          {(['title', 'hook', 'watermark', 'sticker'] as const).map((kind) => (
            <Button
              key={kind}
              variant="ghost"
              size="sm"
              onClick={() => {
                if (!effectiveId) return
                const item = createOverlay(
                  kind,
                  kind === 'watermark'
                    ? 'CLIPPER STUDIO'
                    : kind === 'sticker'
                      ? '🔥'
                      : kind === 'hook'
                        ? 'Hook pembuka'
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
        {selectedOverlay &&
          overlays.find((o) => o.id === selectedOverlay) && (
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-cs-border">
              {(['x', 'y'] as const).map((axis) => (
                <label key={axis} className="text-xs text-cs-text-muted">
                  {axis.toUpperCase()} %
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={overlays.find((o) => o.id === selectedOverlay)![axis]}
                    onChange={(e) =>
                      updateOverlay(effectiveId, selectedOverlay, {
                        [axis]: Number(e.target.value),
                      })
                    }
                    className="w-full accent-cs-gold mt-1"
                  />
                </label>
              ))}
            </div>
          )}
      </Card>
    </div>
  )
}
