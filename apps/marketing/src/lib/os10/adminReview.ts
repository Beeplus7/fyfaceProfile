/** Main-system admin queue — final review + eligible-hours allocation. Not cash. */

import type { EvidenceCert } from './evidenceCert';

export const ADMIN_REVIEWS_KEY = 'mf-admin-reviews';
export const ADMIN_REVIEW_EVENT = 'mf-admin-review';

export type AdminReviewStatus = 'queued' | 'approved' | 'held';

export type AdminReview = {
  id: string;
  certificateId: string;
  contributorCode: string;
  taskName: string;
  videoId: string;
  packageId: string;
  deliveryId: string;
  invoiceId: string;
  eligibleHours: number;
  allocatedHours: number;
  verifyPath: string;
  status: AdminReviewStatus;
  submittedAt: string;
  reviewedAt: string;
  note: string;
};

function readAll(): AdminReview[] {
  try {
    const raw = sessionStorage.getItem(ADMIN_REVIEWS_KEY) || localStorage.getItem(ADMIN_REVIEWS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as AdminReview[];
    return Array.isArray(parsed) ? parsed.filter((r) => r?.certificateId) : [];
  } catch {
    return [];
  }
}

function writeAll(rows: AdminReview[]) {
  try {
    const raw = JSON.stringify(rows.slice(0, 80));
    sessionStorage.setItem(ADMIN_REVIEWS_KEY, raw);
    localStorage.setItem(ADMIN_REVIEWS_KEY, raw);
    window.dispatchEvent(new CustomEvent(ADMIN_REVIEW_EVENT));
  } catch {
    /* private mode */
  }
}

export function listAdminReviews(): AdminReview[] {
  return [...readAll()].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
}

export function submitAdminReview(cert: EvidenceCert): AdminReview {
  const existing = readAll();
  const row: AdminReview = {
    id: `REV-${cert.certificateId}`,
    certificateId: cert.certificateId,
    contributorCode: cert.contributorCode,
    taskName: cert.taskName,
    videoId: cert.videoId,
    packageId: cert.packageId,
    deliveryId: cert.deliveryId,
    invoiceId: cert.invoiceId,
    eligibleHours: cert.eligibleHours,
    allocatedHours: 0,
    verifyPath: cert.verifyPath,
    status: 'queued',
    submittedAt: new Date().toISOString(),
    reviewedAt: '',
    note: 'Queued for main system admin — final review and eligible-hours allocation. Never owed. No cash-out.',
  };
  writeAll([row, ...existing.filter((r) => r.certificateId !== cert.certificateId)]);
  return row;
}

export function allocateReview(certificateId: string, status: 'approved' | 'held', allocatedHours: number, note: string): AdminReview | null {
  const rows = readAll();
  const cur = rows.find((r) => r.certificateId === certificateId);
  if (!cur) return null;
  const hours = status === 'approved' ? Math.max(0, allocatedHours || cur.eligibleHours) : 0;
  const next: AdminReview = {
    ...cur,
    status,
    allocatedHours: hours,
    reviewedAt: new Date().toISOString(),
    note:
      note ||
      (status === 'approved'
        ? `${hours} eligible hours allocated — spend-only, never owed.`
        : 'Held for admin. Eligible hours not allocated.'),
  };
  writeAll([next, ...rows.filter((r) => r.certificateId !== certificateId)]);
  return next;
}
