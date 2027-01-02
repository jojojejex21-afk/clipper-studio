import { useEffect, useMemo, useState } from 'react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { useProjects } from '@/hooks/useProjects'
import { useFFmpeg } from '@/hooks/useFFmpeg'
import { analyzeMoments } from '@/services/momentEngine'
import { prepareOpusLayers } from '@/services/opusStyleClip'
import { exportComposition, PRESETS_9_16 } from '@/services/exportVideo'
import { fetchPexelsPhoto, pickMoments } from '@/services/autoPhotos'
import { loadState, saveState } from '@/services/persist'
import { HOOK_PRESETS, SUBTITLE_PRESETS, resolveSubtitleStyle } from '@/lib/styles'
import { VIDEO_TEMPLATES, type VideoTemplate } from '@/services/videoTemplates'

type Result = { name: string; blob: Blob }

/** One tap: upload → best moments → subtitles → template → finished clips. */
export function OneTapPanel() {
  const { createFromFile } = useProjects()
  const { buildMetadata, validateFile, load } = useFFmpeg()
  const [tplId, setTplId] = useState<VideoTemplate['id']>('glow')
  const [intro, setIntro] = useState('Masih ngedit berjam-jam?')
  const [link, setLink] = useState('Link di bio')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [results, setResults] = useState<Result[]>([])

  useEffect(() => {
    void loadState<Result[]>('onetap').then((r) => r && setResults(r))
  }, [])

  const urls = useMemo(() => results.map((r) => URL.createObjectURL(r.blob)), [results])
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls])

  const run = async (file: File) => {
    const invalid = validateFile(file)
    if (invalid) return setStatus(invalid)
    const tpl = VIDEO_TEMPLATES.find((t) => t.id === tplId)!
    setBusy(true)
    const done: Result[] = []
    try {
      setStatus('Membaca video…')
      await load()
      const meta = await buildMetadata(file)
      const project = createFromFile(file, meta)

      setStatus('Mencari momen terbaik…')
      const analysis = await analyzeMoments(project.id, file, meta.durationSec, {
        targetDuration: 30,
        maxClips: 3,
        enableScene: false,
        onProgress: (p) => setStatus(p.message),
      })
      // Short videos may have no candidate: use the opening part as one clip
      const clips = analysis.candidates.length
        ? analysis.candidates.slice(0, 3)
        : [{ startSec: 0, endSec: Math.min(60, meta.durationSec) }]

      let photoNote = ''
      let noSubs = 0
      for (const [i, clip] of clips.entries()) {
        const label = `Klip ${i + 1}/${clips.length}`
        const { cues, overlays } = await prepareOpusLayers({
          file,
          startSec: clip.startSec,
          endSec: clip.endSec,
          language: 'indonesian',
          onProgress: (m) => setStatus(`${label}: ${m}`),
        })
        const duration = clip.endSec - clip.startSec
        if (!cues.length) noSubs++

        const photos = []
        let key = ''
        try {
          key = localStorage.getItem('clipper-studio-pexels-key') ?? ''
        } catch { /* private mode */ }
        if (key) {
          try {
            for (const m of pickMoments(cues, duration)) {
              const blob = await fetchPexelsPhoto(m.query, key)
              if (blob) photos.push({ startSec: m.startSec, durSec: m.durSec, image: await createImageBitmap(blob) })
            }
          } catch {
            photoNote = ' Sebagian foto gagal diambil.'
          }
        }

        const hook = HOOK_PRESETS.find((p) => p.id === tpl.hook)
        const blob = await exportComposition({
          file,
          settings: { ...PRESETS_9_16['720p'], fps: 30, startSec: clip.startSec, maxDurationSec: duration },
          cues,
          style: {
            ...(SUBTITLE_PRESETS.find((p) => p.id === tpl.subtitle)?.style ?? resolveSubtitleStyle()),
            ...(tpl.highlight ? { highlightColor: tpl.highlight } : {}),
          },
          overlays: overlays
            .filter((o) => tpl.hook || o.kind !== 'hook')
            .map((o) => (o.kind === 'hook' ? { ...o, ...hook?.style } : o)),
          kinetic: {
            cta: tpl.cta,
            photos,
            intro: tpl.id === 'glow' ? intro.trim() : '',
            link: tpl.id === 'glow' ? link.trim() : '',
            beforeAfter: tpl.beforeAfter,
          },
          onProgress: (p) => setStatus(`${label}: ${p.message}`),
        })
        done.push({ name: `${project.title}-${i + 1}.webm`, blob })
        setResults([...done])
        await saveState('onetap', done)
      }
      setStatus(
        `Selesai: ${done.length} klip.${photoNote} ` +
          (noSubs
            ? `${noSubs} klip TANPA subtitle (transkripsi gagal atau tidak ada suara). Cek internet lalu coba lagi.`
            : 'Periksa subtitle sebelum diposting.'),
      )
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Proses gagal')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card padding="md" className="space-y-3">
      <h3 className="text-sm font-semibold text-cs-text">1. Pilih gaya</h3>
      <div className="flex flex-wrap gap-2">
        {VIDEO_TEMPLATES.map((t) => (
          <Button key={t.id} variant={t.id === tplId ? 'primary' : 'outline'} disabled={busy}
            onClick={() => setTplId(t.id)}>
            {t.label}
          </Button>
        ))}
      </div>
      {tplId === 'glow' && (
        <>
          <input className="w-full rounded-lg bg-cs-bg border border-cs-border px-2 py-1.5 text-xs text-cs-text"
            aria-label="Teks pembuka" value={intro} disabled={busy} onChange={(e) => setIntro(e.target.value)} />
          <input className="w-full rounded-lg bg-cs-bg border border-cs-border px-2 py-1.5 text-xs text-cs-text"
            aria-label="Link di akhir" value={link} disabled={busy} onChange={(e) => setLink(e.target.value)} />
        </>
      )}
      <label className="block text-xs text-cs-text-muted">
        2. Pilih video (maks. 200 MB). Proses langsung jalan, jangan tutup halaman ini.
        <input type="file" accept="video/*" disabled={busy} className="mt-1 block text-xs"
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) void run(f)
          }} />
      </label>
      {status && <p className="text-xs text-cs-gold">{status}</p>}
      {results.map((r, i) => (
        <div key={urls[i]} className="space-y-1">
          <video src={urls[i]} controls playsInline className="w-full max-w-[240px] rounded-xl bg-black" />
          <a href={urls[i]} download={r.name} className="text-xs text-cs-gold underline">Unduh {r.name}</a>
        </div>
      ))}
    </Card>
  )
}
