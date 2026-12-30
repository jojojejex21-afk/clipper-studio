/**
 * Memory-friendly audio extraction via FFmpeg.wasm + WORKERFS.
 * Supports multi-segment extract in one mount (critical for 30–60 min videos).
 */

import { FFFSType } from '@ffmpeg/ffmpeg'
import { getFFmpeg } from '@/services/ffmpeg'

export type ExtractOptions = {
  sampleRate: number
  maxSeconds?: number | null
  startSec?: number
  signal?: AbortSignal
}

export type SegmentSpec = {
  startSec: number
  maxSeconds: number
}

function assertNotAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw new DOMException('Dibatalkan', 'AbortError')
}

function s16leToFloat32(data: Uint8Array): Float32Array {
  const n = Math.floor(data.byteLength / 2)
  const view = new DataView(data.buffer, data.byteOffset, n * 2)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) out[i] = view.getInt16(i * 2, true) / 32768
  return out
}

/** Single segment mono Float32 PCM. */
export async function extractMonoPcm(
  file: File,
  { sampleRate, maxSeconds = null, startSec = 0, signal }: ExtractOptions,
): Promise<Float32Array> {
  const parts = await extractMonoPcmSegments(file, sampleRate, [
    { startSec, maxSeconds: maxSeconds ?? 99999 },
  ], signal)
  return parts[0] ?? new Float32Array(0)
}

/**
 * Extract many short windows with ONE mount — much faster for long videos.
 * Uses input-seek (-ss before -i) so FFmpeg does not decode from t=0 each time.
 */
export async function extractMonoPcmSegments(
  file: File,
  sampleRate: number,
  segments: SegmentSpec[],
  signal?: AbortSignal,
  onSegment?: (index: number, total: number) => void,
): Promise<Float32Array[]> {
  assertNotAborted(signal)
  if (!segments.length) return []

  const ffmpeg = await getFFmpeg()
  assertNotAborted(signal)

  const mountDir = `/in_${Date.now().toString(36)}`
  let mounted = false
  const outNames: string[] = []

  try {
    await ffmpeg.createDir(mountDir)
    await ffmpeg.mount(FFFSType.WORKERFS, { files: [file] }, mountDir)
    mounted = true

    const results: Float32Array[] = []

    for (let i = 0; i < segments.length; i++) {
      assertNotAborted(signal)
      onSegment?.(i, segments.length)
      const { startSec, maxSeconds } = segments[i]
      const outName = `pcm_${i}_${Date.now().toString(36)}.raw`
      outNames.push(outName)

      const args: string[] = [
        '-ss',
        String(Math.max(0, startSec)),
        '-i',
        `${mountDir}/${file.name}`,
        '-t',
        String(Math.max(1, maxSeconds)),
        '-vn',
        '-ac',
        '1',
        '-ar',
        String(sampleRate),
        '-f',
        's16le',
        '-y',
        outName,
      ]

      const code = await ffmpeg.exec(args)
      if (code !== 0) {
        results.push(new Float32Array(0))
        continue
      }
      assertNotAborted(signal)
      const data = (await ffmpeg.readFile(outName)) as Uint8Array
      results.push(s16leToFloat32(data))
      await ffmpeg.deleteFile(outName).catch(() => undefined)
    }

    return results
  } finally {
    for (const n of outNames) {
      await ffmpeg.deleteFile(n).catch(() => undefined)
    }
    if (mounted) await ffmpeg.unmount(mountDir).catch(() => undefined)
    await ffmpeg.deleteDir(mountDir).catch(() => undefined)
  }
}
