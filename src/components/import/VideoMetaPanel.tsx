import { Clock, Maximize2, HardDrive, Film, Gauge } from 'lucide-react'
import type { VideoMetadata } from '@/types'
import { formatBytes, formatDuration } from '@/services/ffmpeg'
import { Badge } from '@/components/ui/Badge'

interface VideoMetaPanelProps {
  metadata: VideoMetadata
}

export function VideoMetaPanel({ metadata }: VideoMetaPanelProps) {
  const items = [
    {
      icon: Clock,
      label: 'Durasi',
      value: formatDuration(metadata.durationSec),
    },
    {
      icon: Maximize2,
      label: 'Resolusi',
      value:
        metadata.width && metadata.height
          ? `${metadata.width}×${metadata.height}`
          : '—',
    },
    {
      icon: HardDrive,
      label: 'Ukuran',
      value: formatBytes(metadata.sizeBytes),
    },
    {
      icon: Film,
      label: 'Video codec',
      value: metadata.videoCodec ?? '—',
    },
    {
      icon: Film,
      label: 'Audio codec',
      value: metadata.audioCodec ?? '—',
    },
    {
      icon: Gauge,
      label: 'FPS',
      value: metadata.fps ? String(metadata.fps) : '—',
    },
  ]

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="gold">{metadata.mimeType || 'video'}</Badge>
        {metadata.bitrate && <Badge variant="muted">{metadata.bitrate}</Badge>}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {items.map((it) => (
          <div
            key={it.label}
            className="rounded-xl bg-cs-bg border border-cs-border px-3 py-2.5"
          >
            <div className="flex items-center gap-1.5 text-cs-text-dim mb-1">
              <it.icon className="h-3.5 w-3.5" />
              <span className="text-[10px] uppercase tracking-wide font-medium">
                {it.label}
              </span>
            </div>
            <p className="text-sm font-semibold text-cs-text tabular-nums truncate">
              {it.value}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}
