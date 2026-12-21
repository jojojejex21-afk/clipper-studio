import type { TimelineState } from '@/types'
import { TimelineRuler } from './TimelineRuler'
import { TimelineTrackRow } from './TimelineTrackRow'

interface TimelinePanelProps {
  timeline: TimelineState
  currentTime: number
  selectedClipId: string | null
  onSeek: (t: number) => void
  onSelectClip: (id: string | null) => void
  onMoveClip: (clipId: string, startSec: number) => void
  onZoom: (pxPerSec: number) => void
}

export function TimelinePanel({
  timeline,
  currentTime,
  selectedClipId,
  onSeek,
  onSelectClip,
  onMoveClip,
  onZoom,
}: TimelinePanelProps) {
  const width = Math.max(400, timeline.durationSec * timeline.pxPerSec + 80)

  return (
    <div className="rounded-2xl border border-cs-border bg-cs-surface overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-cs-border">
        <span className="text-xs font-semibold text-cs-text">Timeline</span>
        <div className="flex items-center gap-2 text-[11px] text-cs-text-muted">
          <button
            type="button"
            className="px-2 py-0.5 rounded border border-cs-border hover:text-cs-text"
            onClick={() => onZoom(Math.max(20, timeline.pxPerSec - 10))}
          >
            −
          </button>
          <span className="font-mono">{timeline.pxPerSec}px/s</span>
          <button
            type="button"
            className="px-2 py-0.5 rounded border border-cs-border hover:text-cs-text"
            onClick={() => onZoom(Math.min(120, timeline.pxPerSec + 10))}
          >
            +
          </button>
        </div>
      </div>

      <div className="flex max-h-64 overflow-auto">
        {/* Track labels */}
        <div className="sticky left-0 z-20 w-28 shrink-0 border-r border-cs-border bg-cs-surface">
          <div className="h-7 border-b border-cs-border" />
          {timeline.tracks.map((t) => (
            <div
              key={t.id}
              className="flex items-center px-2 text-[11px] text-cs-text-muted border-b border-cs-border/50"
              style={{ height: t.height }}
            >
              {t.name}
            </div>
          ))}
        </div>

        <div className="min-w-0 flex-1 overflow-x-auto" onClick={() => onSelectClip(null)}>
          <TimelineRuler
            durationSec={timeline.durationSec}
            pxPerSec={timeline.pxPerSec}
            currentTime={currentTime}
            onSeek={onSeek}
          />
          {timeline.tracks.map((track) => (
            <TimelineTrackRow
              key={track.id}
              track={track}
              clips={timeline.clips.filter((c) => c.trackId === track.id)}
              pxPerSec={timeline.pxPerSec}
              width={width}
              selectedId={selectedClipId}
              onSelect={onSelectClip}
              onMove={onMoveClip}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
