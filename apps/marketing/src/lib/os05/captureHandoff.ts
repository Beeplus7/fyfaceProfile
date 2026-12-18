/** Capture → QA playback handoff. Public demo playlist survives refresh; camera blobs live in IndexedDB. */

export const DEMO_PLAYLIST = [
  '/exchange/guide/slide-01.mp4',
  '/exchange/guide/slide-02.mp4',
  '/exchange/guide/slide-03.mp4',
  '/exchange/guide/slide-04.mp4',
  '/exchange/guide/slide-05.mp4',
  '/exchange/guide/slide-06.mp4',
  '/exchange/guide/slide-07.mp4',
  '/exchange/guide/slide-08.mp4',
] as const;

export const DEMO_VIDEO_URL = DEMO_PLAYLIST[0];
export const HANDOFF_KEY = 'mf-capture-handoff';
const IDB_NAME = 'mf-capture-takes';
const IDB_STORE = 'takes';

export type CaptureHandoff = {
  taskId: string;
  taskName: string;
  contributorCode: string;
  videoUrl: string;
  playlist: string[];
  durationSec: number;
  filmedAt: string;
  steps: string[];
  source: 'demo' | 'camera' | 'file';
  blobKey?: string;
};

export function saveCaptureHandoff(h: CaptureHandoff) {
  try {
    sessionStorage.setItem(HANDOFF_KEY, JSON.stringify(h));
    localStorage.setItem(HANDOFF_KEY, JSON.stringify(h));
  } catch {
    /* private mode */
  }
}

export function loadCaptureHandoff(): CaptureHandoff | null {
  try {
    const raw = sessionStorage.getItem(HANDOFF_KEY) || localStorage.getItem(HANDOFF_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CaptureHandoff;
    if (!parsed?.taskId || !parsed?.playlist?.length) return null;
    return parsed;
  } catch {
    return null;
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) req.result.createObjectStore(IDB_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function storeTakeBlob(key: string, blob: Blob) {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(blob, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function loadTakeBlob(key: string): Promise<Blob | null> {
  try {
    const db = await openDb();
    const blob = await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as Blob) || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return blob;
  } catch {
    return null;
  }
}

export async function resolvePlaybackSources(h: CaptureHandoff | null): Promise<string[]> {
  if (!h) return [...DEMO_PLAYLIST];
  if (h.blobKey) {
    const blob = await loadTakeBlob(h.blobKey);
    if (blob) return [URL.createObjectURL(blob)];
  }
  if (h.playlist?.length) return h.playlist;
  if (h.videoUrl) return [h.videoUrl];
  return [...DEMO_PLAYLIST];
}
