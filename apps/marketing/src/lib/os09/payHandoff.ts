/** Delivery → Payment handoff. Survives refresh so OS 09 can receive the delivered take. */

import { DEMO_PLAYLIST } from '../os05/captureHandoff';
import { loadBlueprint } from '../os08/blueprint';
import { loadDeliveryHandoff } from '../os08/deliveryHandoff';
import { hoursFromSec } from './schema';
import type { Os09Licence } from './schema';

export const PAY_HANDOFF_KEY = 'mf-pay-handoff';

export type PayHandoff = {
  videoId: string;
  taskId: string;
  taskName: string;
  contributorCode: string;
  durationSec: number;
  playlist: string[];
  packageId: string;
  packageUuid: string;
  packageName: string;
  licence: Os09Licence;
  licenceScope: string;
  deliveryId: string;
  certificateId: string;
  checksum: string;
  eligibleHours: number;
  deliveredAt: string;
};

export function savePayHandoff(h: PayHandoff) {
  try {
    sessionStorage.setItem(PAY_HANDOFF_KEY, JSON.stringify(h));
    localStorage.setItem(PAY_HANDOFF_KEY, JSON.stringify(h));
  } catch {
    /* private mode */
  }
}

export function loadPayHandoff(): PayHandoff | null {
  try {
    const raw = sessionStorage.getItem(PAY_HANDOFF_KEY) || localStorage.getItem(PAY_HANDOFF_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PayHandoff;
    if (!parsed?.videoId || !parsed?.taskId) return null;
    if (!parsed.playlist?.length) parsed.playlist = [...DEMO_PLAYLIST];
    if (!parsed.licence) parsed.licence = 'Non-exclusive';
    if (!parsed.eligibleHours) parsed.eligibleHours = hoursFromSec(parsed.durationSec || 90);
    return parsed;
  } catch {
    return null;
  }
}

export function payHandoffFromDelivery(input: {
  videoId: string;
  taskId: string;
  taskName: string;
  contributorCode: string;
  durationSec: number;
  playlist?: string[];
  packageId: string;
  packageUuid: string;
  packageName: string;
  licence?: Os09Licence;
  licenceScope?: string;
  deliveryId: string;
  certificateId?: string;
  checksum: string;
}): PayHandoff {
  const del = loadDeliveryHandoff();
  const bp = loadBlueprint();
  const durationSec = input.durationSec || del?.durationSec || 90;
  return {
    videoId: input.videoId,
    taskId: input.taskId,
    taskName: input.taskName,
    contributorCode: input.contributorCode,
    durationSec,
    playlist: input.playlist?.length ? input.playlist : del?.playlist?.length ? del.playlist : [...DEMO_PLAYLIST],
    packageId: input.packageId,
    packageUuid: input.packageUuid,
    packageName: input.packageName,
    licence: input.licence || del?.licence || 'Non-exclusive',
    licenceScope: input.licenceScope || del?.licenceScope || 'AI training, worldwide, no redistribution unless licensed',
    deliveryId: input.deliveryId,
    certificateId: input.certificateId || bp?.certificateId || '',
    checksum: input.checksum,
    eligibleHours: hoursFromSec(durationSec),
    deliveredAt: new Date().toISOString(),
  };
}
