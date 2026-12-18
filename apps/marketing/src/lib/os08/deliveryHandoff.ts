/** Packaging → Delivery handoff. Survives refresh so OS 08 can receive the packed take. */

import { DEMO_PLAYLIST, loadCaptureHandoff } from '../os05/captureHandoff';
import { loadPackHandoff } from '../os06/packHandoff';
import type { Os08Licence } from './schema';

export const DELIVERY_HANDOFF_KEY = 'mf-delivery-handoff';

export type DeliveryHandoff = {
  videoId: string;
  taskId: string;
  taskName: string;
  contributorCode: string;
  qaScore: number;
  durationSec: number;
  playlist: string[];
  packageId: string;
  packageUuid: string;
  packageName: string;
  licence: Os08Licence;
  licenceScope: string;
  videoCount: number;
  checksum: string;
  packedAt: string;
};

export function saveDeliveryHandoff(h: DeliveryHandoff) {
  try {
    sessionStorage.setItem(DELIVERY_HANDOFF_KEY, JSON.stringify(h));
    localStorage.setItem(DELIVERY_HANDOFF_KEY, JSON.stringify(h));
  } catch {
    /* private mode */
  }
}

export function loadDeliveryHandoff(): DeliveryHandoff | null {
  try {
    const raw = sessionStorage.getItem(DELIVERY_HANDOFF_KEY) || localStorage.getItem(DELIVERY_HANDOFF_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DeliveryHandoff;
    if (!parsed?.videoId || !parsed?.taskId) return null;
    if (!parsed.playlist?.length) parsed.playlist = [...DEMO_PLAYLIST];
    if (!parsed.licence) parsed.licence = 'Non-exclusive';
    return parsed;
  } catch {
    return null;
  }
}

export function deliveryHandoffFromPack(input: {
  videoId: string;
  taskId: string;
  taskName: string;
  contributorCode: string;
  qaScore: number;
  durationSec: number;
  playlist?: string[];
  packageId: string;
  packageUuid: string;
  packageName: string;
  licence?: Os08Licence;
  licenceScope?: string;
  videoCount?: number;
  checksum: string;
}): DeliveryHandoff {
  const pack = loadPackHandoff();
  const cap = loadCaptureHandoff();
  return {
    videoId: input.videoId,
    taskId: input.taskId,
    taskName: input.taskName,
    contributorCode: input.contributorCode,
    qaScore: input.qaScore,
    durationSec: input.durationSec || pack?.durationSec || cap?.durationSec || 90,
    playlist: input.playlist?.length ? input.playlist : pack?.playlist?.length ? pack.playlist : cap?.playlist?.length ? cap.playlist : [...DEMO_PLAYLIST],
    packageId: input.packageId,
    packageUuid: input.packageUuid,
    packageName: input.packageName,
    licence: input.licence || 'Non-exclusive',
    licenceScope: input.licenceScope || 'AI training, worldwide, 5 years, no redistribution unless licensed',
    videoCount: input.videoCount || 1,
    checksum: input.checksum,
    packedAt: new Date().toISOString(),
  };
}
