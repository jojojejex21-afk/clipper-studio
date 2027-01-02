import { useMemo, useState } from 'react'
import {
  Info,
  Shield,
  Cpu,
  HardDrive,
  CheckCircle2,
  Circle,
  Smartphone,
  Monitor,
  Bookmark,
  Library,
} from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { APP_NAME, APP_VERSION, CURRENT_PHASE, PHASE_LABELS } from '@/lib/constants'
import {
  loadBrand,
  saveBrand,
  type BrandKit,
} from '@/services/brandStore'
import { loadHooks, saveHooks, addHook, DEFAULT_HOOKS } from '@/services/hookLibrary'
import { SUBTITLE_PRESETS, HOOK_PRESETS } from '@/lib/styles'

type CheckId = string

const TEST_ITEMS: { id: CheckId; label: string; group: string }[] = [
  { id: 'nav', label: 'Navigasi sidebar / bottom bar', group: 'UI' },
  { id: 'upload', label: 'Upload + metadata', group: 'Import' },
  { id: 'manual', label: 'Klip manual menit 5→6', group: 'Clip' },
  { id: 'auto', label: 'Auto Clip video panjang', group: 'Clip' },
  { id: 'batch', label: 'Batch potong semua + antrian', group: 'Clip' },
  { id: 'thumb', label: 'Thumbnail 1-klik / batch', group: 'Clip' },
  { id: 'brand', label: 'Brand kit channel + logo', group: 'Brand' },
  { id: 'hook', label: 'Hook library + geser posisi', group: 'Brand' },
  { id: 'safe', label: 'Safe zone preview', group: 'Brand' },
  { id: 'sub', label: 'Subtitle Whisper + preset', group: 'Editor' },
  { id: 'export', label: 'Export 9:16', group: 'Export' },
]

