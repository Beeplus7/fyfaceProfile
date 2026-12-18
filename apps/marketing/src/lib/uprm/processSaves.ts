/** Contributor process snapshots — saved from OS wizards, read on UPRM feed. */

export const PROCESS_SAVES_KEY = 'mf-process-saves';
export const PROCESS_SAVED_EVENT = 'mf-process-saved';

export type ProcessOs = 'OS 04' | 'OS 05' | 'OS 06' | 'OS 07' | 'OS 08' | 'OS 09' | 'OS 10';

export type ProcessSave = {
  id: string;
  os: ProcessOs;
  stage: string;
  title: string;
  desc: string;
  videoId: string;
  taskId?: string;
  projectRef?: string;
  taskName: string;
  contributorCode: string;
  href: string;
  savedAt: string;
};

export const PIPE_STAGES: { os: ProcessOs; label: string }[] = [
  { os: 'OS 04', label: 'Brief' },
  { os: 'OS 05', label: 'Capture' },
  { os: 'OS 06', label: 'QA' },
  { os: 'OS 07', label: 'Pack' },
  { os: 'OS 08', label: 'Delivery' },
  { os: 'OS 09', label: 'Pay' },
  { os: 'OS 10', label: 'Proof' },
];

export function loadProcessSaves(): ProcessSave[] {
  try {
    const raw = sessionStorage.getItem(PROCESS_SAVES_KEY) || localStorage.getItem(PROCESS_SAVES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ProcessSave[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((p) => p?.os && p?.title && p?.savedAt);
  } catch {
    return [];
  }
}

export type ProcessSaveInput = Omit<ProcessSave, 'id' | 'savedAt' | 'taskId' | 'projectRef'> &
  Partial<Pick<ProcessSave, 'taskId' | 'projectRef'>> & { id?: string };

export function saveProcessSnapshot(partial: ProcessSaveInput): ProcessSave {
  const row: ProcessSave = {
    taskId: partial.taskId || '',
    projectRef: partial.projectRef || '',
    ...partial,
    id: partial.id || `${partial.os}-${partial.videoId || 'take'}-${partial.stage}`.replace(/\s+/g, '-'),
    savedAt: new Date().toISOString(),
  };
  const next = [row, ...loadProcessSaves().filter((p) => p.id !== row.id)].slice(0, 80);
  try {
    const raw = JSON.stringify(next);
    sessionStorage.setItem(PROCESS_SAVES_KEY, raw);
    localStorage.setItem(PROCESS_SAVES_KEY, raw);
    window.dispatchEvent(new CustomEvent(PROCESS_SAVED_EVENT, { detail: row }));
  } catch {
    /* private mode */
  }
  return row;
}

export function fmtSavedAt(iso: string) {
  try {
    return new Date(iso).toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch {
    return iso;
  }
}

export type SavedPipe = {
  videoId: string;
  taskName: string;
  contributorCode: string;
  latest: ProcessSave;
  byOs: Partial<Record<ProcessOs, ProcessSave>>;
};

export function groupSavesByTake(saves: ProcessSave[]): SavedPipe[] {
  const map = new Map<string, ProcessSave[]>();
  for (const s of saves) {
    const key = s.videoId || s.taskName || s.id;
    map.set(key, [...(map.get(key) || []), s]);
  }
  return [...map.entries()].map(([videoId, rows]) => {
    const ordered = [...rows].sort((a, b) => b.savedAt.localeCompare(a.savedAt));
    const byOs: SavedPipe['byOs'] = {};
    for (const r of ordered) {
      if (!byOs[r.os]) byOs[r.os] = r;
    }
    return {
      videoId,
      taskName: ordered[0].taskName,
      contributorCode: ordered[0].contributorCode,
      latest: ordered[0],
      byOs,
    };
  });
}
