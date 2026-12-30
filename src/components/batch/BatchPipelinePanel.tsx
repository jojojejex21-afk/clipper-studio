import { useState } from 'react'
import { Loader2, Package, Image as ImageIcon } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import type { ClipCandidate } from '@/types'
import { runQueue, getQueue, subscribeQueue } from '@/services/exportQueue'
import { captureThumbnail } from '@/services/thumbnail'
import { loadBrand } from '@/services/brandStore'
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
}

export function BatchPipelinePanel({
  projectTitle,
  file,
  candidates,
  runTrim,
  loadFfmpeg,
  ffmpegReady,
  disabled,
}: BatchPipelinePanelProps) {
  const queue = useSyncExternalStore(subscribeQueue, getQueue, getQueue)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const runBatchClips = async () => {
    if (!file || !candidates.length) return
    setBusy(true)
    setMsg(null)
    try {
      if (!ffmpegReady) await loadFfmpeg()
      const brand = loadBrand()
      await runQueue(
        candidates.map((c) => ({
          id: c.id,
          label: `${formatDuration(c.startSec)}–${formatDuration(c.endSec)} · ${c.label}`,
          run: async () => {
            const blob = await runTrim(file, c.startSec, c.durationSec)
            const a = document.createElement('a')
            a.href = URL.createObjectURL(blob)
            const tag = brand.channelName
              ? `-${brand.channelName.replace(/\s+/g, '').slice(0, 12)}`
              : ''
            a.download = `${projectTitle}${tag}-${Math.round(c.startSec)}s.mp4`
            a.click()
            URL.revokeObjectURL(a.href)
            await new Promise((r) => setTimeout(r, 450))
            return blob
          },
        })),
      )
      setMsg(
        `Selesai: ${candidates.length} klip diunduh. Lanjut Editor untuk subtitle/hook brand, atau buat thumbnail di bawah.`,
      )
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Batch gagal')
    } finally {
      setBusy(false)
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
            const t = c.startSec + c.durationSec * 0.35
            const blob = await captureThumbnail(file, t)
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
      setMsg('Thumbnail JPEG untuk tiap kandidat sudah diunduh.')
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Thumbnail gagal')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card padding="md" className="space-y-3 border-cs-gold/30">
      <div className="flex items-start gap-2">
        <Package className="h-4 w-4 text-cs-gold shrink-0 mt-0.5" />
        <div>
          <h3 className="text-sm font-semibold text-cs-text">
            Batch: 1 video → banyak klip siap unggah
          </h3>
          <p className="text-[11px] text-cs-text-muted mt-0.5 leading-relaxed">
            Potong semua kandidat berurutan (antrian), unduh otomatis. Nama file
            menyertakan channel dari Brand Kit bila diisi.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          size="sm"
          disabled={disabled || busy || !file || candidates.length === 0}
          leftIcon={
            busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Package className="h-3.5 w-3.5" />
            )
          }
          onClick={runBatchClips}
        >
          Potong semua ({candidates.length})
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={disabled || busy || !file || candidates.length === 0}
          leftIcon={<ImageIcon className="h-3.5 w-3.5" />}
          onClick={runThumbnails}
        >
          Thumbnail semua
        </Button>
      </div>

      {queue.length > 0 && (
        <ul className="max-h-36 overflow-auto space-y-1 text-[11px]">
          {queue.map((q) => (
            <li key={q.id} className="flex items-center gap-2">
              <Badge
                variant={
                  q.status === 'done'
                    ? 'success'
                    : q.status === 'error'
                      ? 'warning'
                      : q.status === 'running'
                        ? 'gold'
                        : 'muted'
                }
              >
                {q.status}
              </Badge>
              <span className="text-cs-text-muted truncate">{q.label}</span>
            </li>
          ))}
        </ul>
      )}
      {msg && <p className="text-xs text-cs-text-muted">{msg}</p>}
    </Card>
  )
}
