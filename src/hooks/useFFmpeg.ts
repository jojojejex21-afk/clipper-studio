import { useCallback, useRef, useState } from 'react'
import {
  getFFmpeg,
  isFFmpegLoaded,
  probeVideoElement,
  probeWithFFmpeg,
  trimVideo,
  terminateFFmpeg,
} from '@/services/ffmpeg'
import type { FFmpegLoadState, ProcessProgress, VideoMetadata } from '@/types'
import { MAX_UPLOAD_BYTES } from '@/lib/constants'

export function useFFmpeg() {
  const [loadState, setLoadState] = useState<FFmpegLoadState>(
    isFFmpegLoaded() ? 'ready' : 'idle',
  )
  const [loadError, setLoadError] = useState<string | null>(null)
  const [progress, setProgress] = useState<ProcessProgress | null>(null)
  const [logs, setLogs] = useState<string[]>([])
  const busyRef = useRef(false)

  const appendLog = useCallback((msg: string) => {
    setLogs((prev) => [...prev.slice(-80), msg])
  }, [])

  const load = useCallback(async () => {
    if (isFFmpegLoaded()) {
      setLoadState('ready')
      return
    }
    setLoadState('loading')
    setLoadError(null)
    setLogs([])
    try {
      await getFFmpeg(appendLog)
      setLoadState('ready')
    } catch (e) {
      const message =
        e instanceof Error ? e.message : 'Gagal memuat FFmpeg.wasm'
      setLoadError(message)
      setLoadState('error')
      throw e
    }
  }, [appendLog])

  const buildMetadata = useCallback(
    async (file: File, useFfmpegProbe = true): Promise<VideoMetadata> => {
      const basic = await probeVideoElement(file)
      let extra: Partial<VideoMetadata> = {}

      if (useFfmpegProbe) {
        try {
          if (!isFFmpegLoaded()) await load()
          extra = await probeWithFFmpeg(file, appendLog)
        } catch {
          // Codec info is optional; HTML5 probe is enough for Phase 2
        }
      }

      return {
        durationSec: basic.durationSec,
        width: basic.width,
        height: basic.height,
        sizeBytes: file.size,
        mimeType: file.type || 'video/mp4',
        fileName: file.name,
        ...extra,
      }
    },
    [load, appendLog],
  )

  const runTrim = useCallback(
    async (file: File, startSec: number, durationSec: number) => {
      if (busyRef.current) throw new Error('Pemrosesan sedang berjalan')
      busyRef.current = true
      setProgress({ ratio: 0 })
      try {
        if (!isFFmpegLoaded()) await load()
        const blob = await trimVideo(
          file,
          startSec,
          durationSec,
          (p) => setProgress(p),
          appendLog,
        )
        setProgress({ ratio: 1 })
        return blob
      } finally {
        busyRef.current = false
      }
    },
    [load, appendLog],
  )

  const validateFile = useCallback((file: File): string | null => {
    if (!file.type.startsWith('video/') && !/\.(mp4|webm|mov|avi|mkv|3gp)$/i.test(file.name)) {
      return 'File harus berupa video (MP4, WebM, MOV, dll).'
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return `File terlalu besar (${(file.size / 1024 / 1024).toFixed(0)} MB). Batas disarankan ${(MAX_UPLOAD_BYTES / 1024 / 1024).toFixed(0)} MB untuk stabilitas browser.`
    }
    if (file.size === 0) return 'File kosong.'
    return null
  }, [])

  return {
    loadState,
    loadError,
    progress,
    logs,
    load,
    buildMetadata,
    runTrim,
    validateFile,
    terminate: terminateFFmpeg,
    isBusy: () => busyRef.current,
  }
}
