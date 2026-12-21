import { useMemo, useState } from 'react'
import {
  Moon,
  Info,
  Shield,
  Cpu,
  HardDrive,
  CheckCircle2,
  Circle,
  Smartphone,
  Monitor,
} from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { APP_NAME, APP_VERSION, CURRENT_PHASE, PHASE_LABELS } from '@/lib/constants'

type CheckId = string

const TEST_ITEMS: { id: CheckId; label: string; group: string }[] = [
  { id: 'nav', label: 'Navigasi sidebar / bottom bar berfungsi', group: 'UI' },
  { id: 'responsive', label: 'Layout responsif HP + desktop', group: 'UI' },
  { id: 'upload', label: 'Upload video lokal + probe metadata', group: 'Import' },
  { id: 'trim', label: 'Trim cepat FFmpeg & unduh potongan', group: 'Import' },
  { id: 'youtube', label: 'Link YouTube → oEmbed + embed preview', group: 'Import' },
  { id: 'attach', label: 'Lampirkan file ke proyek YouTube', group: 'Import' },
  { id: 'autoclip', label: 'Analisis momen + kandidat klip', group: 'Auto Clip' },
  { id: 'clip_export', label: 'Potong & unduh kandidat klip', group: 'Auto Clip' },
  { id: 'whisper', label: 'Generate subtitle Whisper (ID/EN)', group: 'Editor' },
  { id: 'highlight', label: 'Highlight kata saat playback', group: 'Editor' },
  { id: 'overlay', label: 'Overlay manual + auto, geser posisi', group: 'Editor' },
  { id: 'timeline', label: 'Timeline multi-track tampil', group: 'Editor' },
  { id: 'split', label: 'Split / trim / drag klip', group: 'Editor' },
  { id: 'undo', label: 'Undo / redo', group: 'Editor' },
  { id: 'fx', label: 'Video FX preview (brightness, dll.)', group: 'Editor' },
  { id: 'export_preview', label: 'Export 9:16 + preview hasil', group: 'Export' },
  { id: 'export_dl', label: 'Unduh file WebM ke perangkat', group: 'Export' },
  { id: 'fx_export', label: 'FX editor ikut ke hasil export', group: 'Export' },
]

