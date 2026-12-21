import { Trash2, Scissors, Download, Play, Link2, Paperclip } from 'lucide-react'
import type { ProjectSummary } from '@/types'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { formatBytes, formatDuration } from '@/services/ffmpeg'

interface ProjectCardProps {
  project: ProjectSummary
  selected?: boolean
  onSelect: () => void
  onRemove: () => void
  onTrim: () => void
  onAttachFile?: () => void
  onDownloadProcessed?: () => void
}

export function ProjectCard({
  project,
  selected,
  onSelect,
  onRemove,
  onTrim,
  onAttachFile,
  onDownloadProcessed,
}: ProjectCardProps) {
  const meta = project.metadata
  const isYt = project.sourceType === 'youtube'
  const thumb = project.youtube?.thumbnailUrl

  return (
    <Card
      padding="sm"
      className={[
        'transition-all',
        selected ? 'border-cs-gold/50 ring-1 ring-cs-gold/30' : '',
      ].join(' ')}
    >
      <button
        type="button"
        onClick={onSelect}
        className="w-full text-left flex gap-3"
      >
        <div className="relative h-16 w-24 shrink-0 rounded-lg overflow-hidden bg-cs-bg border border-cs-border">
          {project.previewUrl ? (
            <video
              src={project.previewUrl}
              muted
              playsInline
              preload="metadata"
              className="h-full w-full object-cover"
            />
          ) : thumb ? (
            <img
              src={thumb}
              alt=""
              className="h-full w-full object-cover"
              loading="lazy"
            />
          ) : (
            <div className="h-full w-full flex items-center justify-center text-cs-text-dim">
              {isYt ? <Link2 className="h-5 w-5" /> : <Play className="h-5 w-5" />}
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-cs-text truncate">
            {project.title}
          </p>
          <p className="text-[11px] text-cs-text-muted mt-0.5">
            {meta
              ? `${formatDuration(meta.durationSec)} · ${meta.width}×${meta.height} · ${formatBytes(meta.sizeBytes)}`
              : isYt
                ? project.youtube?.authorName || 'Referensi YouTube'
                : 'Metadata tidak tersedia'}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1">
            <Badge variant={isYt ? 'purple' : 'gold'}>
              {isYt ? 'YouTube' : 'Upload'}
            </Badge>
            <Badge
              variant={
                project.status === 'ready'
                  ? 'success'
                  : project.status === 'processing'
                    ? 'warning'
                    : project.status === 'draft'
                      ? 'muted'
                      : 'muted'
              }
            >
              {project.status}
            </Badge>
            {project.hasLocalFile && (
              <Badge variant="success">File lokal</Badge>
            )}
            {project.processedUrl && <Badge variant="purple">Trimmed</Badge>}
          </div>
        </div>
      </button>

      <div className="mt-2 flex flex-wrap gap-1.5 justify-end">
        {isYt && !project.hasLocalFile && onAttachFile && (
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Paperclip className="h-3.5 w-3.5" />}
            onClick={onAttachFile}
          >
            Lampirkan file
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          leftIcon={<Scissors className="h-3.5 w-3.5" />}
          onClick={onTrim}
          disabled={!project.hasLocalFile && !project.previewUrl}
        >
          Trim
        </Button>
        {project.processedUrl && onDownloadProcessed && (
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Download className="h-3.5 w-3.5" />}
            onClick={onDownloadProcessed}
          >
            Unduh
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          leftIcon={<Trash2 className="h-3.5 w-3.5" />}
          onClick={onRemove}
          className="text-cs-danger hover:text-cs-danger"
        >
          Hapus
        </Button>
      </div>
    </Card>
  )
}
