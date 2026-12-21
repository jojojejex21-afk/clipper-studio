import type { TimelineClip, TimelineTrack } from '@/types'

interface TimelineTrackRowProps {
  track: TimelineTrack
  clips: TimelineClip[]
  pxPerSec: number
  width: number
  selectedId: string | null
  onSelect: (id: string) => void
  onMove: (clipId: string, startSec: number) => void
}

export function TimelineTrackRow({
  track,
  clips,
  pxPerSec,
  width,
  selectedId,
  onSelect,
  onMove,
}: TimelineTrackRowProps) {
  return (
    <div
      className="relative border-b border-cs-border/50 bg-cs-surface/50"
      style={{ height: track.height, width }}
    >
      {clips.map((clip) => (
        <div
          key={clip.id}
          role="button"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation()
            onSelect(clip.id)
          }}
          onPointerDown={(e) => {
            if (track.locked) return
            e.preventDefault()
            onSelect(clip.id)
            const startX = e.clientX
            const orig = clip.startSec
            const onMovePtr = (ev: PointerEvent) => {
              const dx = ev.clientX - startX
              onMove(clip.id, Math.max(0, orig + dx / pxPerSec))
            }
            const onUp = () => {
              window.removeEventListener('pointermove', onMovePtr)
              window.removeEventListener('pointerup', onUp)
            }
            window.addEventListener('pointermove', onMovePtr)
            window.addEventListener('pointerup', onUp)
          }}
          className={[
            'absolute top-1 bottom-1 rounded-md px-1.5 overflow-hidden cursor-grab active:cursor-grabbing',
            'border text-[10px] font-medium text-cs-bg truncate flex items-center',
            selectedId === clip.id ? 'ring-2 ring-white/80 z-10' : '',
          ].join(' ')}
          style={{
            left: clip.startSec * pxPerSec,
            width: Math.max(8, clip.durationSec * pxPerSec),
            backgroundColor: clip.color || '#D4AF37',
            borderColor: 'rgba(0,0,0,0.25)',
            opacity: track.muted ? 0.4 : 1,
          }}
          title={clip.label}
        >
          {clip.label}
        </div>
      ))}
    </div>
  )
}