export function SettingsPage() {
  const [brand, setBrand] = useState<BrandKit>(() => loadBrand())
  const [hooks, setHooks] = useState<string[]>(() => loadHooks())
  const [newHook, setNewHook] = useState('')
  const [checks, setChecks] = useState<Record<CheckId, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem('clipper-studio-test-checklist') || '{}')
    } catch {
      return {}
    }
  })

  const patchBrand = (p: Partial<BrandKit>) => {
    setBrand(saveBrand(p))
  }

  const done = useMemo(
    () => TEST_ITEMS.filter((i) => checks[i.id]).length,
    [checks],
  )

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
    }
  }, [])

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="text-lg font-semibold text-cs-text">Pengaturan</h2>
        <p className="text-sm text-cs-text-muted mt-0.5">
          Brand kit, hook library, checklist uji
        </p>
      </div>

      {/* Brand kit */}
      <Card padding="lg" className="space-y-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cs-gold/15 border border-cs-gold/30">
            <Bookmark className="h-4 w-4 text-cs-gold" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-cs-text">Brand kit channel</h3>
            <p className="text-xs text-cs-text-muted">
              Nama, logo, preset subtitle/hook, volume musik — dipakai batch & watermark
            </p>
          </div>
        </div>

        <label className="block text-xs text-cs-text-muted">
          Nama channel
          <input
            value={brand.channelName}
            onChange={(e) => patchBrand({ channelName: e.target.value })}
            placeholder="Nama Channel"
            className="mt-1 w-full rounded-xl bg-cs-bg border border-cs-border px-3 py-2 text-sm text-cs-text"
          />
        </label>

        <label className="block text-xs text-cs-text-muted">
          Logo (tersimpan di perangkat ini)
          <input
            type="file"
            accept="image/*"
            className="mt-1 block text-xs"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (!f) return
              const reader = new FileReader()
              reader.onload = () => {
                patchBrand({ logoDataUrl: String(reader.result) })
              }
              reader.readAsDataURL(f)
            }}
          />
        </label>
        {brand.logoDataUrl && (
          <img
            src={brand.logoDataUrl}
            alt="logo"
            className="h-12 w-12 object-contain rounded-lg border border-cs-border"
          />
        )}

        <label className="block text-xs text-cs-text-muted">
          Watermark timing
          <select
            className="mt-1 w-full rounded-xl bg-cs-bg border border-cs-border px-3 py-2 text-sm text-cs-text"
            value={brand.watermarkTiming}
            onChange={(e) =>
              patchBrand({
                watermarkTiming: e.target.value as BrandKit['watermarkTiming'],
              })
            }
          >
            <option value="always">Sepanjang video</option>
            <option value="start">Awal (~3 dtk)</option>
            <option value="end">Akhir (~3 dtk)</option>
          </select>
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="text-xs text-cs-text-muted block">
            Preset subtitle (CapCut-like)
            <select
              className="mt-1 w-full rounded-xl bg-cs-bg border border-cs-border px-2 py-2 text-sm text-cs-text"
              value={brand.subtitlePresetId}
              onChange={(e) => patchBrand({ subtitlePresetId: e.target.value })}
            >
              {SUBTITLE_PRESETS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-[11px] text-cs-text-muted/80">
              {SUBTITLE_PRESETS.find((x) => x.id === brand.subtitlePresetId)?.hint ??
                'Dipakai saat export Opus-style'}
            </span>
          </label>
          <label className="text-xs text-cs-text-muted block">
            Preset hook
            <select
              className="mt-1 w-full rounded-xl bg-cs-bg border border-cs-border px-2 py-2 text-sm text-cs-text"
              value={brand.hookPresetId}
              onChange={(e) => patchBrand({ hookPresetId: e.target.value })}
            >
              {HOOK_PRESETS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-[11px] text-cs-text-muted/80">
              {HOOK_PRESETS.find((x) => x.id === brand.hookPresetId)?.hint ??
                'Tampilan teks hook di awal klip'}
            </span>
          </label>
        </div>

        <label className="block text-xs text-cs-text-muted">
          Preset volume musik
          <select
            className="mt-1 w-full rounded-xl bg-cs-bg border border-cs-border px-3 py-2 text-sm text-cs-text"
            value={brand.musicPreset}
            onChange={(e) =>
              patchBrand({
                musicPreset: e.target.value as BrandKit['musicPreset'],
              })
            }
          >
            <option value="podcast">Podcast (lagu pelan)</option>
            <option value="balanced">Seimbang</option>
            <option value="gameplay">Gameplay (lagu lebih keras)</option>
          </select>
        </label>

        <p className="text-[11px] text-cs-text-dim">
          Posisi hook default: {brand.hookX.toFixed(0)}%, {brand.hookY.toFixed(0)}% —
          terupdate otomatis saat Anda menggeser hook di Editor.
        </p>
      </Card>

      {/* Hook library */}
      <Card padding="lg" className="space-y-3">
        <div className="flex items-center gap-3">
          <Library className="h-4 w-4 text-cs-purple" />
          <div>
            <h3 className="text-sm font-semibold text-cs-text">Hook library</h3>
            <p className="text-xs text-cs-text-muted">Teks siap pakai di Editor</p>
          </div>
        </div>
        <div className="flex gap-2">
          <input
            value={newHook}
            onChange={(e) => setNewHook(e.target.value)}
            placeholder="Hook baru…"
            className="flex-1 rounded-xl bg-cs-bg border border-cs-border px-3 py-2 text-sm text-cs-text"
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setHooks(addHook(newHook))
              setNewHook('')
            }}
          >
            Tambah
          </Button>
        </div>
        <ul className="space-y-1 max-h-40 overflow-auto">
          {hooks.map((h) => (
            <li
              key={h}
              className="flex items-center gap-2 text-xs text-cs-text-muted px-2 py-1 rounded-lg hover:bg-cs-surface-2"
            >
              <span className="flex-1 truncate">{h}</span>
              <button
                type="button"
                className="text-cs-danger"
                onClick={() => {
                  const next = hooks.filter((x) => x !== h)
                  saveHooks(next.length ? next : [...DEFAULT_HOOKS])
                  setHooks(next.length ? next : [...DEFAULT_HOOKS])
                }}
              >
                hapus
              </button>
            </li>
          ))}
        </ul>
      </Card>

      {/* Checklist */}
      <Card padding="lg" className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-cs-text">Checklist uji</h3>
          <Badge variant={done === TEST_ITEMS.length ? 'success' : 'muted'}>
            {done}/{TEST_ITEMS.length}
          </Badge>
        </div>
        <div className="flex gap-3 text-[11px] text-cs-text-muted">
          <span className="inline-flex items-center gap-1">
            <Smartphone className="h-3.5 w-3.5" /> HP
          </span>
          <span className="inline-flex items-center gap-1">
            <Monitor className="h-3.5 w-3.5" /> PC
          </span>
        </div>
        <ul className="space-y-1">
          {TEST_ITEMS.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="flex w-full items-center gap-2 text-left text-sm px-1 py-1"
                onClick={() => {
                  setChecks((prev) => {
                    const next = { ...prev, [item.id]: !prev[item.id] }
                    try {
                      localStorage.setItem(
                        'clipper-studio-test-checklist',
                        JSON.stringify(next),
                      )
                    } catch {
                      /* ignore */
                    }
                    return next
                  })
                }}
              >
                {checks[item.id] ? (
                  <CheckCircle2 className="h-4 w-4 text-cs-success" />
                ) : (
                  <Circle className="h-4 w-4 text-cs-text-dim" />
                )}
                <span className={checks[item.id] ? 'text-cs-text-muted line-through' : ''}>
                  {item.label}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Card>

      <Card padding="lg" className="space-y-2">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-cs-text-muted" />
          <span className="text-sm font-semibold text-cs-text">Perangkat</span>
        </div>
        <ul className="text-xs font-mono text-cs-text-muted space-y-1">
          <li>WebGPU: {caps.webgpu ? 'ya' : 'tidak'}</li>
          <li>MediaRecorder: {caps.mediaRecorder}</li>
          <li>CPU threads: {caps.cores}</li>
        </ul>
      </Card>

      <Card padding="lg" className="space-y-1">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-cs-text-muted" />
          <span className="text-sm text-cs-text">Privasi: proses di perangkat, Rp0 API</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-cs-text-dim">
          <Info className="h-3.5 w-3.5" />
          {APP_NAME} · {APP_VERSION} · {PHASE_LABELS[CURRENT_PHASE] ?? `Fase ${CURRENT_PHASE}`}
        </div>
        <div className="flex items-center gap-2 text-xs text-cs-text-dim">
          <HardDrive className="h-3.5 w-3.5" />
          Brand & hook di localStorage · video hanya di memori sesi
        </div>
      </Card>
    </div>
  )
}
