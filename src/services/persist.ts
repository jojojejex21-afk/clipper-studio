/**
 * IndexedDB persistence: source videos (File objects are stored as blobs on
 * disk by the browser) and per-project editing state. Everything fails soft:
 * in private mode or when storage is full the app still works, it just
 * forgets on refresh.
 */

const DB_NAME = 'clipper-studio-db'
const DB_VERSION = 1

let dbPromise: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia'))
      return
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('files')) db.createObjectStore('files')
      if (!db.objectStoreNames.contains('state')) db.createObjectStore('state')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  dbPromise.catch(() => {
    dbPromise = null
  })
  return dbPromise
}

async function run<T>(
  store: 'files' | 'state',
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open()
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(store, mode)
    const req = fn(tx.objectStore(store))
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
    tx.onerror = () => reject(tx.error)
  })
}

export async function saveFile(id: string, file: File): Promise<boolean> {
  try {
    await run('files', 'readwrite', (s) => s.put(file, id))
    return true
  } catch {
    return false
  }
}

export async function loadFile(id: string): Promise<File | undefined> {
  try {
    const v = await run<unknown>('files', 'readonly', (s) => s.get(id))
    return v instanceof File ? v : undefined
  } catch {
    return undefined
  }
}

export async function saveState(id: string, data: unknown): Promise<void> {
  try {
    await run('state', 'readwrite', (s) => s.put(data, id))
  } catch {
    /* storage full / blocked */
  }
}

export async function loadState<T>(id: string): Promise<T | undefined> {
  try {
    const v = await run<unknown>('state', 'readonly', (s) => s.get(id))
    return (v ?? undefined) as T | undefined
  } catch {
    return undefined
  }
}

export async function deleteProjectData(id: string): Promise<void> {
  try {
    await run('files', 'readwrite', (s) => s.delete(id))
    for (const key of [id, `trim_${id}`, `result_${id}`, `kinetic_${id}`]) {
      await run('state', 'readwrite', (s) => s.delete(key))
    }
  } catch {
    /* ignore */
  }
}

export async function clearAllData(): Promise<void> {
  try {
    await run('files', 'readwrite', (s) => s.clear())
    await run('state', 'readwrite', (s) => s.clear())
  } catch {
    /* ignore */
  }
}

/** Ask the browser not to evict our data when the phone runs low on space. */
export function requestPersistentStorage(): void {
  try {
    void navigator.storage?.persist?.()
  } catch {
    /* ignore */
  }
}
