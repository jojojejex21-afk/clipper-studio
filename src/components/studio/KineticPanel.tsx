import { useState } from 'react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { fetchPexelsPhoto, newPhoto, pickMoments } from '@/services/autoPhotos'
import type { KineticPhoto, KineticSettings } from '@/services/kineticStyle'
import type { SubtitleCue } from '@/types'

const KEY = 'clipper-studio-pexels-key'
const readKey = () => {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

type Props = {
  value: KineticSettings
  onChange: (v: KineticSettings) => void
  cues: SubtitleCue[]
  totalSec: number
  disabled: boolean
}

export function KineticPanel({ value, onChange, cues, totalSec, disabled }: Props) {
  const [apiKey, setApiKey] = useState(readKey)
  const [loading, setLoading] = useState(false)
  const [note, setNote] = useState('')
  const input = 'rounded-lg bg-cs-bg border border-cs-border px-2 py-1.5 text-xs text-cs-text'
  const locked = disabled || loading

  const setPhotos = (photos: KineticPhoto[]) =>
    onChange({ ...value, photos: [...photos].sort((a, b) => a.startSec - b.startSec) })

  /** Own photos are spread evenly over the video. */
  const addOwn = (files: FileList | null) => {
    if (!files?.length) return
    const all = [...value.photos, ...Array.from(files, (f) => newPhoto(f, 0, f.name))]
    // Only as many photos as fit between the opening and the end card
    const room = Math.max(1, Math.floor((totalSec - 6) / 2.5))
    if (all.length > room) {
      setNote(`Video ini cukup untuk ${room} foto. Sisanya tidak ditambahkan.`)
      all.length = room
    }
    const step = Math.max(2.5, (totalSec - 6) / all.length)
    setPhotos(all.map((p, i) => ({ ...p, startSec: Math.round((3 + i * step) * 10) / 10 })))
  }

  const auto = async () => {
    const moments = pickMoments(cues, totalSec)
    if (!apiKey) return setNote('Isi API key Pexels dulu.')
    if (!moments.length) return setNote('Belum ada momen. Buat subtitle dulu di Editor.')
    setLoading(true)
    setNote('Mencari foto…')
    try {
      const found: KineticPhoto[] = []
      for (const m of moments) {
        const blob = await fetchPexelsPhoto(m.query, apiKey)
        if (blob) found.push(newPhoto(blob, m.startSec, m.query))
      }
      setPhotos(found)
      setNote(`${found.length} foto ditambahkan (sumber: Pexels).`)
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Gagal mengambil foto')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card padding="md" className="space-y-3">
      <label className="flex items-center gap-2 text-sm font-semibold text-cs-text">
        <input type="checkbox" checked={value.enabled} disabled={locked}
          onChange={(e) => onChange({ ...value, enabled: e.target.checked })} />
        Gaya Kinetik (zoom, foto, transisi, ajakan)
      </label>
      {value.enabled && (
        <>
          <input className={`${input} w-full`} placeholder="Teks ajakan di akhir" value={value.cta}
            disabled={locked} onChange={(e) => onChange({ ...value, cta: e.target.value })} />
          <input className={`${input} w-full`} placeholder="Teks pembuka (kosongkan jika tidak perlu)"
            value={value.intro ?? ''} disabled={locked}
            onChange={(e) => onChange({ ...value, intro: e.target.value })} />
          <input className={`${input} w-full`} placeholder="Link di layar akhir" value={value.link ?? ''}
            disabled={locked} onChange={(e) => onChange({ ...value, link: e.target.value })} />
          <label className="flex items-center gap-2 text-xs text-cs-text-muted">
            <input type="checkbox" checked={!!value.beforeAfter} disabled={locked}
              onChange={(e) => onChange({ ...value, beforeAfter: e.target.checked })} />
            Before/after di awal
          </label>
          <label className="block text-xs text-cs-text-muted">
            Tambah foto sendiri
            <input type="file" accept="image/*" multiple disabled={locked} className="mt-1 block text-xs"
              onChange={(e) => { addOwn(e.target.files); e.target.value = '' }} />
          </label>
          <div className="flex gap-2">
            <input className={`${input} flex-1 min-w-0`} type="password" placeholder="API key Pexels"
              value={apiKey}
              onChange={(e) => {
                setApiKey(e.target.value)
                try { localStorage.setItem(KEY, e.target.value) } catch { /* private mode */ }
              }} />
            <Button variant="outline" disabled={locked} onClick={auto}>Foto otomatis</Button>
          </div>
          {note && <p className="text-[11px] text-cs-text-muted">{note}</p>}
          {value.photos.map((p) => (
            <div key={p.id} className="flex items-center gap-2 text-xs text-cs-text-muted">
              <span className="flex-1 truncate">{p.label}</span>
              <input className={`${input} w-16`} type="number" min={0} step={0.5} value={p.startSec}
                aria-label="Detik mulai" disabled={locked}
                onChange={(e) => onChange({ ...value, photos: value.photos.map((x) =>
                  x.id === p.id ? { ...x, startSec: Number(e.target.value) } : x) })} />
              <label className="cursor-pointer text-cs-gold">
                Ganti
                <input type="file" accept="image/*" hidden disabled={locked}
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) setPhotos(value.photos.map((x) => (x.id === p.id ? { ...x, blob: f, label: f.name } : x)))
                  }} />
              </label>
              <button type="button" disabled={locked} className="text-cs-danger"
                onClick={() => setPhotos(value.photos.filter((x) => x.id !== p.id))}>
                Hapus
              </button>
            </div>
          ))}
        </>
      )}
    </Card>
  )
}
