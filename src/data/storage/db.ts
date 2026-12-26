/** Minimal IndexedDB wrapper: one store, keyed by id. Images live here, not in localStorage. */
const DB_NAME = 'playshots';
const STORE = 'projects';
const VERSION = 1;

let pending: Promise<IDBDatabase> | null = null;

export function openDb(): Promise<IDBDatabase> {
  if (pending) return pending;
  pending = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('indexeddb unavailable'));
  });
  return pending;
}

async function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = fn(tx.objectStore(STORE));
    request.onsuccess = () => resolve(request.result as T);
    request.onerror = () => reject(request.error ?? new Error('indexeddb write failed'));
  });
}

export function putRecord<T>(value: T): Promise<IDBValidKey> {
  return run('readwrite', (store) => store.put(value as unknown as object));
}

export function getRecord<T>(id: string): Promise<T | undefined> {
  return run('readonly', (store) => store.get(id));
}

export function allRecords<T>(): Promise<T[]> {
  return run('readonly', (store) => store.getAll());
}

export function deleteRecord(id: string): Promise<undefined> {
  return run('readwrite', (store) => store.delete(id));
}
