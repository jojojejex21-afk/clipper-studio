import { useCallback, useRef, useState } from 'react'
import {
  Cpu,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Film,
  Upload,
  Link2,
} from 'lucide-react'
import { VideoUploader } from '@/components/import/VideoUploader'
import { VideoMetaPanel } from '@/components/import/VideoMetaPanel'
import { ProjectCard } from '@/components/import/ProjectCard'
import { TrimPanel } from '@/components/import/TrimPanel'
import { YouTubeLinkInput } from '@/components/import/YouTubeLinkInput'
import { YouTubeEmbed } from '@/components/import/YouTubeEmbed'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { useFFmpeg } from '@/hooks/useFFmpeg'
import { useProjects } from '@/hooks/useProjects'
import type { YouTubeInfo } from '@/types'
import { ACCEPTED_VIDEO_EXT } from '@/lib/constants'

type Tab = 'upload' | 'youtube'

export function ImportPage() {
  const {
    loadState,
    loadError,
    progress,
    logs,
    load,
    buildMetadata,
    runTrim,
    validateFile,
  } = useFFmpeg()

  const {
    projects,
    createFromFile,
    createFromYouTube,
    attachLocalFile,
    remove,
    getFile,
    setProcessedBlob,
    update,
  } = useProjects()

  const [tab, setTab] = useState<Tab>('upload')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [busyUpload, setBusyUpload] = useState(false)
  const [busyTrim, setBusyTrim] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const attachInputRef = useRef<HTMLInputElement>(null)
  const attachTargetId = useRef<string | null>(null)

  const selected =
    projects.find((p) => p.id === selectedId) ?? projects[0] ?? null

  const handleFiles = useCallback(
    async (files: File[]) => {
      setBusyUpload(true)
      setStatusMsg(null)
      try {
        for (const file of files) {
          const err = validateFile(file)
          if (err) {
            setStatusMsg(err)
            continue
          }
          setStatusMsg(`Membaca metadata: ${file.name}…`)
          const metadata = await buildMetadata(file, loadState === 'ready')
          const project = createFromFile(file, metadata)
          setSelectedId(project.id)
          setStatusMsg(`Berhasil: ${file.name}`)
        }
      } catch (e) {
        setStatusMsg(e instanceof Error ? e.message : 'Gagal memproses file')
      } finally {
        setBusyUpload(false)
      }
    },
    [validateFile, buildMetadata, createFromFile, loadState],
  )

  const handleYouTubeImported = (items: YouTubeInfo[]) => {
    let lastId: string | null = null
    for (const info of items) {
      const p = createFromYouTube(info)
      lastId = p.id
    }
    if (lastId) setSelectedId(lastId)
  }

  const openAttach = (projectId: string) => {
    attachTargetId.current = projectId
    attachInputRef.current?.click()
  }

  const handleAttachChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0]
    const targetId = attachTargetId.current
    e.target.value = ''
    if (!file || !targetId) return

    const err = validateFile(file)
    if (err) {
      setStatusMsg(err)
      return
    }

    setBusyUpload(true)
    setStatusMsg(`Melampirkan file ke proyek…`)
    try {
      const metadata = await buildMetadata(file, loadState === 'ready')
      attachLocalFile(targetId, file, metadata)
      setSelectedId(targetId)
      setStatusMsg(
        'File lokal dilampirkan. Trim/FFmpeg siap. Pastikan Anda memiliki hak atas file ini.',
      )
    } catch (err2) {
      setStatusMsg(err2 instanceof Error ? err2.message : 'Gagal melampirkan')
    } finally {
      setBusyUpload(false)
    }
  }

  const handleLoadEngine = async () => {
    setStatusMsg('Mengunduh & memuat FFmpeg.wasm (~30 MB, sekali saja)…')
    try {
      await load()
      setStatusMsg('FFmpeg siap. Codec probe & trim tersedia.')
    } catch {
      setStatusMsg(loadError ?? 'Gagal memuat FFmpeg')
    }
  }

  const handleTrim = async (startSec: number, durationSec: number) => {
    if (!selected) return
    const file = getFile(selected.id)
    if (!file) {
      setStatusMsg(
        selected.sourceType === 'youtube'
          ? 'Proyek YouTube belum punya file lokal. Lampirkan file yang Anda izinkan proses.'
          : 'File sumber tidak ada di memori. Unggah ulang setelah refresh.',
      )
      return
    }
    setBusyTrim(true)
    update(selected.id, { status: 'processing' })
    setStatusMsg('Menjalankan trim FFmpeg…')
    try {
      if (loadState !== 'ready') await load()
      const blob = await runTrim(file, startSec, durationSec)
      setProcessedBlob(selected.id, blob)
      setStatusMsg(
        `Trim selesai (${(blob.size / 1024 / 1024).toFixed(1)} MB). Anda bisa mengunduh hasilnya.`,
      )
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Trim gagal'
      update(selected.id, { status: 'error', errorMessage: msg })
      setStatusMsg(msg)
    } finally {
      setBusyTrim(false)
    }
  }

  const downloadProcessed = (projectId?: string) => {
    const p = projectId
      ? projects.find((x) => x.id === projectId)
      : selected
    if (!p?.processedUrl) return
    const a = document.createElement('a')
    a.href = p.processedUrl
    a.download = `${p.title}-trim.mp4`
    a.click()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-cs-text">Import</h2>
          <p className="text-sm text-cs-text-muted mt-0.5">
            Upload lokal · Link YouTube (oEmbed sah) · Trim FFmpeg
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={
              loadState === 'ready'
                ? 'success'
                : loadState === 'loading'
                  ? 'warning'
                  : loadState === 'error'
                    ? 'muted'
                    : 'purple'
            }
          >
            <Cpu className="h-3 w-3" />
            FFmpeg:{' '}
            {loadState === 'ready'
              ? 'Siap'
              : loadState === 'loading'
                ? 'Memuat…'
                : loadState === 'error'
                  ? 'Error'
                  : 'Belum dimuat'}
          </Badge>
          {loadState !== 'ready' && (
            <Button
              variant="outline"
              size="sm"
              disabled={loadState === 'loading'}
              leftIcon={
                loadState === 'loading' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Cpu className="h-3.5 w-3.5" />
                )
              }
              onClick={handleLoadEngine}
            >
              Muat Engine
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 rounded-xl bg-cs-surface border border-cs-border w-fit">
        <button
          type="button"
          onClick={() => setTab('upload')}
          className={[
            'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors',
            tab === 'upload'
              ? 'bg-cs-gold/15 text-cs-gold'
              : 'text-cs-text-muted hover:text-cs-text',
          ].join(' ')}
        >
          <Upload className="h-4 w-4" />
          Upload
        </button>
        <button
          type="button"
          onClick={() => setTab('youtube')}
          className={[
            'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors',
            tab === 'youtube'
              ? 'bg-cs-purple/15 text-cs-purple'
              : 'text-cs-text-muted hover:text-cs-text',
          ].join(' ')}
        >
          <Link2 className="h-4 w-4" />
          YouTube
        </button>
      </div>

      {statusMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-cs-border bg-cs-surface px-3 py-2.5 text-sm text-cs-text-muted">
          {busyUpload || busyTrim ? (
            <Loader2 className="h-4 w-4 animate-spin text-cs-gold shrink-0 mt-0.5" />
          ) : loadState === 'error' ? (
            <AlertTriangle className="h-4 w-4 text-cs-warning shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-cs-success shrink-0 mt-0.5" />
          )}
          <span>{statusMsg}</span>
        </div>
      )}

      {tab === 'upload' ? (
        <VideoUploader disabled={busyUpload} onFiles={handleFiles} />
      ) : (
        <YouTubeLinkInput
          disabled={busyUpload}
          onImported={handleYouTubeImported}
          onStatus={setStatusMsg}
        />
      )}

      <input
        ref={attachInputRef}
        type="file"
        accept={`${ACCEPTED_VIDEO_EXT},video/*`}
        className="hidden"
        onChange={handleAttachChange}
      />

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 lg:gap-6">
        <div className="lg:col-span-2 space-y-3">
          <h3 className="text-sm font-semibold text-cs-text">
            Proyek ({projects.length})
          </h3>
          {projects.length === 0 ? (
            <Card padding="md" className="text-center">
              <Film className="h-8 w-8 text-cs-text-dim mx-auto mb-2" />
              <p className="text-sm text-cs-text-muted">
                Belum ada proyek. Unggah video atau tambah link YouTube.
              </p>
            </Card>
          ) : (
            <div className="space-y-2">
              {projects.map((p) => (
                <ProjectCard
                  key={p.id}
                  project={p}
                  selected={selected?.id === p.id}
                  onSelect={() => setSelectedId(p.id)}
                  onRemove={() => {
                    remove(p.id)
                    if (selectedId === p.id) setSelectedId(null)
                  }}
                  onTrim={() => setSelectedId(p.id)}
                  onAttachFile={
                    p.sourceType === 'youtube' && !p.hasLocalFile
                      ? () => openAttach(p.id)
                      : undefined
                  }
                  onDownloadProcessed={
                    p.processedUrl
                      ? () => downloadProcessed(p.id)
                      : undefined
                  }
                />
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-3 space-y-4">
          {selected ? (
            <>
              {/* Preview: local file OR YouTube embed */}
              {selected.previewUrl || selected.processedUrl ? (
                <Card padding="none" className="overflow-hidden">
                  <video
                    key={selected.processedUrl ?? selected.previewUrl}
                    src={selected.processedUrl ?? selected.previewUrl}
                    controls
                    playsInline
                    className="w-full max-h-[360px] bg-black"
                  />
                </Card>
              ) : selected.youtube ? (
                <Card padding="md">
                  <YouTubeEmbed info={selected.youtube} />
                  <p className="mt-3 text-xs text-cs-text-muted leading-relaxed border-t border-cs-border pt-3">
                    Ini embed resmi YouTube (bukan file di perangkat). Untuk
                    memotong dengan FFmpeg, gunakan{' '}
                    <strong className="text-cs-text">Lampirkan file</strong>{' '}
                    dengan video yang Anda miliki haknya.
                  </p>
                  <div className="mt-3">
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<Upload className="h-3.5 w-3.5" />}
                      onClick={() => openAttach(selected.id)}
                    >
                      Lampirkan file lokal
                    </Button>
                  </div>
                </Card>
              ) : null}

              {selected.metadata && (
                <Card padding="md">
                  <h3 className="text-sm font-semibold text-cs-text mb-3">
                    Metadata — {selected.title}
                  </h3>
                  <VideoMetaPanel metadata={selected.metadata} />
                </Card>
              )}

              {selected.metadata && selected.hasLocalFile && (
                <TrimPanel
                  durationSec={selected.metadata.durationSec}
                  busy={busyTrim}
                  progress={progress}
                  onTrim={handleTrim}
                />
              )}
            </>
          ) : (
            <Card
              padding="lg"
              className="text-center min-h-[200px] flex flex-col items-center justify-center"
            >
              <p className="text-sm text-cs-text-muted">
                Pilih atau tambah sumber untuk melihat preview.
              </p>
            </Card>
          )}

          {(logs.length > 0 || loadState === 'ready') && (
            <Card padding="md">
              <button
                type="button"
                className="text-xs font-medium text-cs-text-muted hover:text-cs-text"
                onClick={() => setShowLogs((v) => !v)}
              >
                {showLogs ? 'Sembunyikan' : 'Tampilkan'} log FFmpeg (
                {logs.length})
              </button>
              {showLogs && (
                <pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-cs-bg border border-cs-border p-2 text-[10px] font-mono text-cs-text-dim whitespace-pre-wrap">
                  {logs.length ? logs.join('\n') : 'Belum ada log.'}
                </pre>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
