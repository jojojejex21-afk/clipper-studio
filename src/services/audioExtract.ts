/**
 * Memory-friendly audio extraction.
 *
 * Instead of reading the whole video into an ArrayBuffer and decoding it with
 * Web Audio (peak RAM ≈ file + copy + 44.1 kHz float PCM), we let FFmpeg.wasm
 * read the file through WORKERFS (no copy of the input) and emit small mono
 * PCM (s16le) at a low sample rate.
 */

import { FFFSType } from '@ffmpeg/ffmpeg'
import { getFFmpeg } from '@/services/ffmpeg'

export type ExtractOptions = {
  sampleRate: number
  /** Only read the first N seconds (null = whole file) */
  maxSeconds?: number | null
  /** Start reading at this position (fast seek) */
  startSec?: number
  signal?: AbortSignal
}

function assertNotAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw new DOMException('Dibatalkan', 'AbortError')
}

/** Mono Float32 PCM in [-1, 1] at `sampleRate`. */
export async function extractMonoPcm(
  file: File,
  { sampleRate, maxSeconds = null, startSec = 0, signal }: ExtractOptions,
): Promise<Float32Array> {
  assertNotAborted(signal)
  const ffmpeg = await getFFmpeg()
  assertNotAborted(signal)

  const mountDir = `/in_${Date.now().toString(36)}`
  const outName = `pcm_${Date.now().toString(36)}.raw`
  let mounted = false

  try {
    await ffmpeg.createDir(mountDir)
    await ffmpeg.mount(FFFSType.WORKERFS, { files: [file] }, mountDir)
    mounted = true

    const args: string[] = []
    if (startSec > 0) args.push('-ss', String(startSec))
    args.push('-i', `${mountDir}/${file.name}`)
    if (maxSeconds != null) args.push('-t', String(maxSeconds))
    args.push('-vn', '-ac', '1', '-ar', String(sampleRate), '-f', 's16le', outName)

    const code = await ffmpeg.exec(args)
    if (code !== 0) throw new Error('FFmpeg gagal mengekstrak audio')
    assertNotAborted(signal)

    const data = (await ffmpeg.readFile(outName)) as Uint8Array
    const n = Math.floor(data.byteLength / 2)
    const view = new DataView(data.buffer, data.byteOffset, n * 2)
    const out = new Float32Array(n)
    for (let i = 0; i < n; i++) out[i] = view.getInt16(i * 2, true) / 32768
    return out
  } finally {
    await ffmpeg.deleteFile(outName).catch(() => undefined)
    if (mounted) await ffmpeg.unmount(mountDir).catch(() => undefined)
    await ffmpeg.deleteDir(mountDir).catch(() => undefined)
  }
}
