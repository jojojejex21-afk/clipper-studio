import { useEffect, useState } from 'react'
import {
  Download,
  Loader2,
  Film,
  AlertTriangle,
  MonitorPlay,
  Zap,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { VIDEO_TEMPLATES, type VideoTemplate } from '@/services/videoTemplates'
import { HOOK_PRESETS, SUBTITLE_PRESETS } from '@/lib/styles'
import { createHook, suggestHooks } from '@/services/overlays'
import { KineticPanel } from '@/components/studio/KineticPanel'
import { loadState, saveState } from '@/services/persist'
import { DEFAULT_KINETIC, type KineticSettings, type KineticRender } from '@/services/kineticStyle'
import { useProjects } from '@/hooks/useProjects'
import {
  buildExportPlan,
  exportComposition,
  PRESETS_9_16,
  type ResKey,
  type ExportProgress,
} from '@/services/exportVideo'
import { DEFAULT_SUBTITLE_STYLE } from '@/types'
import { formatBytes, formatDuration, trimSegments } from '@/services/ffmpeg'

export function ExportPage() {
  const navigate = useNavigate()
  const { readyProjects, getFile, getSubtitleTrack, getOverlays, getProjectFx, getTimelineState, updateSubtitleStyle, setOverlays } = useProjects()

  const [projectId, setProjectId] = useState(readyProjects[0]?.id ?? '')
  const project =
    readyProjects.find((p) => p.id === projectId) ?? readyProjects[0]

  const [res, setRes] = useState<ResKey>('720p')
  const [fps, setFps] = useState(30)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<ExportProgress | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [resultUrl, setResultUrl] = useState<string | null>(null)
  const [resultSize, setResultSize] = useState(0)
  const [resultExt, setResultExt] = useState<'webm' | 'mp4'>('webm')

  const preset = PRESETS_9_16[res]
  const [kinetic, setKinetic] = useState<KineticSettings>(DEFAULT_KINETIC)
  const pid = project?.id

  // Bring back the last result and style settings (survives refresh)
  useEffect(() => {
    setResultUrl(null)
    setProgress(null)
    setKinetic(DEFAULT_KINETIC)
    if (!pid) return
    let alive = true
    let url = ''
    void loadState<KineticSettings>(`kinetic_${pid}`).then((k) => {
      if (alive && k) setKinetic(k)
    })
    void loadState<{ blob: Blob; ext: 'webm' | 'mp4' }>(`result_${pid}`).then((r) => {
      if (!alive || !r) return
      url = URL.createObjectURL(r.blob)
      setResultUrl(url)
      setResultSize(r.blob.size)
      setResultExt(r.ext)
    })
    return () => {
      alive = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [pid])

  const changeKinetic = (k: KineticSettings) => {
    setKinetic(k)
    if (pid) void saveState(`kinetic_${pid}`, k)
  }

  const plan = project
    ? buildExportPlan({
        timeline: getTimelineState(project.id) ?? null,
        cues: getSubtitleTrack(project.id)?.cues ?? [],
        overlays: [],
        sourceDurationSec: project.metadata?.durationSec ?? 0,
      })
    : null

  const applyTemplate = (tpl: VideoTemplate) => {
    if (!project) return
    const sub = SUBTITLE_PRESETS.find((p) => p.id === tpl.subtitle)
    const hookStyle = HOOK_PRESETS.find((p) => p.id === tpl.hook)
    const cues = getSubtitleTrack(project.id)?.cues ?? []
    if (sub) {
      updateSubtitleStyle(project.id, {
        ...sub.style,
        ...(tpl.highlight ? { highlightColor: tpl.highlight } : {}),
      })
    }
    const start = Math.min(
      ...(getTimelineState(project.id)?.clips
        .filter((c) => c.sourceType === 'video')
        .map((c) => c.startSec) ?? [0]),
    )
    const others = getOverlays(project.id).filter((o) => o.kind !== 'hook')
    // Glow Tech has its own opening card instead of a hook
    const hook = createHook(suggestHooks(cues, project.title)[0], Number.isFinite(start) ? start : 0)
    setOverlays(project.id, tpl.hook ? [...others, { ...hook, ...hookStyle?.style }] : others)
    changeKinetic({
      ...kinetic,
      enabled: true,
      cta: tpl.cta,
      intro: tpl.intro,
      link: tpl.link,
      beforeAfter: tpl.beforeAfter,
    })
    setError(cues.length ? null : 'Buat subtitle dulu di Editor, lalu pilih template lagi.')
  }

  const runExport = async () => {
    if (!project) return
    const file = getFile(project.id)
    if (!file) {
      setError('File sumber tidak ada di memori. Unggah ulang di menu Video.')
      return
    }

    if (resultUrl) {
      URL.revokeObjectURL(resultUrl)
      setResultUrl(null)
    }

    setBusy(true)
    setError(null)
    setProgress({ phase: 'prepare', ratio: 0, message: 'Mulai…' })

    try {
      const track = getSubtitleTrack(project.id)
      const overlays = getOverlays(project.id)
      let look: KineticRender | undefined
      if (kinetic.enabled) {
        look = {
          cta: kinetic.cta.trim(),
          intro: kinetic.intro?.trim(),
          link: kinetic.link?.trim(),
          beforeAfter: kinetic.beforeAfter,
          photos: await Promise.all(
            kinetic.photos.map(async (p) => ({
              startSec: p.startSec,
              durSec: p.durSec,
              image: await createImageBitmap(p.blob),
            })),
          ),
        }
      }
      const blob = await exportComposition({
        kinetic: look,
        file,
        settings: {
          width: preset.width,
          height: preset.height,
          fps,
          startSec: 0,
          maxDurationSec: null,
        },
        cues: track?.cues ?? [],
        style: track?.style ?? DEFAULT_SUBTITLE_STYLE,
        overlays,
        fx: getProjectFx(project.id),
        timeline: getTimelineState(project.id) ?? null,
        onProgress: setProgress,
      })
      const url = URL.createObjectURL(blob)
      setResultUrl(url)
      setResultSize(blob.size)
      setResultExt('webm')
      void saveState(`result_${project.id}`, { blob, ext: 'webm' })
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        setError('Export dibatalkan.')
      } else {
        setError(e instanceof Error ? e.message : 'Export gagal')
      }
    } finally {
      setBusy(false)
    }
  }

  /** Instant cut: copies the video stream (no subtitles/overlays/FX). */
  const runQuickCut = async () => {
    if (!project) return
    const file = getFile(project.id)
    if (!file) {
      setError('File sumber tidak ada di memori. Unggah ulang di menu Video.')
      return
    }
    if (resultUrl) {
      URL.revokeObjectURL(resultUrl)
      setResultUrl(null)
    }
    setBusy(true)
    setError(null)
    setProgress({ phase: 'prepare', ratio: 0, message: 'Menyiapkan…' })
    try {
      const plan = buildExportPlan({
        timeline: getTimelineState(project.id) ?? null,
        cues: [],
        overlays: [],
        sourceDurationSec: project.metadata?.durationSec ?? 0,
      })
      const blob = await trimSegments(
        file,
        plan.segments.map((g) => ({ startSec: g.offsetSec, durationSec: g.durationSec })),
        (p) =>
          setProgress({
            phase: 'render',
            ratio: p.ratio,
            message: p.message ?? 'Memotong…',
          }),
      )
      setResultUrl(URL.createObjectURL(blob))
      setResultSize(blob.size)
      setResultExt('mp4')
      void saveState(`result_${project.id}`, { blob, ext: 'mp4' })
      setProgress({ phase: 'done', ratio: 1, message: 'Selesai' })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Potong cepat gagal')
    } finally {
      setBusy(false)
    }
  }

  const download = () => {
    if (!resultUrl || !project) return
    const a = document.createElement('a')
    a.href = resultUrl
    a.download =
      resultExt === 'mp4' ? `${project.title}-cepat.mp4` : `${project.title}-9x16.webm`
    a.click()
  }

  if (readyProjects.length === 0) {
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-cs-text flex items-center gap-2">
          <Download className="h-5 w-5 text-cs-gold" />
          Export
        </h2>
        <Card padding="lg" className="text-center space-y-3">
          <Film className="h-10 w-10 text-cs-text-dim mx-auto" />
          <p className="text-sm text-cs-text-muted">
            Belum ada video. Unggah video dulu.
          </p>
          <Button variant="primary" onClick={() => navigate('/import')}>
            Unggah video
          </Button>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-cs-text flex items-center gap-2">
          <Download className="h-5 w-5 text-cs-gold" />
          Simpan Video
        </h2>
        <p className="text-sm text-cs-text-muted mt-0.5">
          Pilih template, tekan tombol, lalu unduh. Layar jangan dimatikan.
        </p>
      </div>

      <Card padding="md" className="space-y-4">
        <label className="block">
          <span className="text-xs text-cs-text-muted">Proyek</span>
          <select
            className="mt-1 w-full rounded-xl bg-cs-bg border border-cs-border px-3 py-2.5 text-sm text-cs-text"
            value={project?.id ?? ''}
            onChange={(e) => setProjectId(e.target.value)}
            disabled={busy}
          >
            {readyProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
                {p.metadata
                  ? ` (${formatDuration(p.metadata.durationSec)})`
                  : ''}
              </option>
            ))}
          </select>
        </label>

        <div>
          <span className="text-xs text-cs-text-muted">Resolusi 9:16</span>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {(Object.keys(PRESETS_9_16) as ResKey[]).map((k) => (
              <button
                key={k}
                type="button"
                disabled={busy}
                onClick={() => setRes(k)}
                className={[
                  'px-3 py-1.5 rounded-lg text-xs font-medium border',
                  res === k
                    ? 'bg-cs-gold/15 border-cs-gold/40 text-cs-gold'
                    : 'border-cs-border text-cs-text-muted',
                ].join(' ')}
              >
                {PRESETS_9_16[k].label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="text-xs text-cs-text-muted">FPS</span>
          <div className="mt-1.5 flex gap-2">
            {[24, 30, 60].map((f) => (
              <button
                key={f}
                type="button"
                disabled={busy}
                onClick={() => setFps(f)}
                className={[
                  'px-3 py-1.5 rounded-lg text-xs font-medium border',
                  fps === f
                    ? 'bg-cs-purple/15 border-cs-purple/40 text-cs-purple'
                    : 'border-cs-border text-cs-text-muted',
                ].join(' ')}
              >
                {f} fps
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <Badge variant="muted">
            Subtitle: {getSubtitleTrack(project?.id ?? '')?.cues.length ?? 0} cue
          </Badge>
          <Badge variant="muted">
            Overlay: {getOverlays(project?.id ?? '').length}
          </Badge>
        </div>

        <div>
          <span className="text-xs text-cs-text-muted">Template video</span>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {VIDEO_TEMPLATES.map((tpl) => (
              <Button key={tpl.id} variant="outline" disabled={busy || !project}
                onClick={() => applyTemplate(tpl)}>
                {tpl.label}
              </Button>
            ))}
          </div>
        </div>

        <KineticPanel
          value={kinetic}
          onChange={changeKinetic}
          cues={plan?.cues ?? []}
          totalSec={plan?.totalSec ?? 0}
          disabled={busy}
        />

        <Button
          variant="primary"
          size="lg"
          fullWidth
          disabled={busy || !project}
          leftIcon={
            busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <MonitorPlay className="h-4 w-4" />
            )
          }
          onClick={runExport}
        >
          {busy ? 'Memproses…' : 'Buat video'}
        </Button>

        <Button
          variant="outline"
          fullWidth
          disabled={busy || !project}
          leftIcon={<Zap className="h-4 w-4" />}
          onClick={runQuickCut}
        >
          Potong cepat (instan, tanpa subtitle/overlay)
        </Button>
        <p className="text-[11px] text-cs-text-dim -mt-1">
          Potong cepat hanya menyalin video sesuai potongan di timeline, jadi selesai
          dalam hitungan detik. Hasilnya MP4 tanpa subtitle, hook, atau efek, dan
          awal klip bisa mundur beberapa detik ke keyframe terdekat. Export dengan
          subtitle berjalan sepanjang durasi klip.
        </p>

        {progress && (
          <div>
            <div className="h-1.5 rounded-full bg-cs-bg overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cs-gold to-cs-purple transition-all"
                style={{ width: `${Math.round(progress.ratio * 100)}%` }}
              />
            </div>
            <p className="text-[11px] text-cs-text-muted mt-1">
              {progress.message}
            </p>
          </div>
        )}

        {error && (
          <div className="flex gap-2 text-sm text-cs-warning">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            {error}
          </div>
        )}
      </Card>

      {resultUrl && (
        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-cs-text">Hasil export</h3>
            <Badge variant="success">{formatBytes(resultSize)}</Badge>
          </div>
          <video
            src={resultUrl}
            controls
            playsInline
            className="w-full max-h-[480px] rounded-xl bg-black mx-auto"
            style={{ aspectRatio: '9/16', maxWidth: 360 }}
          />
          <Button
            variant="primary"
            fullWidth
            leftIcon={<Download className="h-4 w-4" />}
            onClick={download}
          >
            Unduh ke perangkat (.{resultExt})
          </Button>
        </Card>
      )}
    </div>
  )
}
