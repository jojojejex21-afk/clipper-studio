import { useEffect, useMemo, useState } from 'react'
import {
  ClipboardList,
  Copy,
  Check,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Wand2,
} from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { useProjects } from '@/hooks/useProjects'
import { checkAgainstBrief, parseBrief } from '@/services/briefParser'
import { loadBrief, saveBrief, type SavedBrief } from '@/services/briefStore'

const SAMPLE = `Campaign Details
Category: SHOPBACK X DENSU (WAJIB ADA SEMATKAN LINK DI KOMEN)
Platforms: TikTok, Instagram, Facebook, YT Shorts
Languages: Indonesia
Campaign Mulai :10 Desember 2026
CPM 5.000
Payment Method: BCA (bank lain/dompet digital diperbolehkan)

WAJIB
📌Sematkan link download ini di column comment:
Cashback 20RB gratis jadi duit lagi
Download link bit.ly/sbclip pake kode SBCLIP

📌awal video detik 0-30 boleh membahas tentang densu di footage luar (tetap positif!
jika negatif tidak di approve)
📌pertengahan video detik 30-60 wajib membahas shopback (footage wajib yang
disediakan wajib masuk semua jangan di cut)
📌Gunakan QR join shopback di akhir video (INSTAGRAM, YT SHORTS, FACEBOOK)`

function CopyButton({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false)
  return (
    <Button
      variant="secondary"
      size="sm"
      leftIcon={done ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
          setDone(true)
          setTimeout(() => setDone(false), 1500)
        } catch {
          /* clipboard blocked */
        }
      }}
    >
      {done ? 'Tersalin' : label}
    </Button>
  )
}

