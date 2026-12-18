/** Contributor eligible-hours invoice. Not cash, not owed. */

import type { PayHandoff } from './payHandoff';
import { hoursFromSec } from './schema';

export const INVOICE_KEY = 'mf-invoice-latest';
export const INVOICE_PREFIX = 'mf-invoice:';

export type EligibleInvoice = {
  invoiceId: string;
  contributorCode: string;
  videoId: string;
  taskId: string;
  taskName: string;
  packageId: string;
  packageName: string;
  deliveryId: string;
  certificateId: string;
  licence: string;
  licenceScope: string;
  durationSec: number;
  eligibleHours: number;
  status: 'Drafted' | 'Submitted';
  issuedAt: string;
  notice: string;
  lines: { label: string; value: string }[];
  verifyPath: string;
};

export function buildInvoice(h: PayHandoff): EligibleInvoice {
  const issuedAt = new Date().toISOString();
  const invoiceId = `INV-${Date.now().toString(36).toUpperCase().slice(-6)}`;
  const hours = h.eligibleHours || hoursFromSec(h.durationSec);
  return {
    invoiceId,
    contributorCode: h.contributorCode,
    videoId: h.videoId,
    taskId: h.taskId,
    taskName: h.taskName,
    packageId: h.packageId,
    packageName: h.packageName,
    deliveryId: h.deliveryId,
    certificateId: h.certificateId,
    licence: h.licence,
    licenceScope: h.licenceScope,
    durationSec: h.durationSec,
    eligibleHours: hours,
    status: 'Submitted',
    issuedAt,
    notice: 'Eligible licensed hours only. Spend-only MFC if a buyer later settles. Never guaranteed, never owed, no cash-out.',
    lines: [
      { label: 'Take', value: h.videoId },
      { label: 'Task', value: h.taskName },
      { label: 'Eligible hours', value: String(hours) },
      { label: 'Licence', value: `${h.licence} · ${h.licenceScope}` },
      { label: 'Delivery', value: h.deliveryId },
      { label: 'Blueprint', value: h.certificateId || '—' },
    ],
    verifyPath: `/dataset-store/os09/invoice?id=${encodeURIComponent(invoiceId)}`,
  };
}

export function saveInvoice(inv: EligibleInvoice) {
  try {
    const raw = JSON.stringify(inv);
    sessionStorage.setItem(INVOICE_KEY, raw);
    localStorage.setItem(INVOICE_KEY, raw);
    localStorage.setItem(INVOICE_PREFIX + inv.invoiceId, raw);
  } catch {
    /* private mode */
  }
}

export function loadInvoice(id?: string | null): EligibleInvoice | null {
  try {
    if (id) {
      const exact = localStorage.getItem(INVOICE_PREFIX + id);
      if (exact) return JSON.parse(exact) as EligibleInvoice;
    }
    const raw = sessionStorage.getItem(INVOICE_KEY) || localStorage.getItem(INVOICE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EligibleInvoice;
    if (!parsed?.invoiceId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function invoiceJson(inv: EligibleInvoice) {
  return JSON.stringify(
    {
      invoiceId: inv.invoiceId,
      contributorCode: inv.contributorCode,
      videoId: inv.videoId,
      packageId: inv.packageId,
      deliveryId: inv.deliveryId,
      eligibleHours: inv.eligibleHours,
      licence: inv.licence,
      status: inv.status,
      issuedAt: inv.issuedAt,
      notice: inv.notice,
    },
    null,
    2,
  );
}
