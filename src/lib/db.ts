/**
 * Tiny promise-based key/value store on top of IndexedDB, with a
 * localStorage fallback (e.g. private mode or restricted WebViews).
 */
const DB_NAME = 'xm-assistant'
const STORE = 'kv'
const LS_PREFIX = 'xm:'

let dbPromise: Promise<IDBDatabase> | null = null

function openDB(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('IndexedDB unavailable'))
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => req.result.createObjectStore(STORE)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error ?? new Error('Failed to open database'))
      req.onblocked = () => reject(new Error('Database is blocked by another tab'))
    })
    dbPromise.catch(() => {
      dbPromise = null
    })
  }
  return dbPromise
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return openDB().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode)
        const req = fn(tx.objectStore(STORE))
        tx.oncomplete = () => resolve(req.result as T)
        tx.onerror = () => reject(tx.error ?? new Error('Storage transaction failed'))
        tx.onabort = () => reject(tx.error ?? new Error('Storage transaction aborted'))
      }),
  )
}

export async function kvGet<T>(key: string): Promise<T | undefined> {
  try {
    return await run<T | undefined>('readonly', (s) => s.get(key))
  } catch {
    const raw = localStorage.getItem(LS_PREFIX + key)
    return raw ? (JSON.parse(raw) as T) : undefined
  }
}

export async function kvSet<T>(key: string, value: T): Promise<void> {
  try {
    await run('readwrite', (s) => s.put(value, key))
  } catch (err) {
    try {
      localStorage.setItem(LS_PREFIX + key, JSON.stringify(value))
    } catch {
      throw err instanceof Error ? err : new Error('Unable to save data')
    }
  }
}

export async function kvClear(): Promise<void> {
  try {
    await run('readwrite', (s) => s.clear())
  } catch {
    /* ignore */
  }
  Object.keys(localStorage)
    .filter((k) => k.startsWith(LS_PREFIX))
    .forEach((k) => localStorage.removeItem(k))
}
