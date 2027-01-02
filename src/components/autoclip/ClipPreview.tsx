import { useEffect, useRef, useState } from 'react'
import { Play, Pause } from 'lucide-react'
import { SubtitleOverlay } from '@/components/studio/SubtitleOverlay'
import { OverlayLayer } from '@/components/studio/OverlayLayer'
import type { ClipCandidate, OverlayItem, SubtitleCue, SubtitleStyle } from '@/types'

interface ClipPreviewProps {
  src: string
  clip: ClipCandidate
  cues: SubtitleCue[]
  style: SubtitleStyle
  /** Hook/watermark in SOURCE time, same look as Export */
  overlays: OverlayItem[]
}

/**
 * Plays only the candidate's range, looping, in 9:16 with the same subtitle
 * and hook rendering that Export uses. Nothing is cut or re-encoded.
 */
export function ClipPreview({ src, clip, cues, style, overlays }: ClipPreviewProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [t, setT] = useState(clip.startSec)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    const go = () => {
      v.currentTime = clip.startSec
      setT(clip.startSec)
    }
    if (v.readyState >= 1) go()
    else v.addEventListener('loadedmetadata', go, { once: true })
    return () => v.removeEventListener('loadedmetadata', go)
  }, [clip.id, clip.startSec])

  useEffect(() => {
    if (!playing) return
    let raf = 0
    const tick = () => {
      const v = videoRef.current
      if (v) {
        if (v.currentTime >= clip.endSec - 0.05 || v.currentTime < clip.startSec - 0.5) {
          v.currentTime = clip.startSec
        }
        setT(v.currentTime)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, clip.startSec, clip.endSec])

  // Stop playing when the preview is closed
  useEffect(() => {
    const v = videoRef.current
    return () => v?.pause()
  }, [])

  const toggle = () => {
    const v = videoRef.current
    if (!v) return
    if (v.paused) {
      if (v.currentTime < clip.startSec - 0.1 || v.currentTime >= clip.endSec - 0.05) {
        v.currentTime = clip.startSec
      }
      v.play().then(
        () => setPlaying(true),
        () => setPlaying(false),
      )
    } else {
      v.pause()
      setPlaying(false)
    }
  }

  const ratio = Math.min(1, Math.max(0, (t - clip.startSec) / Math.max(0.1, clip.durationSec)))

  return (
    <div className="relative mx-auto w-full max-w-[300px] aspect-[9/16] bg-black rounded-xl overflow-hidden">
      <video
        ref={videoRef}
        src={src}
        playsInline
        preload="auto"
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="pointer-events-none absolute inset-0">
        <OverlayLayer items={overlays} currentTime={t} />
        <SubtitleOverlay cues={cues} style={style} currentTime={t} />
      </div>
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? 'Jeda' : 'Putar'}
        className="absolute inset-0 z-10 flex items-center justify-center"
      >
        {!playing && (
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-black/55 text-white">
            <Play className="h-7 w-7" />
          </span>
        )}
        {playing && (
          <span className="absolute right-2 top-2 rounded-full bg-black/40 p-1.5 text-white opacity-70">
            <Pause className="h-4 w-4" />
          </span>
        )}
      </button>
      <div className="absolute inset-x-0 bottom-0 z-20 h-1 bg-white/20">
        <div className="h-full bg-cs-gold" style={{ width: `${ratio * 100}%` }} />
      </div>
    </div>
  )
}
