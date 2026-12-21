import { useMemo, useState } from 'react'
import { Scissors, Loader2 } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { formatDuration } from '@/services/ffmpeg'
import type { ProcessProgress } from '@/types'

interface TrimPanelProps {
  durationSec: number
  busy?: boolean
  progress?: ProcessProgress | null
  onTrim: (startSec: number, durationSec: number) => void
  onCancel?: () => void
}

export function TrimPanel({
  durationSec,
  busy,
  progress,
  onTrim,
}: TrimPanelProps) {
  const max = Math.max(0.1, durationSec)
  const [start, setStart] = useState(0)
  const [end, setEnd] = useState(Math.min(30, max))

  const clipDur = useMemo(() => Math.max(0.1, end - start), [start, end])

  return (
    <Card padding="md">
      <div className="flex items-center gap-2 mb-3">
        <Scissors className="h-4 w-4 text-cs-gold" />
        <h3 className="text-sm font-semibold text-cs-text">Trim cepat (FFmpeg)</h3>
      </div>
      <p className="text-xs text-cs-text-muted mb-4 leading-relaxed">
        Menggunakan stream copy (<code className="text-cs-gold">-c copy</code>) —
        cepat dan hemat memori. Titik potong mengikuti keyframe.
      </p>

      <div className="space-y-4">
        <label className="block">
          <div className="flex justify-between text-xs text-cs-text-muted mb-1">
            <span>Mulai</span>
            <span className="font-mono text-cs-text">{formatDuration(start)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={max}
            step={0.1}
            value={start}
            disabled={busy}
            onChange={(e) => {
              const v = parseFloat(e.target.value)
              setStart(v)
              if (v >= end) setEnd(Math.min(max, v + 0.5))
            }}
            className="w-full accent-cs-gold"
          />
        </label>

        <label className="block">
          <div className="flex justify-between text-xs text-cs-text-muted mb-1">
            <span>Akhir</span>
            <span className="font-mono text-cs-text">{formatDuration(end)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={max}
            step={0.1}
            value={end}
            disabled={busy}
            onChange={(e) => {
              const v = parseFloat(e.target.value)
              setEnd(v)
              if (v <= start) setStart(Math.max(0, v - 0.5))
            }}
            className="w-full accent-cs-gold"
          />
        </label>

        <p className="text-xs text-cs-text-dim">
          Durasi klip: <span className="text-cs-gold font-mono">{formatDuration(clipDur)}</span>
        </p>

        {busy && progress && (
          <div>
            <div className="h-1.5 rounded-full bg-cs-bg overflow-hidden">
              <div
                className="h-full bg-cs-gold transition-all duration-300"
                style={{
                  width: `${Math.min(100, Math.max(0, progress.ratio * 100))}%`,
                }}
              />
            </div>
            <p className="text-[11px] text-cs-text-muted mt-1 font-mono">
              {Math.round(progress.ratio * 100)}%
              {progress.time ? ` · ${progress.time}` : ''}
            </p>
          </div>
        )}

        <Button
          variant="primary"
          fullWidth
          disabled={busy || clipDur < 0.1}
          leftIcon={
            busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Scissors className="h-4 w-4" />
            )
          }
          onClick={() => onTrim(start, clipDur)}
        >
          {busy ? 'Memproses…' : 'Jalankan Trim'}
        </Button>
      </div>
    </Card>
  )
}
