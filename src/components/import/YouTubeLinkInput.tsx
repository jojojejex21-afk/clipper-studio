import { useState } from 'react'
import { Link2, Loader2, ShieldCheck, AlertTriangle } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { fetchManyYouTube, splitLinkInput } from '@/services/youtube'
import type { YouTubeInfo } from '@/types'

interface YouTubeLinkInputProps {
  disabled?: boolean
  onImported: (items: YouTubeInfo[]) => void
  onStatus?: (msg: string) => void
}

export function YouTubeLinkInput({
  disabled,
  onImported,
  onStatus,
}: YouTubeLinkInputProps) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<string[]>([])

  const handleSubmit = async () => {
    const parts = splitLinkInput(text)
    if (!parts.length) {
      onStatus?.('Tempel minimal satu link YouTube.')
      return
    }

    setBusy(true)
    setErrors([])
    onStatus?.(`Mengambil info resmi (oEmbed) untuk ${parts.length} tautan…`)

    try {
      const { results } = await fetchManyYouTube(parts)
      const ok: YouTubeInfo[] = []
      const fail: string[] = []

      for (const r of results) {
        if (r.ok) ok.push(r.info)
        else fail.push(r.error + (r.videoId ? ` (${r.videoId})` : ''))
      }

      if (ok.length) {
        onImported(ok)
        setText('')
        onStatus?.(
          `${ok.length} video ditambahkan sebagai referensi.${
            fail.length ? ` ${fail.length} gagal.` : ''
          }`,
        )
      } else {
        onStatus?.('Tidak ada video yang berhasil diambil.')
      }
      setErrors(fail)
    } catch (e) {
      onStatus?.(e instanceof Error ? e.message : 'Gagal memproses link')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card padding="md">
      <div className="flex items-center gap-2 mb-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cs-purple/15 border border-cs-purple/30">
          <Link2 className="h-4 w-4 text-cs-purple" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-cs-text">Link YouTube</h3>
          <p className="text-[11px] text-cs-text-muted">
            Satu atau banyak link · info via oEmbed resmi
          </p>
        </div>
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={disabled || busy}
        placeholder={
          'Tempel link YouTube di sini…\nContoh:\nhttps://www.youtube.com/watch?v=...\nhttps://youtu.be/...\nhttps://www.youtube.com/shorts/...'
        }
        rows={4}
        className="w-full rounded-xl bg-cs-bg border border-cs-border px-3 py-2.5 text-sm text-cs-text placeholder:text-cs-text-dim focus:border-cs-gold/50 focus:outline-none resize-y min-h-[96px]"
      />

      <div className="mt-3 flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-between">
        <Button
          variant="primary"
          size="md"
          disabled={disabled || busy || !text.trim()}
          leftIcon={
            busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Link2 className="h-4 w-4" />
            )
          }
          onClick={handleSubmit}
        >
          {busy ? 'Mengambil info…' : 'Tambah dari YouTube'}
        </Button>
      </div>

      <div className="mt-3 flex items-start gap-2 rounded-xl bg-cs-bg border border-cs-border px-3 py-2.5">
        <ShieldCheck className="h-4 w-4 text-cs-success shrink-0 mt-0.5" />
        <p className="text-[11px] text-cs-text-muted leading-relaxed">
          <strong className="text-cs-text">Sumber sah saja.</strong> Aplikasi
          tidak mengunduh video dari YouTube. Hanya judul, thumbnail, dan embed
          resmi. Untuk trim/FFmpeg, lampirkan file yang Anda miliki haknya
          (mis. unduhan dari YouTube Studio jika Anda pemilik).
        </p>
      </div>

      {errors.length > 0 && (
        <div className="mt-3 space-y-1">
          {errors.map((e) => (
            <div
              key={e}
              className="flex items-start gap-2 text-[11px] text-cs-warning"
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>{e}</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}
