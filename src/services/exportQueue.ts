export type QueueItem = {
  id: string
  label: string
  status: 'pending' | 'running' | 'done' | 'error'
  error?: string
  /** Optional result blob URL */
  resultUrl?: string
}

type Listener = () => void

let items: QueueItem[] = []
const listeners = new Set<Listener>()

function emit() {
  listeners.forEach((l) => l())
}

export function subscribeQueue(l: Listener) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function getQueue(): QueueItem[] {
  return items
}

export function setQueue(next: QueueItem[]) {
  items = next
  emit()
}

export function updateQueueItem(id: string, patch: Partial<QueueItem>) {
  items = items.map((x) => (x.id === id ? { ...x, ...patch } : x))
  emit()
}

export async function runQueue(
  jobs: Array<{
    id: string
    label: string
    run: () => Promise<Blob | void>
  }>,
  onItemDone?: (id: string, blob?: Blob) => void,
): Promise<void> {
  setQueue(
    jobs.map((j) => ({
      id: j.id,
      label: j.label,
      status: 'pending',
    })),
  )

  for (const job of jobs) {
    updateQueueItem(job.id, { status: 'running' })
    try {
      const blob = await job.run()
      let resultUrl: string | undefined
      if (blob) {
        resultUrl = URL.createObjectURL(blob)
        onItemDone?.(job.id, blob)
      }
      updateQueueItem(job.id, { status: 'done', resultUrl })
    } catch (e) {
      updateQueueItem(job.id, {
        status: 'error',
        error: e instanceof Error ? e.message : 'Gagal',
      })
    }
  }
}
