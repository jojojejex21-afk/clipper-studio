import { useCallback, useRef, useState } from 'react'
import {
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Film,
} from 'lucide-react'
import { VideoUploader } from '@/components/import/VideoUploader'
import { VideoMetaPanel } from '@/components/import/VideoMetaPanel'
import { ProjectCard } from '@/components/import/ProjectCard'
import { TrimPanel } from '@/components/import/TrimPanel'
import { Card } from '@/components/ui/Card'
import { useFFmpeg } from '@/hooks/useFFmpeg'
import { useProjects } from '@/hooks/useProjects'
import { ACCEPTED_VIDEO_EXT } from '@/lib/constants'


export function ImportPage() {
  const {
    loadState,
    progress,
    load,
    buildMetadata,
    runTrim,
    validateFile,
  } = useFFmpeg()

  const {
    projects,
    createFromFile,
    attachLocalFile,
    remove,
    getFile,
    setProcessedBlob,
    update,
  } = useProjects()

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [busyUpload, setBusyUpload] = useState(false)
  const [busyTrim, setBusyTrim] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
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
        'Video siap dipotong. Pastikan Anda memiliki hak atas file ini.',
      )
    } catch (err2) {
      setStatusMsg(err2 instanceof Error ? err2.message : 'Gagal melampirkan')
    } finally {
      setBusyUpload(false)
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
    setStatusMsg('Memotong video…')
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
          <h2 className="text-lg font-semibold text-cs-text">Video</h2>
          <p className="text-sm text-cs-text-muted mt-0.5">
            Unggah video, lalu potong bagian yang kamu mau.
          </p>
        </div>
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

      <VideoUploader disabled={busyUpload} onFiles={handleFiles} />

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
                Belum ada video. Unggah dulu di atas.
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
              ) : null}

              {selected.metadata && (
                <Card padding="md">
                  <h3 className="text-sm font-semibold text-cs-text mb-3">
                    Info video: {selected.title}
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

        </div>
      </div>
    </div>
  )
}
