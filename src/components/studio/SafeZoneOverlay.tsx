/** TikTok / Reels-ish safe zone guide on 9:16 preview */

interface SafeZoneOverlayProps {
  visible: boolean
}

export function SafeZoneOverlay({ visible }: SafeZoneOverlayProps) {
  if (!visible) return null
  return (
    <div className="pointer-events-none absolute inset-0 z-[5]">
      {/* Right UI column */}
      <div className="absolute right-0 top-[18%] bottom-[22%] w-[14%] border border-dashed border-cs-warning/40 bg-cs-warning/5 rounded-l-md" />
      {/* Bottom caption / UI */}
      <div className="absolute left-[4%] right-[18%] bottom-0 h-[16%] border border-dashed border-cs-warning/40 bg-cs-warning/5 rounded-t-md" />
      {/* Top username area */}
      <div className="absolute left-[4%] right-[20%] top-0 h-[10%] border border-dashed border-cs-warning/30 bg-cs-warning/5 rounded-b-md" />
      <span className="absolute left-2 bottom-[17%] text-[9px] text-cs-warning/80 font-mono">
        safe zone
      </span>
    </div>
  )
}
