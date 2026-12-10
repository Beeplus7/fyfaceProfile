/** Local durable store used only when Supabase is unreachable. Same 3 collections. */

const DB_NAME = 'myface-os04';
const VERSION = 1;
export const IDB_TABLES = ['os04_task_briefs', 'os04_contributors', 'os04_pipeline_videos'] as const;

export type IdRow = {
  id: string;
  payload: unknown;
  updated_at: string;
  [k: string]: unknown;
};

function canIdb() {
  return typeof indexedDB !== 'undefined';
}

function open(): Promise<IDBDatabase> {
  if (!canIdb()) return Promise.reject(new Error('IndexedDB not available'));
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const t of IDB_TABLES) {
        if (!db.objectStoreNames.contains(t)) db.createObjectStore(t, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
  });
}

export async function idbAll(table: string): Promise<IdRow[]> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(table, 'readonly');
    const req = tx.objectStore(table).getAll();
    req.onsuccess = () => resolve((req.result || []) as IdRow[]);
    req.onerror = () => reject(req.error);
  });
}

export async function idbCount(table: string): Promise<number> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(table, 'readonly');
    const req = tx.objectStore(table).count();
    req.onsuccess = () => resolve(req.result || 0);
    req.onerror = () => reject(req.error);
  });
}

export async function idbUpsert(table: string, row: IdRow): Promise<void> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(table, 'readwrite');
    tx.objectStore(table).put(row);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function isRemoteUnreachable(err: unknown): boolean {
  const m = err instanceof Error ? err.message : String(err || '');
  return /fetch|network|ENOTFOUND|NXDOMAIN|Failed to fetch|nodename|ERR_NAME|PGRST205|does not exist|schema cache|JWT|timeout/i.test(m);
}
