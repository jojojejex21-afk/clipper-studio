import { ExternalLink } from 'lucide-react'
import type { YouTubeInfo } from '@/types'
import { embedUrl } from '@/services/youtube'
import { Badge } from '@/components/ui/Badge'

interface YouTubeEmbedProps {
  info: YouTubeInfo
}

export function YouTubeEmbed({ info }: YouTubeEmbedProps) {
  return (
    <div className="space-y-3">
      <div className="aspect-video w-full overflow-hidden rounded-xl border border-cs-border bg-black">
        <iframe
          title={info.title}
          src={embedUrl(info.videoId)}
          className="h-full w-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="purple">YouTube</Badge>
        {info.authorName && (
          <Badge variant="muted">{info.authorName}</Badge>
        )}
        <a
          href={info.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs text-cs-gold hover:underline"
        >
          Buka di YouTube
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
      <p className="text-sm font-medium text-cs-text">{info.title}</p>
    </div>
  )
}
