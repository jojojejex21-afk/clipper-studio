import { useMemo, useRef, useState } from 'react'
import {
  Scissors,
  Loader2,
  Sparkles,
  AlertTriangle,
  Info,
  Film,
  ClipboardList,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { ClipCandidateCard } from '@/components/autoclip/ClipCandidateCard'
import { ClipPreview } from '@/components/autoclip/ClipPreview'
import { EnergySparkline } from '@/components/autoclip/EnergySparkline'
import { useProjects } from '@/hooks/useProjects'
import { useFFmpeg } from '@/hooks/useFFmpeg'
import { analyzeMoments } from '@/services/momentEngine'
import { transcribeFile } from '@/services/whisper'
import {
  buildHookOverlay,
  buildOpusOverlays,
  pickHookText,
} from '@/services/opusStyleClip'
import { resolveSubtitleStyle } from '@/lib/styles'
import { ManualClipPanel } from '@/components/autoclip/ManualClipPanel'
import { EnhancePanel } from '@/components/autoclip/EnhancePanel'
import { BatchPipelinePanel } from '@/components/batch/BatchPipelinePanel'
import { parseBrief } from '@/services/briefParser'
import { loadBrief } from '@/services/briefStore'
import { focusRange, initTimelineFromProject } from '@/services/timeline'
import type {
  AnalysisProgress,
  OverlayItem,
  ClipCandidate,
  ClipDurationPreset,
} from '@/types'
import { formatDuration } from '@/services/ffmpeg'
import { exportOpusStyleClip } from '@/services/opusStyleClip'

const PRESETS: { value: ClipDurationPreset; label: string }[] = [
  { value: 30, label: '30 dtk' },
  { value: 45, label: '45 dtk' },
  { value: 60, label: '60 dtk' },
  { value: 90, label: '90 dtk' },
  { value: 'auto', label: 'Otomatis' },
]

/** Smallest preset that satisfies the brief's minimum length. */
function presetFromBrief(minSec: number | null): ClipDurationPreset | null {
  if (!minSec) return null
  const opts: ClipDurationPreset[] = [30, 45, 60, 90]
  return opts.find((o) => typeof o === 'number' && o >= minSec) ?? 90
}

/** Clip-local overlay times (0-based) → source-video times for preview/editor. */
function toSourceTime(list: OverlayItem[], clip: ClipCandidate): OverlayItem[] {
  return list.map((o) => ({
    ...o,
    startSec: clip.startSec + o.startSec,
    endSec: clip.startSec + (o.endSec ?? clip.durationSec),
  }))
}

export function AutoClipPage() {
  const navigate = useNavigate()
  const {
    readyProjects,
    getFile,
    getAnalysis,
    setAnalysis,
    setProcessedBlob,
    update,
    getSubtitleTrack,
    setSubtitleTrack,
    getOverlays,
    setOverlays,
    setTimelineState,
    getClipPreps,
    setClipPrep,
  } = useProjects()
  const { loadState, load, runTrim } = useFFmpeg()

  const [projectId, setProjectId] = useState<string>(
    readyProjects[0]?.id ?? '',
  )
  const brief = useMemo(() => {
    const t = loadBrief().text
    return t.trim() ? parseBrief(t) : null
  }, [])
  const [preset, setPreset] = useState<ClipDurationPreset>(
    () => presetFromBrief(brief?.minDurationSec ?? null) ?? 60,
  )
  const [autoSubtitle, setAutoSubtitle] = useState(true)
  const [autoHook, setAutoHook] = useState(true)
  const [opusProgress, setOpusProgress] = useState<string | null>(null)
  const [enableScene, setEnableScene] = useState(false)
  /** Total audio seconds to sample (spread across long videos) */
  const [maxAnalysisSec, setMaxAnalysisSec] = useState(150)
  const [enhanceRange, setEnhanceRange] = useState<{ start: number; end: number } | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [progress, setProgress] = useState<AnalysisProgress | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [exportingId, setExportingId] = useState<string | null>(null)
  const [previewClip, setPreviewClip] = useState<ClipCandidate | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const [viewingId, setViewingId] = useState<string | null>(null)
  const [prepStatus, setPrepStatus] = useState<
    Record<string, { state: 'running' | 'error'; message: string }>
  >({})
  // Whisper can only do one job at a time: queue the clips
  const prepChain = useRef<Promise<void>>(Promise.resolve())
  const prepCancel = useRef(false)
  const videoRef = useRef<HTMLVideoElement>(null)

  const project = readyProjects.find((p) => p.id === projectId) ?? readyProjects[0]
  const effectiveId = project?.id ?? ''
  const analysis = effectiveId ? getAnalysis(effectiveId) : undefined

  const preps = effectiveId ? getClipPreps(effectiveId) : {}
  const briefLang: 'id' | 'en' =
    brief?.language && /ingg|english/i.test(brief.language) ? 'en' : 'id'

  /** Transcribe one candidate, build its hook, and cache both. */
  const prepareClip = (clip: ClipCandidate) => {
    if (!project) return
    const file = getFile(project.id)
    if (!file) {
      setError('File sumber tidak tersedia. Unggah ulang di Import.')
      return
    }
    const pid = project.id
    setPrepStatus((st) => ({
      ...st,
      [clip.id]: { state: 'running', message: 'Menunggu antrean…' },
    }))
    prepChain.current = prepChain.current.then(async () => {
      if (prepCancel.current) {
        setPrepStatus((st) => {
          const n = { ...st }
          delete n[clip.id]
          return n
        })
        return
      }
      if (getClipPreps(pid)[clip.id]) return
      try {
        const cues = await transcribeFile(
          file,
          briefLang,
          (p) =>
            setPrepStatus((st) => ({
              ...st,
              [clip.id]: { state: 'running', message: p.message },
            })),
          { startSec: clip.startSec, maxSec: Math.min(clip.durationSec, 180) },
        )
        const hook = pickHookText(cues, clip.durationSec)
        // Merge into the project's subtitle track (replacing this clip's range)
        const track = getSubtitleTrack(pid)
        const kept = (track?.cues ?? []).filter(
          (c) => c.endSec <= clip.startSec || c.startSec >= clip.endSec,
        )
        setSubtitleTrack({
          projectId: pid,
          language: briefLang,
          cues: [...kept, ...cues].sort((a, b) => a.startSec - b.startSec),
          style: track?.style ?? resolveSubtitleStyle(),
          createdAt: new Date().toISOString(),
        })
        setClipPrep(pid, {
          clipId: clip.id,
          cues,
          hook,
          preparedAt: new Date().toISOString(),
        })
        setPrepStatus((st) => {
          const n = { ...st }
          delete n[clip.id]
          return n
        })
      } catch (e) {
        setPrepStatus((st) => ({
          ...st,
          [clip.id]: {
            state: 'error',
            message: e instanceof Error ? e.message : 'Gagal menyiapkan klip',
          },
        }))
      }
    })
  }

  const markers = useMemo(
    () => analysis?.candidates.map((c) => c.startSec) ?? [],
    [analysis],
  )

  const runAnalysis = async () => {
    if (!project?.metadata) {
      setError('Pilih proyek yang punya file lokal dan metadata.')
      return
    }
    const file = getFile(project.id)
    if (!file) {
      setError(
        'File tidak ada di memori (mungkin setelah refresh). Unggah ulang di Import.',
      )
      return
    }

    abortRef.current?.abort()
    const ac = new AbortController()
    abortRef.current = ac

    setAnalyzing(true)
    setError(null)
    setProgress({ phase: 'audio', ratio: 0, message: 'Memulai…' })
    setPreviewClip(null)

    try {
      // First-time FFmpeg.wasm download can take 20–60s — show explicit status
      if (loadState !== 'ready') {
        setProgress({
          phase: 'audio',
          ratio: 0.02,
          message: 'Memuat FFmpeg.wasm (sekali unduh ~25MB, lalu cache)…',
        })
        await load()
      }
      const result = await analyzeMoments(
        project.id,
        file,
        project.metadata.durationSec,
        {
          targetDuration: preset,
          maxClips: 8,
          enableScene,
          maxAnalysisSec,
          signal: ac.signal,
          onProgress: setProgress,
        },
      )
      setAnalysis(result)
      setViewingId(null)
      prepCancel.current = false
      // Get the best clips ready (subtitle + hook) without being asked
      result.candidates.slice(0, 3).forEach(prepareClip)
      if (!result.candidates.length) {
        setError(
          'Tidak ditemukan kandidat klip. Coba durasi lain atau video dengan lebih banyak variasi audio.',
        )
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        setError('Analisis dibatalkan.')
      } else {
        setError(e instanceof Error ? e.message : 'Analisis gagal')
      }
    } finally {
      setAnalyzing(false)
      setProgress(null)
    }
  }

  const openInEditor = (clip: ClipCandidate) => {
    if (!project?.metadata) return
    const prep = getClipPreps(project.id)[clip.id]
    if (prep) {
      // Use this clip's own hook, placed at its start
      setOverlays(project.id, [
        ...getOverlays(project.id).filter((o) => o.kind !== 'hook'),
        toSourceTime([buildHookOverlay(prep.hook, clip.durationSec)], clip)[0],
      ])
    }
    const base = initTimelineFromProject(
      project.id,
      project.metadata.durationSec,
      project.title,
      getSubtitleTrack(project.id)?.cues ?? [],
      getOverlays(project.id),
    )
    setTimelineState(project.id, focusRange(base, clip.startSec, clip.endSec))
    navigate('/editor', {
      state: {
        projectId: project.id,
        // Already prepared clips keep their subtitles; no need to transcribe again
        autoSubtitle: autoSubtitle && !prep,
        language: briefLang,
      },
    })
  }

  const handleExport = async (clip: ClipCandidate) => {
    if (!project) return
    const file = getFile(project.id)
    if (!file) {
      setError('File sumber tidak tersedia. Unggah ulang di Import.')
      return
    }
    setExportingId(clip.id)
    setError(null)
    setOpusProgress(null)
    update(project.id, { status: 'processing' })
    try {
      if (autoSubtitle || autoHook) {
        const { blob } = await exportOpusStyleClip({
          file,
          startSec: clip.startSec,
          endSec: clip.endSec,
          projectTitle: project.title,
          autoSubtitle,
          autoHook,
          language: 'indonesian',
          resolution: '720p',
          prepared: getClipPreps(project.id)[clip.id]
            ? {
                cues: getClipPreps(project.id)[clip.id].cues,
                hook: getClipPreps(project.id)[clip.id].hook,
              }
            : undefined,
          onProgress: (msg) => setOpusProgress(msg),
        })
        setProcessedBlob(project.id, blob)
        const a = document.createElement('a')
        a.href = URL.createObjectURL(blob)
        a.download = `${project.title}-clip-${Math.round(clip.startSec)}s-opus.webm`
        a.click()
        URL.revokeObjectURL(a.href)
      } else {
        if (loadState !== 'ready') await load()
        const blob = await runTrim(file, clip.startSec, clip.durationSec)
        setProcessedBlob(project.id, blob)
        const a = document.createElement('a')
        a.href = URL.createObjectURL(blob)
        a.download = `${project.title}-clip-${Math.round(clip.startSec)}s.mp4`
        a.click()
        URL.revokeObjectURL(a.href)
      }
      update(project.id, { status: 'exported' })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memotong klip')
      update(project.id, { status: 'error' })
    } finally {
      setExportingId(null)
      setOpusProgress(null)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-cs-text flex items-center gap-2">
          <Scissors className="h-5 w-5 text-cs-gold" />
          AI Auto Clipper
        </h2>
        <p className="text-sm text-cs-text-muted mt-0.5">
          Deteksi momen lokal · energi audio + perubahan adegan · tanpa API
          berbayar
        </p>
      </div>

      <Card padding="md" className="border-cs-gold/20">
        <div className="flex items-start gap-2">
          <Info className="h-4 w-4 text-cs-gold shrink-0 mt-0.5" />
          <p className="text-xs text-cs-text-muted leading-relaxed">
            Skor &quot;potensi viral&quot; hanyalah{' '}
            <strong className="text-cs-text">rekomendasi heuristik</strong>,
            bukan jaminan FYP. Mesin menganalisis volume suara dan (opsional)
            perbedaan frame di perangkat Anda — tidak ada model cloud.
          </p>
        </div>
      </Card>

      {brief && (
        <Card padding="md" className="border-cs-gold/30">
          <div className="flex items-start gap-2">
            <ClipboardList className="h-4 w-4 text-cs-gold shrink-0 mt-0.5" />
            <div className="text-xs text-cs-text-muted leading-relaxed space-y-1">
              <p className="text-cs-text font-medium">Mengikuti brief kampanye</p>
              {brief.minDurationSec && (
                <p>Durasi klip dipilih agar cukup sampai detik {brief.minDurationSec}.</p>
              )}
              {brief.segments
                .filter((x) => x.mustKeep)
                .map((x) => (
                  <p key={x.fromSec}>
                    Detik {x.fromSec}–{x.toSec} jangan di-cut.
                  </p>
                ))}
              <button
                type="button"
                className="text-cs-gold underline"
                onClick={() => navigate('/brief')}
              >
                Lihat atau ubah brief
              </button>
            </div>
          </div>
        </Card>
      )}

      {readyProjects.length === 0 ? (
        <Card padding="lg" className="text-center space-y-3">
          <Film className="h-10 w-10 text-cs-text-dim mx-auto" />
          <p className="text-sm text-cs-text-muted">
            Belum ada video siap analisis. Unggah file di Import (atau lampirkan
            file ke proyek YouTube).
          </p>
          <Button variant="primary" onClick={() => navigate('/import')}>
            Ke halaman Import
          </Button>
        </Card>
      ) : (
        <>

          {project?.metadata && (
            <ManualClipPanel
              durationSec={project.metadata.durationSec}
              busy={analyzing || !!exportingId}
              onPreview={(startSec, endSec) => {
                setEnhanceRange({ start: startSec, end: endSec })
                setPreviewClip({
                  id: `manual_preview`,
                  projectId: project.id,
                  startSec,
                  endSec,
                  durationSec: endSec - startSec,
                  score: 1,
                  reasons: ['balanced'],
                  label: 'Klip manual',
                  viralHint: 0,
                })
                const el = videoRef.current
                if (el && project.previewUrl) {
                  el.currentTime = startSec
                  void el.play().catch(() => undefined)
                  const onTime = () => {
                    if (el.currentTime >= endSec - 0.05) {
                      el.pause()
                      el.removeEventListener('timeupdate', onTime)
                    }
                  }
                  el.addEventListener('timeupdate', onTime)
                }
              }}
              onExport={async (startSec, endSec) => {
                setEnhanceRange({ start: startSec, end: endSec })
                const file = getFile(project.id)
                if (!file) {
                  setError('File tidak tersedia. Unggah ulang di Import.')
                  return
                }
                setError(null)
                setExportingId('__manual__')
                setOpusProgress(null)
                try {
                  if (autoSubtitle || autoHook) {
                    const { blob } = await exportOpusStyleClip({
                      file,
                      startSec,
                      endSec,
                      projectTitle: project.title,
                      autoSubtitle,
                      autoHook,
                      language: 'indonesian',
                      onProgress: (msg) => setOpusProgress(msg),
                    })
                    const a = document.createElement('a')
                    a.href = URL.createObjectURL(blob)
                    a.download = `${project.title}-manual-${Math.round(startSec)}s-opus.webm`
                    a.click()
                    URL.revokeObjectURL(a.href)
                  } else {
                    if (loadState !== 'ready') await load()
                    const blob = await runTrim(file, startSec, endSec - startSec)
                    const a = document.createElement('a')
                    a.href = URL.createObjectURL(blob)
                    a.download = `${project.title}-manual-${Math.round(startSec)}s-${Math.round(endSec)}s.mp4`
                    a.click()
                    URL.revokeObjectURL(a.href)
                  }
                } catch (e) {
                  setError(e instanceof Error ? e.message : 'Export manual gagal')
                } finally {
                  setExportingId(null)
                  setOpusProgress(null)
                }
              }}
            />
          )}

          {project && enhanceRange && getFile(project.id) && (
            <EnhancePanel
              mainFile={getFile(project.id)!}
              projectTitle={project.title}
              rangeStartSec={enhanceRange.start}
              rangeEndSec={enhanceRange.end}
              disabled={analyzing || !!exportingId}
            />
          )}


          <Card padding="md" className="space-y-4">
            <label className="block">
              <span className="text-xs font-medium text-cs-text-muted">
                Sumber video
              </span>
              <select
                className="mt-1 w-full rounded-xl bg-cs-bg border border-cs-border px-3 py-2.5 text-sm text-cs-text"
                value={effectiveId}
                onChange={(e) => setProjectId(e.target.value)}
                disabled={analyzing}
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
              <span className="text-xs font-medium text-cs-text-muted">
                Target durasi klip
              </span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {PRESETS.map((p) => (
                  <button
                    key={String(p.value)}
                    type="button"
                    disabled={analyzing}
                    onClick={() => setPreset(p.value)}
                    className={[
                      'px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                      preset === p.value
                        ? 'bg-cs-gold/15 border-cs-gold/40 text-cs-gold'
                        : 'bg-cs-bg border-cs-border text-cs-text-muted hover:text-cs-text',
                    ].join(' ')}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            
            <div>
              <span className="text-xs font-medium text-cs-text-muted">
                Kedalaman analisis (video panjang)
              </span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {([
                  [90, 'Cepat'],
                  [150, 'Seimbang'],
                  [240, 'Teliti'],
                ] as const).map(([sec, label]) => (
                  <button
                    key={sec}
                    type="button"
                    disabled={analyzing}
                    onClick={() => setMaxAnalysisSec(sec)}
                    className={[
                      'px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                      maxAnalysisSec === sec
                        ? 'bg-cs-purple/15 border-cs-purple/40 text-cs-purple'
                        : 'bg-cs-bg border-cs-border text-cs-text-muted hover:text-cs-text',
                    ].join(' ')}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {project?.metadata && project.metadata.durationSec > 180 && (
                <p className="text-[11px] text-cs-text-dim mt-1.5 leading-relaxed">
                  Video ~{Math.round(project.metadata.durationSec / 60)} menit:
                  sistem memindai <strong className="text-cs-text">banyak titik singkat
                  di sepanjang video</strong> (bukan 1 jam penuh), lalu mengusulkan
                  beberapa klip berpotensi tinggi. Matikan analisis adegan agar lebih cepat.
                  Skor viral = heuristik, bukan jaminan FYP.
                </p>
              )}
            </div>

<label className="flex items-center justify-between gap-3 py-1">
              <span className="text-sm text-cs-text">
                Analisis perubahan adegan (lebih lambat)
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={enableScene}
                disabled={analyzing}
                onClick={() => setEnableScene((v) => !v)}
                className={[
                  'relative h-6 w-11 rounded-full transition-colors',
                  enableScene ? 'bg-cs-gold' : 'bg-cs-border',
                ].join(' ')}
              >
                <span
                  className={[
                    'absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform',
                    enableScene ? 'translate-x-5' : 'translate-x-0',
                  ].join(' ')}
                />
              </button>
            </label>

            <div className="rounded-xl border border-cs-gold/25 bg-cs-gold/5 px-3 py-2.5 space-y-2">
              <p className="text-xs font-medium text-cs-gold">
                Mode Opus-style (Fase A)
              </p>
              <label className="flex items-center justify-between gap-3 py-0.5">
                <span className="text-sm text-cs-text">
                  Auto subtitle saat export klip
                </span>
                <input
                  type="checkbox"
                  checked={autoSubtitle}
                  onChange={(e) => setAutoSubtitle(e.target.checked)}
                  className="accent-cs-gold h-4 w-4"
                />
              </label>
              <label className="flex items-center justify-between gap-3 py-0.5">
                <span className="text-sm text-cs-text">
                  Auto hook teks di awal klip
                </span>
                <input
                  type="checkbox"
                  checked={autoHook}
                  onChange={(e) => setAutoHook(e.target.checked)}
                  className="accent-cs-gold h-4 w-4"
                />
              </label>
              <p className="text-[11px] text-cs-text-muted leading-relaxed">
                Jika aktif, tombol Export pada kandidat akan transkrip cuplikan
                (Whisper), tempel subtitle + hook, lalu render 9:16 — mirip alur
                Opus, tetap di browser.
              </p>
            </div>

            {opusProgress && (
              <div className="flex items-center gap-2 text-xs text-cs-gold">
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                <span>{opusProgress}</span>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                disabled={analyzing || !project}
                leftIcon={
                  analyzing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )
                }
                onClick={runAnalysis}
              >
                {analyzing ? 'Menganalisis…' : 'Analisis momen'}
              </Button>
              {analyzing && (
                <Button
                  variant="ghost"
                  onClick={() => abortRef.current?.abort()}
                >
                  Batalkan
                </Button>
              )}
            </div>

            {progress && (
              <div>
                <div className="h-1.5 rounded-full bg-cs-bg overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cs-gold to-cs-purple transition-all"
                    style={{ width: `${Math.round(progress.ratio * 100)}%` }}
                  />
                </div>
                <p className="text-[11px] text-cs-text-muted mt-1">
                  {progress.message} · {Math.round(progress.ratio * 100)}%
                </p>
              </div>
            )}
          </Card>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-cs-warning/30 bg-cs-warning/10 px-3 py-2.5 text-sm text-cs-warning">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {project?.previewUrl && (
            <Card padding="none" className="overflow-hidden">
              <video
                ref={videoRef}
                src={project.previewUrl}
                controls
                playsInline
                className="w-full max-h-[320px] bg-black"
              />
              {previewClip && (
                <div className="px-3 py-2 border-t border-cs-border text-xs text-cs-text-muted">
                  Preview klip:{' '}
                  <span className="text-cs-gold font-mono">
                    {formatDuration(previewClip.startSec)} –{' '}
                    {formatDuration(previewClip.endSec)}
                  </span>
                </div>
              )}
            </Card>
          )}

          {analysis && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-cs-text">
                  Energi audio
                </h3>
                <Badge variant="muted">
                  {analysis.candidates.length} kandidat
                </Badge>
              </div>
              <EnergySparkline
                data={analysis.energySeries}
                markerStarts={markers}
                hopSec={1 / analysis.sampleRateHz}
                durationSec={analysis.durationSec}
              />
            </section>
          )}

          
          {analysis && analysis.candidates.length > 1 && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={!!exportingId || analyzing}
                leftIcon={
                  exportingId === '__batch__' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Scissors className="h-4 w-4" />
                  )
                }
                onClick={async () => {
                  if (!project) return
                  const file = getFile(project.id)
                  if (!file) {
                    setError('File tidak tersedia. Unggah ulang di Import.')
                    return
                  }
                  setExportingId('__batch__')
                  setError(null)
                  try {
                    if (loadState !== 'ready') await load()
                    for (const c of analysis.candidates) {
                      const blob = await runTrim(file, c.startSec, c.durationSec)
                      const a = document.createElement('a')
                      a.href = URL.createObjectURL(blob)
                      a.download = `${project.title}-clip-${Math.round(c.startSec)}s.mp4`
                      a.click()
                      URL.revokeObjectURL(a.href)
                      // small gap so browser allows multiple downloads
                      await new Promise((r) => setTimeout(r, 400))
                    }
                  } catch (e) {
                    setError(e instanceof Error ? e.message : 'Batch potong gagal')
                  } finally {
                    setExportingId(null)
                  }
                }}
              >
                Potong semua kandidat ({analysis.candidates.length})
              </Button>
            </div>
          )}


          {analysis && analysis.candidates.length > 0 && project && (
            <BatchPipelinePanel
              projectTitle={project.title}
              file={getFile(project.id) ?? null}
              candidates={analysis.candidates}
              runTrim={runTrim}
              loadFfmpeg={load}
              ffmpegReady={loadState === 'ready'}
              disabled={analyzing || !!exportingId}
              autoSubtitle={autoSubtitle}
              autoHook={autoHook}
            />
          )}

{analysis && analysis.candidates.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-sm font-semibold text-cs-text">
                Kandidat klip
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {analysis.candidates.map((c) => {
                  const prep = preps[c.id]
                  const st = prepStatus[c.id]
                  const viewing = viewingId === c.id
                  const track = project ? getSubtitleTrack(project.id) : undefined
                  return (
                    <div key={c.id} className={viewing ? 'sm:col-span-2' : ''}>
                      <ClipCandidateCard
                        clip={c}
                        busy={exportingId === c.id}
                        prep={
                          prep
                            ? { state: 'done' }
                            : st
                              ? { state: st.state, message: st.message }
                              : { state: 'idle' }
                        }
                        viewing={viewing}
                        preview={
                          project?.previewUrl ? (
                            <ClipPreview
                              src={project.previewUrl}
                              clip={c}
                              cues={prep?.cues ?? []}
                              style={track?.style ?? resolveSubtitleStyle()}
                              overlays={
                                prep
                                  ? toSourceTime(
                                      buildOpusOverlays(prep.hook, c.durationSec),
                                      c,
                                    )
                                  : []
                              }
                            />
                          ) : undefined
                        }
                        onView={() => {
                          setViewingId(viewing ? null : c.id)
                          if (!viewing) setEnhanceRange({ start: c.startSec, end: c.endSec })
                        }}
                        onPrepare={() => prepareClip(c)}
                        onExport={() => handleExport(c)}
                        onOpenEditor={() => openInEditor(c)}
                      />
                    </div>
                  )
                })}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
