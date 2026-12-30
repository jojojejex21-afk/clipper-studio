import { useRef, useState } from 'react'
import {
  Music2,
  ImagePlus,
  Sparkles,
  Loader2,
  Download,
  Wand2,
} from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { formatDuration } from '@/services/ffmpeg'
import { exportEnhancedClip } from '@/services/enhanceExport'
import type { MediaOverlayLayer, MusicLayer, ProPolishOptions } from '@/types'
import { parseTimeInput } from '@/components/autoclip/ManualClipPanel'
import { loadBrand, musicVolumeForPreset } from '@/services/brandStore'

interface EnhancePanelProps {
  mainFile: File
  projectTitle: string
  /** Active clip range on main video */
  rangeStartSec: number
  rangeEndSec: number
  disabled?: boolean
}

export function EnhancePanel({
  mainFile,
  projectTitle,
  rangeStartSec,
  rangeEndSec,
  disabled,
}: EnhancePanelProps) {
  const musicInputRef = useRef<HTMLInputElement>(null)
  const overlayInputRef = useRef<HTMLInputElement>(null)

  const [musicFile, setMusicFile] = useState<File | null>(null)
  const [overlayFile, setOverlayFile] = useState<File | null>(null)

  const [musicStart, setMusicStart] = useState(String(rangeStartSec))
  const brand = loadBrand()
  const [musicVol, setMusicVol] = useState(() =>
    musicVolumeForPreset(loadBrand().musicPreset, loadBrand().defaultMusicVolume),
  )
  const [loopMusic, setLoopMusic] = useState(false)

  const [ovStart, setOvStart] = useState(String(rangeStartSec))
  const [ovEnd, setOvEnd] = useState(String(rangeEndSec))
  const [ovPos, setOvPos] =
    useState<MediaOverlayLayer['position']>('pip-br')
  const [ovOpacity, setOvOpacity] = useState(0.95)

  const [polish, setPolish] = useState<ProPolishOptions>({
    autoMusicFade: true,
    duckMusic: true,
    videoEdgeFade: true,
  })

  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<{ ratio: number; message: string } | null>(
    null,
  )
  const [error, setError] = useState<string | null>(null)
  const [resultUrl, setResultUrl] = useState<string | null>(null)

  const clipDur = Math.max(0.5, rangeEndSec - rangeStartSec)

  const toSec = (raw: string, fallback: number) => {
    const s = raw.trim()
    if (!s) return fallback
    if (s.includes(':')) return parseTimeInput(s) ?? fallback
    // plain number: if small treat as minutes relative? use seconds for enhance (precise)
    const n = Number(s.replace(',', '.'))
    return Number.isFinite(n) ? n : fallback
  }

  const run = async () => {
    setBusy(true)
    setError(null)
    if (resultUrl) {
      URL.revokeObjectURL(resultUrl)
      setResultUrl(null)
    }
    try {
      const music: MusicLayer | null = musicFile
        ? {
            id: 'music1',
            fileName: musicFile.name,
            startSec: toSec(musicStart, rangeStartSec),
            endSec: null,
            volume: musicVol,
            fadeInSec: 0.8,
            fadeOutSec: 1.2,
          }
        : null

      const isImage = overlayFile?.type.startsWith('image/')
      const overlay: MediaOverlayLayer | null = overlayFile
        ? {
            id: 'ov1',
            fileName: overlayFile.name,
            kind: isImage ? 'image' : 'video',
            startSec: toSec(ovStart, rangeStartSec),
            endSec: toSec(ovEnd, rangeEndSec),
            position: ovPos,
            opacity: ovOpacity,
            scale: 1,
          }
        : null

      const blob = await exportEnhancedClip({
        mainFile,
        settings: {
          width: 720,
          height: 1280,
          fps: 30,
          clipStartSec: rangeStartSec,
          clipEndSec: rangeEndSec,
        },
        musicFile,
        music,
        overlayFile,
        overlay,
        polish,
        onProgress: setProgress,
      })

      const url = URL.createObjectURL(blob)
      setResultUrl(url)
      const a = document.createElement('a')
      a.href = url
      a.download = `${projectTitle}-pro-${Math.round(rangeStartSec)}s.webm`
      a.click()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export gagal')
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  return (
    <Card padding="md" className="space-y-4 border-cs-gold/25">
      <div className="flex items-start gap-2">
        <Wand2 className="h-4 w-4 text-cs-gold shrink-0 mt-0.5" />
        <div>
          <h3 className="text-sm font-semibold text-cs-text">
            Enhance pro (lagu + overlay)
          </h3>
          <p className="text-[11px] text-cs-text-muted mt-0.5 leading-relaxed">
            Anda siapkan file mentah (lagu / gambar / video overlay). Tentukan
            detik mulai di timeline, lalu Clipper Studio merender otomatis dengan
            fade & ducking ala editor.
          </p>
          <p className="text-[11px] font-mono text-cs-gold mt-1">
            Rentang klip aktif: {formatDuration(rangeStartSec)} –{' '}
            {formatDuration(rangeEndSec)} ({formatDuration(clipDur)})
          </p>
        </div>
      </div>

      {/* Music */}
      <div className="space-y-2 rounded-xl border border-cs-border bg-cs-bg/40 p-3">
        <div className="flex items-center gap-2 text-xs font-medium text-cs-text">
          <Music2 className="h-3.5 w-3.5 text-cs-purple" />
          Lagu / musik
        </div>
        <input
          ref={musicInputRef}
          type="file"
          accept="audio/*,.mp3,.wav,.m4a,.ogg"
          className="hidden"
          onChange={(e) => setMusicFile(e.target.files?.[0] ?? null)}
        />
        <Button
          variant="secondary"
          size="sm"
          disabled={disabled || busy}
          onClick={() => musicInputRef.current?.click()}
        >
          {musicFile ? musicFile.name : 'Pilih file lagu…'}
        </Button>
        {musicFile && (
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11px] text-cs-text-muted">
              Mulai di detik / mm:ss
              <input
                value={musicStart}
                onChange={(e) => setMusicStart(e.target.value)}
                className="mt-1 w-full rounded-lg bg-cs-bg border border-cs-border px-2 py-1.5 text-sm font-mono text-cs-text"
              />
            </label>
            <label className="text-[11px] text-cs-text-muted flex items-center gap-2 col-span-2">
              <input type="checkbox" checked={loopMusic} onChange={(e) => setLoopMusic(e.target.checked)} className="accent-cs-gold" />
              Loop lagu jika lebih pendek dari klip (best-effort)
            </label>
            <label className="text-[11px] text-cs-text-muted">
              Volume ({Math.round(musicVol * 100)}%) · preset {brand.musicPreset}
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={musicVol}
                onChange={(e) => setMusicVol(Number(e.target.value))}
                className="w-full accent-cs-gold mt-2"
              />
            </label>
          </div>
        )}
      </div>

      {/* Overlay media */}
      <div className="space-y-2 rounded-xl border border-cs-border bg-cs-bg/40 p-3">
        <div className="flex items-center gap-2 text-xs font-medium text-cs-text">
          <ImagePlus className="h-3.5 w-3.5 text-cs-gold" />
          Overlay (gambar / video)
        </div>
        <input
          ref={overlayInputRef}
          type="file"
          accept="image/*,video/*,.png,.jpg,.webp,.mp4,.webm"
          className="hidden"
          onChange={(e) => setOverlayFile(e.target.files?.[0] ?? null)}
        />
        <Button
          variant="secondary"
          size="sm"
          disabled={disabled || busy}
          onClick={() => overlayInputRef.current?.click()}
        >
          {overlayFile ? overlayFile.name : 'Pilih gambar atau video…'}
        </Button>
        {overlayFile && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[11px] text-cs-text-muted">
                Mulai (detik / mm:ss)
                <input
                  value={ovStart}
                  onChange={(e) => setOvStart(e.target.value)}
                  className="mt-1 w-full rounded-lg bg-cs-bg border border-cs-border px-2 py-1.5 text-sm font-mono text-cs-text"
                />
              </label>
              <label className="text-[11px] text-cs-text-muted">
                Selesai (detik / mm:ss)
                <input
                  value={ovEnd}
                  onChange={(e) => setOvEnd(e.target.value)}
                  className="mt-1 w-full rounded-lg bg-cs-bg border border-cs-border px-2 py-1.5 text-sm font-mono text-cs-text"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-1">
              {(
                [
                  ['pip-br', 'PIP kanan bawah'],
                  ['pip-tr', 'PIP kanan atas'],
                  ['pip-bl', 'PIP kiri bawah'],
                  ['pip-tl', 'PIP kiri atas'],
                  ['center', 'Tengah'],
                  ['full', 'Penuh'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setOvPos(id)}
                  className={[
                    'px-2 py-0.5 rounded-md text-[10px] border',
                    ovPos === id
                      ? 'bg-cs-gold/15 border-cs-gold/40 text-cs-gold'
                      : 'border-cs-border text-cs-text-muted',
                  ].join(' ')}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="text-[11px] text-cs-text-muted block">
              Opacity ({Math.round(ovOpacity * 100)}%)
              <input
                type="range"
                min={0.3}
                max={1}
                step={0.05}
                value={ovOpacity}
                onChange={(e) => setOvOpacity(Number(e.target.value))}
                className="w-full accent-cs-gold mt-1"
              />
            </label>
          </>
        )}
      </div>

      {/* Auto polish */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-2 text-xs font-medium text-cs-text">
          <Sparkles className="h-3.5 w-3.5 text-cs-gold" />
          Auto polish (editor pro)
        </div>
        {(
          [
            ['autoMusicFade', 'Fade in/out lagu otomatis'],
            ['duckMusic', 'Kecilkan lagu (duck) agar suara utama lebih jelas'],
            ['videoEdgeFade', 'Fade lembut di awal & akhir klip'],
          ] as const
        ).map(([key, label]) => (
          <label
            key={key}
            className="flex items-center justify-between gap-2 text-xs text-cs-text-muted py-0.5"
          >
            {label}
            <input
              type="checkbox"
              checked={polish[key]}
              onChange={(e) =>
                setPolish((p) => ({ ...p, [key]: e.target.checked }))
              }
              className="accent-cs-gold"
            />
          </label>
        ))}
      </div>

      <Button
        variant="primary"
        fullWidth
        disabled={disabled || busy || (!musicFile && !overlayFile)}
        leftIcon={
          busy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )
        }
        onClick={run}
      >
        {busy ? 'Merender…' : 'Render klip + enhance'}
      </Button>

      {!musicFile && !overlayFile && (
        <p className="text-[11px] text-cs-text-dim">
          Pilih minimal satu: lagu atau overlay, lalu render.
        </p>
      )}

      {progress && (
        <div>
          <div className="h-1.5 rounded-full bg-cs-bg overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-cs-gold to-cs-purple"
              style={{ width: `${Math.round(progress.ratio * 100)}%` }}
            />
          </div>
          <p className="text-[11px] text-cs-text-muted mt-1">{progress.message}</p>
        </div>
      )}
      {error && <p className="text-xs text-cs-warning">{error}</p>}
      {resultUrl && (
        <video
          src={resultUrl}
          controls
          playsInline
          className="w-full max-h-64 rounded-xl bg-black"
        />
      )}
      <Badge variant="muted">Output 9:16 WebM · proses di perangkat Anda</Badge>
    </Card>
  )
}
