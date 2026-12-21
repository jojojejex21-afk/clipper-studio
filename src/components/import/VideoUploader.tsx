import { useCallback, useRef, useState } from 'react'
import { Upload, FileVideo, AlertCircle } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { ACCEPTED_VIDEO_EXT, ACCEPTED_VIDEO_TYPES, MAX_UPLOAD_LABEL } from '@/lib/constants'

interface VideoUploaderProps {
  disabled?: boolean
  onFiles: (files: File[]) => void
}

export function VideoUploader({ disabled, onFiles }: VideoUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const handleFiles = useCallback(
    (list: FileList | File[] | null) => {
      if (!list || disabled) return
      const files = Array.from(list).filter(
        (f) =>
          f.type.startsWith('video/') ||
          ACCEPTED_VIDEO_TYPES.includes(f.type) ||
          /\.(mp4|webm|mov|avi|mkv|3gp)$/i.test(f.name),
      )
      if (files.length) onFiles(files)
    },
    [disabled, onFiles],
  )

  return (
    <Card
      padding="lg"
      className={[
        'border-dashed transition-colors',
        dragging
          ? 'border-cs-gold bg-cs-gold/5'
          : 'border-cs-border hover:border-cs-border-hover',
        disabled ? 'opacity-60 pointer-events-none' : '',
      ].join(' ')}
    >
      <div
        role="button"
        tabIndex={0}
        aria-label="Unggah video"
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            inputRef.current?.click()
          }
        }}
        onClick={() => inputRef.current?.click()}
        onDragEnter={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          handleFiles(e.dataTransfer.files)
        }}
        className="flex flex-col items-center text-center py-4 sm:py-6 cursor-pointer"
      >
        <div
          className={[
            'flex h-14 w-14 items-center justify-center rounded-2xl border mb-4',
            dragging
              ? 'bg-cs-gold/20 border-cs-gold/40 text-cs-gold'
              : 'bg-cs-surface-2 border-cs-border text-cs-text-muted',
          ].join(' ')}
        >
          {dragging ? (
            <FileVideo className="h-7 w-7" />
          ) : (
            <Upload className="h-7 w-7" />
          )}
        </div>

        <p className="text-sm font-semibold text-cs-text">
          {dragging ? 'Lepas untuk mengunggah' : 'Seret video ke sini atau klik untuk pilih'}
        </p>
        <p className="text-xs text-cs-text-muted mt-1.5 max-w-sm leading-relaxed">
          MP4, WebM, MOV, MKV, AVI · Maks. disarankan {MAX_UPLOAD_LABEL} ·
          Pemrosesan 100% di perangkat Anda
        </p>

        <div className="mt-4 flex items-start gap-2 text-left max-w-md rounded-xl bg-cs-bg border border-cs-border px-3 py-2">
          <AlertCircle className="h-4 w-4 text-cs-warning shrink-0 mt-0.5" />
          <p className="text-[11px] text-cs-text-muted leading-relaxed">
            File tidak di-upload ke server. FFmpeg.wasm (~30 MB) diunduh sekali
            saat pertama kali memproses, lalu di-cache browser.
          </p>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={`${ACCEPTED_VIDEO_EXT},video/*`}
        multiple
        className="hidden"
        disabled={disabled}
        onChange={(e) => {
          handleFiles(e.target.files)
          e.target.value = ''
        }}
      />
    </Card>
  )
}
