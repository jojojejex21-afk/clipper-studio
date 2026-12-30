import { useMemo, useState } from 'react'
import { Plus, Scissors, Play, Trash2, Loader2, Clock } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { formatDuration } from '@/services/ffmpeg'

export type ManualRange = {
  id: string
  startSec: number
  endSec: number
}

/** Parse "5", "5:00", "5.5", "1:30:00" → seconds */
export function parseTimeInput(raw: string): number | null {
  const s = raw.trim().replace(',', '.')
  if (!s) return null
  if (/^\d+(\.\d+)?$/.test(s)) {
    // plain number = minutes if user likely means minutes when small? 
    // Spec: support both seconds and mm:ss. Plain integer > 180 likely seconds;
    // For UX "5" in "menit" field we treat as minutes when from minute fields.
    return Number(s)
  }
  const parts = s.split(':').map((p) => p.trim())
  if (parts.some((p) => p === '' || Number.isNaN(Number(p)))) return null
  if (parts.length === 2) {
    const [m, sec] = parts.map(Number)
    return m * 60 + sec
  }
  if (parts.length === 3) {
    const [h, m, sec] = parts.map(Number)
    return h * 3600 + m * 60 + sec
  }
  return null
}

interface ManualClipPanelProps {
  durationSec: number
  busy?: boolean
  onPreview: (startSec: number, endSec: number) => void
  onExport: (startSec: number, endSec: number) => Promise<void> | void
}

