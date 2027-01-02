/** Whisper runs here so the UI never freezes during model load / inference. */
import { env, pipeline } from '@huggingface/transformers'

env.allowLocalModels = false
env.useBrowserCache = true

type Asr = (audio: Float32Array, options?: Record<string, unknown>) => Promise<unknown>
let asr: Promise<Asr> | null = null

self.onmessage = async (e: MessageEvent) => {
  const { id, type, model, audio, options } = e.data
  try {
    asr ??= pipeline('automatic-speech-recognition', model, {
      progress_callback: (p: unknown) => self.postMessage({ type: 'progress', p }),
    }) as unknown as Promise<Asr>
    const run = await asr
    const result = type === 'run' ? await run(audio, options) : null
    self.postMessage({ type: 'done', id, result })
  } catch (err) {
    asr = null
    self.postMessage({ type: 'error', id, message: err instanceof Error ? err.message : String(err) })
  }
}