export function BriefPage() {
  const { readyProjects, getTimelineState, getOverlays, getSubtitleTrack } = useProjects()
  const [saved, setSaved] = useState<SavedBrief>(loadBrief)
  const [draft, setDraft] = useState(saved.text)
  const [projectId, setProjectId] = useState('')

  useEffect(() => {
    saveBrief(saved)
  }, [saved])

  const brief = useMemo(() => (saved.text.trim() ? parseBrief(saved.text) : null), [saved.text])

  const project = readyProjects.find((p) => p.id === projectId) ?? readyProjects[0]
  const checks =
    brief && project
      ? checkAgainstBrief(brief, {
          timeline: getTimelineState(project.id) ?? null,
          hasSubtitles: !!getSubtitleTrack(project.id)?.cues.length,
          overlays: getOverlays(project.id),
        })
      : []

  const toggle = (id: string) =>
    setSaved((s) => ({ ...s, checks: { ...s.checks, [id]: !s.checks[id] } }))

  return (
    <div className="space-y-4 max-w-3xl">
      <div>
        <h2 className="text-lg font-semibold text-cs-text flex items-center gap-2">
          <ClipboardList className="h-5 w-5 text-cs-gold" />
          Brief Kampanye
        </h2>
        <p className="text-sm text-cs-text-muted mt-0.5">
          Tempel brief dari platform kampanye mana pun. Aplikasi mengambil aturannya
          dan mengecek klip Anda.
        </p>
      </div>

      <Card padding="md" className="space-y-3">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Tempel teks brief di sini…"
          rows={8}
          className="w-full rounded-lg bg-cs-bg border border-cs-border px-3 py-2 text-sm text-cs-text"
        />
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Wand2 className="h-3.5 w-3.5" />}
            disabled={!draft.trim()}
            onClick={() => setSaved({ text: draft, checks: {} })}
          >
            Analisis brief
          </Button>
          <Button variant="outline" size="sm" onClick={() => setDraft(SAMPLE)}>
            Isi contoh
          </Button>
          {saved.text && (
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<Trash2 className="h-3.5 w-3.5 text-cs-danger" />}
              onClick={() => {
                setDraft('')
                setSaved({ text: '', checks: {} })
              }}
            >
              Hapus
            </Button>
          )}
        </div>
        <p className="text-[11px] text-cs-text-dim">
          Dibaca dengan pola teks di perangkat Anda, bukan AI. Selalu cocokkan hasilnya
          dengan brief aslinya.
        </p>
      </Card>

      {brief && (
        <>
          <Card padding="md" className="space-y-2">
            <h3 className="text-sm font-semibold text-cs-text">Ringkasan</h3>
            {brief.category && <p className="text-sm text-cs-text">{brief.category}</p>}
            <div className="flex flex-wrap gap-1.5">
              {brief.platforms.map((p) => (
                <Badge key={p} variant="muted">{p}</Badge>
              ))}
            </div>
            <ul className="text-xs text-cs-text-muted space-y-1">
              {brief.language && <li>Bahasa: {brief.language}</li>}
              {brief.startDate && <li>Mulai: {brief.startDate}</li>}
              {brief.cpm && <li>CPM: {brief.cpm}</li>}
              {brief.payment && <li>Pembayaran: {brief.payment}</li>}
            </ul>
          </Card>

          {brief.segments.length > 0 && (
            <Card padding="md" className="space-y-2">
              <h3 className="text-sm font-semibold text-cs-text">Struktur video</h3>
              {brief.segments.map((s) => (
                <div
                  key={`${s.fromSec}-${s.toSec}`}
                  className="rounded-lg border border-cs-border p-2.5 space-y-1"
                >
                  <div className="flex items-center gap-2">
                    <Badge variant="muted">
                      {s.fromSec}–{s.toSec} dtk
                    </Badge>
                    {s.mustKeep && <Badge variant="success">Jangan di-cut</Badge>}
                  </div>
                  <p className="text-sm text-cs-text-muted">{s.text}</p>
                </div>
              ))}
            </Card>
          )}

          {brief.rules.length > 0 && (
            <Card padding="md" className="space-y-2">
              <h3 className="text-sm font-semibold text-cs-text">Checklist aturan</h3>
              {brief.rules.map((r) => (
                <label key={r.id} className="flex items-start gap-2 text-sm text-cs-text-muted">
                  <input
                    type="checkbox"
                    checked={!!saved.checks[r.id]}
                    onChange={() => toggle(r.id)}
                    className="mt-1 accent-cs-gold h-4 w-4"
                  />
                  <span className={saved.checks[r.id] ? 'line-through opacity-60' : ''}>
                    {r.text}
                  </span>
                </label>
              ))}
            </Card>
          )}

          {(brief.commentText || brief.links.length > 0 || brief.codes.length > 0) && (
            <Card padding="md" className="space-y-2">
              <h3 className="text-sm font-semibold text-cs-text">Teks untuk komentar</h3>
              {brief.commentText && (
                <>
                  <pre className="whitespace-pre-wrap text-sm text-cs-text bg-cs-bg border border-cs-border rounded-lg p-2.5">
                    {brief.commentText}
                  </pre>
                  <CopyButton value={brief.commentText} label="Salin teks komentar" />
                </>
              )}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {[...brief.links, ...brief.codes, ...brief.hashtags, ...brief.mentions].map(
                  (x) => (
                    <Badge key={x} variant="muted">{x}</Badge>
                  ),
                )}
              </div>
            </Card>
          )}

          <Card padding="md" className="space-y-2">
            <h3 className="text-sm font-semibold text-cs-text">Cek klip terhadap brief</h3>
            {readyProjects.length === 0 ? (
              <p className="text-sm text-cs-text-muted">
                Impor video di halaman Import, lalu buka Editor untuk mengecek.
              </p>
            ) : (
              <>
                <select
                  className="w-full rounded-lg bg-cs-bg border border-cs-border px-2 py-1.5 text-sm text-cs-text"
                  value={project?.id ?? ''}
                  onChange={(e) => setProjectId(e.target.value)}
                >
                  {readyProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
                {checks.length === 0 ? (
                  <p className="text-sm text-cs-text-muted">
                    Buka klip ini di Editor sekali, lalu kembali ke sini.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {checks.map((c) => (
                      <li key={c.id} className="flex items-start gap-2 text-sm">
                        {c.status === 'ok' ? (
                          <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-cs-success" />
                        ) : c.status === 'warn' ? (
                          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-cs-warning" />
                        ) : (
                          <XCircle className="h-4 w-4 mt-0.5 shrink-0 text-cs-danger" />
                        )}
                        <span>
                          <span className="text-cs-text">{c.label}</span>
                          <span className="block text-xs text-cs-text-muted">{c.detail}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </Card>
        </>
      )}
    </div>
  )
}