export function SettingsPage() {
  const [reduceMotion, setReduceMotion] = useState(false)
  const [checks, setChecks] = useState<Record<CheckId, boolean>>(() => {
    try {
      const raw = localStorage.getItem('clipper-studio-test-checklist')
      return raw ? JSON.parse(raw) : {}
    } catch {
      return {}
    }
  })

  const toggle = (id: CheckId) => {
    setChecks((prev) => {
      const next = { ...prev, [id]: !prev[id] }
      try {
        localStorage.setItem('clipper-studio-test-checklist', JSON.stringify(next))
      } catch {
        /* ignore */
      }
      return next
    })
  }

  const done = useMemo(
    () => TEST_ITEMS.filter((i) => checks[i.id]).length,
    [checks],
  )
  const groups = useMemo(() => {
    const m = new Map<string, typeof TEST_ITEMS>()
    for (const item of TEST_ITEMS) {
      const list = m.get(item.group) ?? []
      list.push(item)
      m.set(item.group, list)
    }
    return [...m.entries()]
  }, [])

  const caps = useMemo(() => {
    const mr =
      typeof MediaRecorder !== 'undefined'
        ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(
            (m) => MediaRecorder.isTypeSupported(m),
          ) || 'tidak didukung'
        : 'tidak didukung'
    return {
      webgpu: typeof navigator !== 'undefined' && 'gpu' in navigator,
      mediaRecorder: mr,
      cores: typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || '?' : '?',
      memory:
        typeof navigator !== 'undefined' && 'deviceMemory' in navigator
          ? `${(navigator as Navigator & { deviceMemory?: number }).deviceMemory} GB`
          : 'n/a',
    }
  }, [])

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="text-lg font-semibold text-cs-text">Pengaturan</h2>
        <p className="text-sm text-cs-text-muted mt-0.5">
          Preferensi lokal + checklist uji Fase 8
        </p>
      </div>

      <Card padding="lg">
        <div className="flex items-center gap-3 mb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cs-gold/15 border border-cs-gold/30">
            <Moon className="h-4 w-4 text-cs-gold" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-cs-text">Tampilan</h3>
            <p className="text-xs text-cs-text-muted">Dark mode aktif secara default</p>
          </div>
        </div>
        <label className="flex items-center justify-between gap-3 py-2">
          <span className="text-sm text-cs-text">Kurangi animasi</span>
          <button
            type="button"
            role="switch"
            aria-checked={reduceMotion}
            onClick={() => setReduceMotion((v) => !v)}
            className={[
              'relative h-6 w-11 rounded-full transition-colors',
              reduceMotion ? 'bg-cs-gold' : 'bg-cs-border',
            ].join(' ')}
          >
            <span
              className={[
                'absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform',
                reduceMotion ? 'translate-x-5' : 'translate-x-0',
              ].join(' ')}
            />
          </button>
        </label>
      </Card>

      <Card padding="lg" className="space-y-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cs-purple/15 border border-cs-purple/30">
            <CheckCircle2 className="h-4 w-4 text-cs-purple" />
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-cs-text">Checklist uji (Fase 8)</h3>
            <p className="text-xs text-cs-text-muted">
              {done}/{TEST_ITEMS.length} selesai · tersimpan di perangkat ini
            </p>
          </div>
          <Badge variant={done === TEST_ITEMS.length ? 'success' : 'muted'}>
            {Math.round((done / TEST_ITEMS.length) * 100)}%
          </Badge>
        </div>
        <div className="flex flex-wrap gap-2 text-[11px] text-cs-text-muted">
          <span className="inline-flex items-center gap-1">
            <Smartphone className="h-3.5 w-3.5" /> Uji di HP Android
          </span>
          <span className="inline-flex items-center gap-1">
            <Monitor className="h-3.5 w-3.5" /> Uji di PC
          </span>
        </div>
        {groups.map(([group, items]) => (
          <div key={group}>
            <p className="text-[11px] font-semibold text-cs-gold uppercase tracking-wide mb-1">
              {group}
            </p>
            <ul className="space-y-1">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => toggle(item.id)}
                    className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-cs-surface-2"
                  >
                    {checks[item.id] ? (
                      <CheckCircle2 className="h-4 w-4 text-cs-success shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="h-4 w-4 text-cs-text-dim shrink-0 mt-0.5" />
                    )}
                    <span
                      className={
                        checks[item.id] ? 'text-cs-text-muted line-through' : 'text-cs-text'
                      }
                    >
                      {item.label}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setChecks({})
            try {
              localStorage.removeItem('clipper-studio-test-checklist')
            } catch {
              /* ignore */
            }
          }}
        >
          Reset checklist
        </Button>
      </Card>

      <Card padding="lg" className="space-y-3">
        <div className="flex items-center gap-3 mb-1">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cs-surface-2 border border-cs-border">
            <Cpu className="h-4 w-4 text-cs-text-muted" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-cs-text">Kapabilitas perangkat</h3>
            <p className="text-xs text-cs-text-muted">Deteksi browser saat ini</p>
          </div>
        </div>
        <ul className="text-xs text-cs-text-muted space-y-1.5 font-mono">
          <li>WebGPU: {caps.webgpu ? 'ya' : 'tidak'}</li>
          <li>MediaRecorder: {caps.mediaRecorder}</li>
          <li>CPU threads: {caps.cores}</li>
          <li>RAM (perkiraan): {caps.memory}</li>
        </ul>
      </Card>

      <Card padding="lg" className="space-y-2">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cs-surface-2 border border-cs-border">
            <Shield className="h-4 w-4 text-cs-text-muted" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-cs-text">Privasi & biaya</h3>
            <p className="text-xs text-cs-text-muted">
              Semua pemrosesan di perangkat Anda. Tidak ada API berbayar.
            </p>
          </div>
        </div>
      </Card>

      <Card padding="lg" className="space-y-2">
        <div className="flex items-center gap-3">
          <Info className="h-4 w-4 text-cs-gold" />
          <div>
            <h3 className="text-sm font-semibold text-cs-text">
              {APP_NAME} · {APP_VERSION}
            </h3>
            <p className="text-xs text-cs-text-muted">
              {PHASE_LABELS[CURRENT_PHASE] ?? `Fase ${CURRENT_PHASE}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-cs-text-dim">
          <HardDrive className="h-3.5 w-3.5" />
          Metadata proyek di localStorage · file video hanya di memori sesi
        </div>
      </Card>
    </div>
  )
}
