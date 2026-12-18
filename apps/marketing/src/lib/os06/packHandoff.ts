/** QA → Packaging handoff. Survives refresh so OS 07 can receive the accepted take. */

import { DEMO_PLAYLIST, loadCaptureHandoff } from '../os05/captureHandoff';

export const PACK_HANDOFF_KEY = 'mf-pack-handoff';

export type PackHandoff = {
  videoId: string;
  taskId: string;
  taskName: string;
  contributorCode: string;
  qaScore: number;
  durationSec: number;
  playlist: string[];
  gatesPass: boolean;
  acceptedAt: string;
};

export function savePackHandoff(h: PackHandoff) {
  try {
    sessionStorage.setItem(PACK_HANDOFF_KEY, JSON.stringify(h));
    localStorage.setItem(PACK_HANDOFF_KEY, JSON.stringify(h));
  } catch {
    /* private mode */
  }
}

export function loadPackHandoff(): PackHandoff | null {
  try {
    const raw = sessionStorage.getItem(PACK_HANDOFF_KEY) || localStorage.getItem(PACK_HANDOFF_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PackHandoff;
    if (!parsed?.videoId || !parsed?.taskId) return null;
    if (!parsed.playlist?.length) parsed.playlist = [...DEMO_PLAYLIST];
    return parsed;
  } catch {
    return null;
  }
}

export function packHandoffFromQa(input: {
  videoId: string;
  taskId: string;
  taskName: string;
  contributorCode: string;
  qaScore: number;
  durationSec?: number;
}): PackHandoff {
  const cap = loadCaptureHandoff();
  return {
    videoId: input.videoId,
    taskId: input.taskId,
    taskName: input.taskName,
    contributorCode: input.contributorCode,
    qaScore: input.qaScore,
    durationSec: input.durationSec || cap?.durationSec || 90,
    playlist: cap?.playlist?.length ? cap.playlist : [...DEMO_PLAYLIST],
    gatesPass: true,
    acceptedAt: new Date().toISOString(),
  };
}
