import { useState } from 'react'
import {
  Bookmark,
  Library,
} from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import {
  loadBrand,
  saveBrand,
  type BrandKit,
} from '@/services/brandStore'
import { loadHooks, saveHooks, addHook, DEFAULT_HOOKS } from '@/services/hookLibrary'
import { SUBTITLE_PRESETS, HOOK_PRESETS } from '@/lib/styles'

export function SettingsPage() {
  const [brand, setBrand] = useState<BrandKit>(() => loadBrand())
  const [hooks, setHooks] = useState<string[]>(() => loadHooks())
  const [newHook, setNewHook] = useState('')
  const patchBrand = (p: Partial<BrandKit>) => {
    setBrand(saveBrand(p))
  }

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
            Gaya subtitle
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
                'Dipakai saat memotong klip'}
            </span>
          </label>
          <label className="text-xs text-cs-text-muted block">
            Gaya teks pembuka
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

      {/* Daftar teks pembuka */}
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

    </div>
  )
}
