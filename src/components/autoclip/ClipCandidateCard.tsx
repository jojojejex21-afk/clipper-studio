import { Play, Scissors, Sparkles, Clapperboard } from 'lucide-react'
import type { ClipCandidate } from '@/types'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { formatDuration } from '@/services/ffmpeg'

interface ClipCandidateCardProps {
  clip: ClipCandidate
  busy?: boolean
  onPreview: () => void
  onExport: () => void
  onOpenEditor: () => void
}

export function ClipCandidateCard({
  clip,
  busy,
  onPreview,
  onExport,
  onOpenEditor,
}: ClipCandidateCardProps) {
  return (
    <Card padding="md" className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-cs-text truncate">
            {clip.label}
          </p>
          <p className="text-[11px] text-cs-text-muted mt-0.5 font-mono">
            {formatDuration(clip.startSec)} → {formatDuration(clip.endSec)} ·{' '}
            {formatDuration(clip.durationSec)}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Sparkles className="h-3.5 w-3.5 text-cs-gold" />
          <span className="text-sm font-bold text-cs-gold tabular-nums">
            {clip.viralHint}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-1">
        {clip.reasons.map((r) => (
          <Badge key={r} variant="muted">
            {r.replace(/_/g, ' ')}
          </Badge>
        ))}
        <Badge variant="gold">score {clip.score.toFixed(2)}</Badge>
      </div>

      <div className="flex flex-wrap gap-2 mt-auto">
        <Button
          variant="primary"
          size="sm"
          leftIcon={<Clapperboard className="h-3.5 w-3.5" />}
          onClick={onOpenEditor}
          disabled={busy}
        >
          Buka di Editor
        </Button>
        <Button
          variant="secondary"
          size="sm"
          leftIcon={<Play className="h-3.5 w-3.5" />}
          onClick={onPreview}
          disabled={busy}
        >
          Preview
        </Button>
        <Button
          variant="outline"
          size="sm"
          leftIcon={<Scissors className="h-3.5 w-3.5" />}
          onClick={onExport}
          disabled={busy}
        >
          Potong & Unduh
        </Button>
      </div>
    </Card>
  )
}
