import { useState } from 'react'
import { Download, Image, Loader2, Sparkles } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import type { ClipCandidate } from '@/types'
import { runQueue, getQueue, subscribeQueue } from '@/services/exportQueue'
import { captureThumbnail } from '@/services/thumbnail'
import { loadBrand } from '@/services/brandStore'
import { exportOpusStyleClip } from '@/services/opusStyleClip'
import { useSyncExternalStore } from 'react'
import { formatDuration } from '@/services/ffmpeg'

interface BatchPipelinePanelProps {
  projectTitle: string
  file: File | null
  candidates: ClipCandidate[]
  runTrim: (file: File, start: number, duration: number) => Promise<Blob>
  loadFfmpeg: () => Promise<unknown>
  ffmpegReady: boolean
  disabled?: boolean
  autoSubtitle?: boolean
  autoHook?: boolean
}

export function BatchPipelinePanel({
  projectTitle,
  file,
  candidates,
  runTrim,
  loadFfmpeg,
  ffmpegReady,
  disabled,
  autoSubtitle = true,
  autoHook = true,
}: BatchPipelinePanelProps) {
  const queue = useSyncExternalStore(subscribeQueue, getQueue, getQueue)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [detail, setDetail] = useState<string | null>(null)

  const opusMode = autoSubtitle || autoHook

  const runBatchClips = async () => {
    if (!file || !candidates.length) return
    setBusy(true)
    setMsg(null)
    setDetail(null)
    try {
      if (!opusMode && !ffmpegReady) await loadFfmpeg()
      const brand = loadBrand()
      await runQueue(
        candidates.map((c) => ({
          id: c.id,
          label: `${formatDuration(c.startSec)}–${formatDuration(c.endSec)} · ${c.label}`,
          run: async () => {
            setDetail(
              opusMode
                ? `Opus-style: ${formatDuration(c.startSec)}–${formatDuration(c.endSec)}`
                : `Potong: ${formatDuration(c.startSec)}`,
            )
            let blob: Blob
            if (opusMode) {
              const result = await exportOpusStyleClip({
                file,
                startSec: c.startSec,
                endSec: c.endSec,
                projectTitle,
                autoSubtitle,
                autoHook,
                language: 'indonesian',
                resolution: '720p',
                onProgress: (m) => setDetail(m),
              })
              blob = result.blob
            } else {
              blob = await runTrim(file, c.startSec, c.durationSec)
            }
            const a = document.createElement('a')
            a.href = URL.createObjectURL(blob)
            const tag = brand.channelName
              ? `-${brand.channelName.replace(/\s+/g, '').slice(0, 12)}`
              : ''
            const ext = opusMode ? 'webm' : 'mp4'
            a.download = `${projectTitle}${tag}-${Math.round(c.startSec)}s.${ext}`
            a.click()
            URL.revokeObjectURL(a.href)
            await new Promise((r) => setTimeout(r, 450))
            return blob
          },
        })),
      )
      setMsg(
        opusMode
          ? `Selesai: ${candidates.length} klip Opus-style (subtitle/hook) diunduh sebagai WebM 9:16.`
          : `Selesai: ${candidates.length} klip diunduh (tanpa burn-in teks).`,
      )
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Batch gagal')
    } finally {
      setBusy(false)
      setDetail(null)
    }
  }

  const runThumbnails = async () => {
    if (!file || !candidates.length) return
    setBusy(true)
    setMsg(null)
    try {
      await runQueue(
        candidates.map((c) => ({
          id: `thumb_${c.id}`,
          label: `Thumb @ ${formatDuration(c.startSec + c.durationSec * 0.35)}`,
          run: async () => {
            const blob = await captureThumbnail(
              file,
              c.startSec + c.durationSec * 0.35,
            )
            const a = document.createElement('a')
            a.href = URL.createObjectURL(blob)
            a.download = `${projectTitle}-thumb-${Math.round(c.startSec)}s.jpg`
            a.click()
            URL.revokeObjectURL(a.href)
            await new Promise((r) => setTimeout(r, 300))
            return blob
          },
        })),
      )
      setMsg(`Thumbnail ${candidates.length} kandidat diunduh.`)
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Thumbnail gagal')
    } finally {
      setBusy(false)
    }
  }

  const active = queue.items.filter((i) => i.status === 'running').length
  const done = queue.items.filter((i) => i.status === 'done').length

  return (
    <Card padding="md" className="space-y-3 border-cs-gold/20">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-cs-text flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-cs-gold" />
            Batch pipeline
          </h3>
          <p className="text-[11px] text-cs-text-muted mt-0.5">
            {opusMode
              ? 'Mode Opus-style: tiap klip → Whisper → subtitle + hook → export 9:16'
              : 'Potong mentah saja (centang auto subtitle/hook di atas untuk Opus-style)'}
          </p>
        </div>
        {busy && (
          <Badge variant="gold">
            {done}/{candidates.length}
          </Badge>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          size="sm"
          disabled={disabled || busy || !file || !candidates.length}
          leftIcon={
            busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )
          }
          onClick={() => void runBatchClips()}
        >
          {opusMode
            ? `Batch Opus-style (${candidates.length})`
            : `Batch potong (${candidates.length})`}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={disabled || busy || !file || !candidates.length}
          leftIcon={<Image className="h-3.5 w-3.5" />}
          onClick={() => void runThumbnails()}
        >
          Batch thumbnail
        </Button>
      </div>

      {(detail || msg) && (
        <p className="text-xs text-cs-text-muted leading-relaxed">
          {detail ?? msg}
        </p>
      )}
      {busy && active > 0 && (
        <p className="text-[11px] text-cs-gold">Antrian aktif… biarkan tab terbuka.</p>
      )}
    </Card>
  )
}