export function ManualClipPanel({
  durationSec,
  busy,
  onPreview,
  onExport,
}: ManualClipPanelProps) {
  const [mode, setMode] = useState<'minute' | 'timestamp'>('minute')
  const [startMin, setStartMin] = useState('5')
  const [endMin, setEndMin] = useState('6')
  const [startTs, setStartTs] = useState('5:00')
  const [endTs, setEndTs] = useState('6:00')
  const [ranges, setRanges] = useState<ManualRange[]>([])
  const [error, setError] = useState<string | null>(null)
  const [exportingId, setExportingId] = useState<string | null>(null)

  const draft = useMemo(() => {
    let start: number | null
    let end: number | null
    if (mode === 'minute') {
      const sm = parseTimeInput(startMin)
      const em = parseTimeInput(endMin)
      // minute fields: plain number = minutes
      start = sm == null ? null : sm * (startMin.includes(':') ? 1 : 60)
      end = em == null ? null : em * (endMin.includes(':') ? 1 : 60)
      // if user typed mm:ss in minute mode, parseTimeInput already gave seconds when ':' present
      if (startMin.includes(':')) start = sm
      if (endMin.includes(':')) end = em
    } else {
      start = parseTimeInput(startTs)
      end = parseTimeInput(endTs)
      // plain number in timestamp mode = seconds
    }
    return { start, end }
  }, [mode, startMin, endMin, startTs, endTs])

  const addRange = () => {
    setError(null)
    const { start, end } = draft
    if (start == null || end == null) {
      setError('Isi waktu mulai dan selesai.')
      return
    }
    if (start < 0 || end <= start) {
      setError('Waktu selesai harus lebih besar dari mulai.')
      return
    }
    if (start >= durationSec) {
      setError(`Mulai di luar durasi video (${formatDuration(durationSec)}).`)
      return
    }
    const clippedEnd = Math.min(end, durationSec)
    if (clippedEnd - start < 0.5) {
      setError('Durasi klip minimal 0,5 detik.')
      return
    }
    setRanges((prev) => [
      ...prev,
      {
        id: `manual_${Date.now()}_${prev.length}`,
        startSec: Math.round(start * 10) / 10,
        endSec: Math.round(clippedEnd * 10) / 10,
      },
    ])
  }

  const addQuick = (fromMin: number, toMin: number) => {
    setMode('minute')
    setStartMin(String(fromMin))
    setEndMin(String(toMin))
    const start = fromMin * 60
    const end = Math.min(toMin * 60, durationSec)
    if (end <= start) return
    setRanges((prev) => [
      ...prev,
      {
        id: `manual_${Date.now()}_${prev.length}`,
        startSec: start,
        endSec: end,
      },
    ])
  }

  const handleExportOne = async (r: ManualRange) => {
    setExportingId(r.id)
    try {
      await onExport(r.startSec, r.endSec)
    } finally {
      setExportingId(null)
    }
  }

  const handleExportAll = async () => {
    setExportingId('__all__')
    try {
      for (const r of ranges) {
        await onExport(r.startSec, r.endSec)
        await new Promise((res) => setTimeout(res, 350))
      }
    } finally {
      setExportingId(null)
    }
  }

  return (
    <Card padding="md" className="space-y-4 border-cs-purple/20">
      <div className="flex items-start gap-2">
        <Clock className="h-4 w-4 text-cs-purple shrink-0 mt-0.5" />
        <div>
          <h3 className="text-sm font-semibold text-cs-text">Klip manual</h3>
          <p className="text-[11px] text-cs-text-muted mt-0.5 leading-relaxed">
            Tentukan sendiri rentang waktu — contoh: menit 5→6, 10→11. Tidak perlu
            menunggu analisis AI.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          className={[
            'px-2.5 py-1 rounded-lg text-xs border',
            mode === 'minute'
              ? 'bg-cs-purple/15 border-cs-purple/40 text-cs-purple'
              : 'border-cs-border text-cs-text-muted',
          ].join(' ')}
          onClick={() => setMode('minute')}
        >
          Mode menit
        </button>
        <button
          type="button"
          className={[
            'px-2.5 py-1 rounded-lg text-xs border',
            mode === 'timestamp'
              ? 'bg-cs-purple/15 border-cs-purple/40 text-cs-purple'
              : 'border-cs-border text-cs-text-muted',
          ].join(' ')}
          onClick={() => setMode('timestamp')}
        >
          Mode jam:menit:detik
        </button>
      </div>

      {mode === 'minute' ? (
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs text-cs-text-muted">
            Mulai (menit ke-)
            <input
              value={startMin}
              onChange={(e) => setStartMin(e.target.value)}
              placeholder="5"
              className="mt-1 w-full rounded-xl bg-cs-bg border border-cs-border px-3 py-2 text-sm text-cs-text font-mono"
            />
          </label>
          <label className="text-xs text-cs-text-muted">
            Selesai (menit ke-)
            <input
              value={endMin}
              onChange={(e) => setEndMin(e.target.value)}
              placeholder="6"
              className="mt-1 w-full rounded-xl bg-cs-bg border border-cs-border px-3 py-2 text-sm text-cs-text font-mono"
            />
          </label>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs text-cs-text-muted">
            Mulai (mm:ss)
            <input
              value={startTs}
              onChange={(e) => setStartTs(e.target.value)}
              placeholder="5:00"
              className="mt-1 w-full rounded-xl bg-cs-bg border border-cs-border px-3 py-2 text-sm text-cs-text font-mono"
            />
          </label>
          <label className="text-xs text-cs-text-muted">
            Selesai (mm:ss)
            <input
              value={endTs}
              onChange={(e) => setEndTs(e.target.value)}
              placeholder="6:00"
              className="mt-1 w-full rounded-xl bg-cs-bg border border-cs-border px-3 py-2 text-sm text-cs-text font-mono"
            />
          </label>
        </div>
      )}

      {draft.start != null && draft.end != null && draft.end > draft.start && (
        <p className="text-[11px] font-mono text-cs-gold">
          → {formatDuration(draft.start)} – {formatDuration(draft.end)} (
          {formatDuration(draft.end - draft.start)})
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          size="sm"
          leftIcon={<Plus className="h-3.5 w-3.5" />}
          onClick={addRange}
          disabled={busy}
        >
          Tambah ke daftar
        </Button>
        <Button
          variant="ghost"
          size="sm"
          leftIcon={<Play className="h-3.5 w-3.5" />}
          disabled={busy || draft.start == null || draft.end == null}
          onClick={() => {
            if (draft.start != null && draft.end != null)
              onPreview(draft.start, draft.end)
          }}
        >
          Preview
        </Button>
        <Button
          variant="primary"
          size="sm"
          leftIcon={<Scissors className="h-3.5 w-3.5" />}
          disabled={busy || draft.start == null || draft.end == null}
          onClick={async () => {
            if (draft.start == null || draft.end == null) return
            setExportingId('__draft__')
            try {
              await onExport(draft.start, Math.min(draft.end, durationSec))
            } finally {
              setExportingId(null)
            }
          }}
        >
          {exportingId === '__draft__' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            'Potong sekarang'
          )}
        </Button>
      </div>

      {/* Quick picks for long videos */}
      {durationSec >= 600 && (
        <div className="flex flex-wrap gap-1">
          <span className="text-[10px] text-cs-text-dim w-full">Cepat tambah:</span>
          {[
            [5, 6],
            [10, 11],
            [15, 16],
            [20, 21],
          ]
            .filter(([, to]) => to * 60 <= durationSec + 1)
            .map(([a, b]) => (
              <button
                key={`${a}-${b}`}
                type="button"
                disabled={busy}
                onClick={() => addQuick(a, b)}
                className="px-2 py-0.5 rounded-md text-[11px] border border-cs-border text-cs-text-muted hover:text-cs-text hover:border-cs-gold/40"
              >
                mnt {a}→{b}
              </button>
            ))}
        </div>
      )}

      {error && (
        <p className="text-xs text-cs-warning">{error}</p>
      )}

      {ranges.length > 0 && (
        <div className="space-y-2 border-t border-cs-border pt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-cs-text">
              Daftar klip manual
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={busy || exportingId === '__all__'}
              onClick={handleExportAll}
            >
              {exportingId === '__all__' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                `Potong semua (${ranges.length})`
              )}
            </Button>
          </div>
          <ul className="space-y-1.5">
            {ranges.map((r, i) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-cs-border bg-cs-bg/50 px-2.5 py-2"
              >
                <Badge variant="muted">#{i + 1}</Badge>
                <span className="text-xs font-mono text-cs-text">
                  {formatDuration(r.startSec)} → {formatDuration(r.endSec)}
                </span>
                <span className="text-[10px] text-cs-text-dim">
                  ({formatDuration(r.endSec - r.startSec)})
                </span>
                <div className="ml-auto flex gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onPreview(r.startSec, r.endSec)}
                    disabled={busy}
                  >
                    <Play className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={busy || exportingId === r.id}
                    onClick={() => handleExportOne(r)}
                  >
                    {exportingId === r.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Scissors className="h-3.5 w-3.5" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setRanges((prev) => prev.filter((x) => x.id !== r.id))
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5 text-cs-danger" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}
