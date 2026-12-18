/** Payment / blueprint → Legal Proof. Survives refresh so OS 10 can receive the take. */

import { loadBlueprint } from '../os08/blueprint';
import { loadInvoice } from '../os09/invoiceStore';
import { loadPayHandoff } from '../os09/payHandoff';
import type { Os10Licence } from './schema';

export const LEGAL_HANDOFF_KEY = 'mf-legal-handoff';

export type LegalHandoff = {
  videoId: string;
  taskId: string;
  taskName: string;
  contributorCode: string;
  durationSec: number;
  packageId: string;
  packageUuid: string;
  packageName: string;
  licence: Os10Licence;
  licenceScope: string;
  deliveryId: string;
  invoiceId: string;
  certificateId: string;
  checksum: string;
  eligibleHours: number;
  receivedAt: string;
};

export function saveLegalHandoff(h: LegalHandoff) {
  try {
    const raw = JSON.stringify(h);
    sessionStorage.setItem(LEGAL_HANDOFF_KEY, raw);
    localStorage.setItem(LEGAL_HANDOFF_KEY, raw);
  } catch {
    /* private mode */
  }
}

export function composeLegalHandoff(): LegalHandoff | null {
  const pay = loadPayHandoff();
  const inv = loadInvoice();
  const bp = loadBlueprint();
  const videoId = pay?.videoId || inv?.videoId || bp?.videoId;
  if (!videoId) return null;
  return {
    videoId,
    taskId: pay?.taskId || inv?.taskId || bp?.taskId || '',
    taskName: pay?.taskName || inv?.taskName || bp?.taskName || 'Take',
    contributorCode: pay?.contributorCode || inv?.contributorCode || bp?.contributorCode || '',
    durationSec: pay?.durationSec || inv?.durationSec || bp?.durationSec || 90,
    packageId: pay?.packageId || inv?.packageId || bp?.packageId || '',
    packageUuid: pay?.packageUuid || bp?.packageId || pay?.packageId || '',
    packageName: pay?.packageName || inv?.packageName || bp?.packageName || '',
    licence: (pay?.licence || inv?.licence || bp?.licence || 'Non-exclusive') as Os10Licence,
    licenceScope: pay?.licenceScope || inv?.licenceScope || bp?.licenceScope || 'AI training',
    deliveryId: pay?.deliveryId || inv?.deliveryId || bp?.deliveryId || '',
    invoiceId: inv?.invoiceId || '',
    certificateId: pay?.certificateId || bp?.certificateId || '',
    checksum: pay?.checksum || bp?.checksum || 'sha256:preview',
    eligibleHours: pay?.eligibleHours || inv?.eligibleHours || 0.03,
    receivedAt: inv?.issuedAt || pay?.deliveredAt || bp?.issuedAt || new Date().toISOString(),
  };
}

export function loadLegalHandoff(): LegalHandoff | null {
  try {
    const raw = sessionStorage.getItem(LEGAL_HANDOFF_KEY) || localStorage.getItem(LEGAL_HANDOFF_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LegalHandoff;
      if (parsed?.videoId) return parsed;
    }
  } catch {
    /* private mode */
  }
  const composed = composeLegalHandoff();
  if (composed) saveLegalHandoff(composed);
  return composed;
}
