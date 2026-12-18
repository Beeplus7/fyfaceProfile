/** UPRM Tailored 10 OS — types and pure helpers. No IndexedDB. No localStorage. */

export type UprmRole = 'contributor' | 'buyer';

export type PdidStatus = 'Not Created' | 'Created' | 'Verified';
export type MicaConsentStatus = 'Not Signed' | 'Signed';

export type UprmState = {
  id: string;
  mfCode: string;
  role: UprmRole;
  bannerShown: boolean;
  lastOnboardingStep: number | null;
  onboardingCompletedAt: string | null;
  lastSeenAt: string;
};

export type UprmEvent = {
  id: string;
  mfCode: string;
  role: UprmRole;
  eventType: string;
  linkedId: string;
  createdAt: string;
};

export type OnboardingPayout = {
  beneficiary: string;
  method: string;
  currency: string;
  last4: string;
  bankName: string;
  status: string;
};

export type OnboardingSettings = {
  language: string;
  notifyEmail: boolean;
  notifySms: boolean;
  hideBuyer: boolean;
  compactNav: boolean;
};

export type OnboardingMemory = {
  displayName: string;
  mfCode: string;
  pdidStatus: PdidStatus;
  micaConsent: MicaConsentStatus;
  micaSignedAt: string;
  micaLicenceVersion: string;
  skills: string[];
  location: string;
  availability: string;
  languages: string[];
  city?: string;
  country?: string;
  payout?: OnboardingPayout;
  settings?: OnboardingSettings;
  onboardingCompletedAt: string | null;
  phase: number;
  lastOnboardingStep: number;
  complete: boolean;
};

export type WalletSnapshot = {
  balance: number;
  readyToSpend: number;
  totalEarned: number;
  totalSpent: number;
  escrow: number;
  released: number;
  unpaid: number;
};

export type WalletTx = {
  date: string;
  type: string;
  mfc: string;
  mfcValue: number;
  taskId: string;
  status: string;
};

export type TaskCard = {
  id: string;
  displayId: string;
  title: string;
  trade: string;
  loc: string;
  status: string;
  next: string;
  due: string;
  pay: number;
  licence: string;
  pipelineId: string;
  videoId: string;
  projectRef: string;
};

export type OsBadge = 'MINE' | 'SHARED' | 'CONTRIBUTOR ONLY';

export type OsGridCard = {
  n: string;
  name: string;
  desc: string;
  status: string;
  count: string;
  cta: string;
  href: string;
  badge?: OsBadge;
  buyerLine?: string;
};

export type TimelineStep = {
  label: string;
  id: string;
  done: boolean;
  current: boolean;
};

export type ActivityItem = {
  label: string;
  meta: string;
  linkedId: string;
  at: string;
};

export type ProductionCounts = {
  uploaded: number;
  inQa: number;
  packaged: number;
  delivered: number;
  certified: number;
};

export const OS_ROUTES = [
  '/dataset-store/os01',
  '/dataset-store/os02',
  '/dataset-store/os03',
  '/dataset-store/os04',
  '/dataset-store/os05',
  '/dataset-store/os06',
  '/dataset-store/os07',
  '/dataset-store/os08',
  '/dataset-store/os09',
  '/dataset-store/os10',
] as const;

export const TIMELINE_CONTRIB = ['Brief', 'Accept', 'Capture', 'QA', 'Package', 'Delivery', 'Payment', 'Legal Proof'] as const;
export const TIMELINE_BUYER = ['Brief', 'Matching', 'Capture', 'QA', 'Packaging', 'Delivery', 'Payment', 'Legal Proof'] as const;

const DEMO_NAMES = new Set(['demo user', 'demo', 'demo contributor', 'test user']);

export function cleanDisplayName(raw: string | undefined, fallback: string): string {
  const name = (raw || '').trim();
  if (!name || DEMO_NAMES.has(name.toLowerCase())) return fallback;
  return name;
}

export function isOnboardingComplete(phase: number, draft: boolean | undefined, completedAt: string | null): boolean {
  if (completedAt) return true;
  if (phase >= 10) return true;
  if (draft === false && phase >= 9) return true;
  return false;
}

export function pdidFromKyc(kyc?: string, kycRef?: string): PdidStatus {
  if (kyc === 'passed') return 'Verified';
  if (kyc === 'in_progress' || (kycRef && kycRef.length > 0)) return 'Created';
  return 'Not Created';
}

export function micaFromConsents(
  items: { id?: string; accepted?: boolean; version?: string; at?: string }[] | undefined,
): { status: MicaConsentStatus; at: string; version: string } {
  const list = items || [];
  const c04 = list.find((i) => i.id === 'C04' || i.id === 'L01');
  const c05 = list.find((i) => i.id === 'C05' || i.id === 'L03');
  const signed = Boolean(c04?.accepted && c05?.accepted);
  const at = c04?.at || c05?.at || '';
  const version = c04?.version || c05?.version || '';
  return { status: signed ? 'Signed' : 'Not Signed', at, version };
}

export function shouldShowBanner(complete: boolean, bannerShown: boolean): boolean {
  return complete && !bannerShown;
}

export function bannerCopy(
  role: UprmRole,
  displayName: string,
  mfCode: string,
  pdid: PdidStatus,
  mica: MicaConsentStatus,
): { title: string; congratulations: string; live: string; line: string } {
  if (role === 'buyer') {
    return {
      title: 'Welcome Buyer!',
      congratulations: 'Congratulations!',
      live: 'Your MyFace buyer gateway is live.',
      line: `${mfCode} • Gateway live`,
    };
  }
  return {
    title: `Welcome ${displayName}!`,
    congratulations: 'Congratulations!',
    live: 'Your MyFace contributor profile is live.',
    line: `${mfCode} • PDID ${pdid} • MICA ${mica}`,
  };
}

export function dashboardPath(role: UprmRole, mfCode: string): string {
  return `/dataset-store/uprm?role=${role}&user=${encodeURIComponent(mfCode)}`;
}

export function bannerPath(role: UprmRole, mfCode: string): string {
  return `/dataset-store/uprm/onboarding-complete?role=${role}&user=${encodeURIComponent(mfCode)}`;
}

export function nextCountdown(n: number): number {
  return Math.max(0, n - 1);
}

export function countdownProgress(n: number): number {
  return Math.max(0, Math.min(100, (n / 5) * 100));
}

export function inferRoleFromCode(mfCode: string, requested: UprmRole): UprmRole {
  const c = (mfCode || '').toUpperCase();
  if (c.startsWith('MB-') || c.startsWith('B-')) return 'buyer';
  if (c.startsWith('MF-')) return 'contributor';
  return requested;
}

export function roleMismatchPath(requested: UprmRole, mfCode: string): string | null {
  if (!mfCode) return null;
  const actual = inferRoleFromCode(mfCode, requested);
  if (actual === requested) return null;
  return dashboardPath(actual, mfCode);
}

export function displayTaskId(taskId: string, taskName: string): string {
  const blob = `${taskId} ${taskName}`.toLowerCase();
  if (blob.includes('jollof')) return 'Jollof-100';
  if (blob.includes('ankara')) return 'Ankara-50';
  if (blob.includes('brake')) return 'Brake-200';
  return taskId;
}

export function nextStepForStatus(status: string): string {
  const s = status.replace(/\s/g, '');
  if (s === 'Requested' || s === 'Briefed' || s === 'Matched') return 'Accept task';
  if (s === 'Accepted') return 'Open Studio — capture due';
  if (s === 'Capturing' || s === 'Uploaded') return 'Upload / wait for QA';
  if (s === 'AutoQA' || s === 'HumanQA' || s === 'BuyerQA' || s.includes('QA')) return 'Human QA review in progress';
  if (s === 'Packaged') return 'Hold for delivery release';
  if (s === 'Delivered') return 'Payment + legal proof';
  if (s === 'Paid') return 'Complete';
  return 'View brief';
}

export function mfcFromEligible(n: number): number {
  return Math.round(Number(n) || 0);
}

export function walletFromPayouts(payouts: { netEligible: number; status: string }[]): WalletSnapshot {
  const earned = payouts
    .filter((p) => p.status === 'Eligible' || p.status === 'Released')
    .reduce((s, p) => s + (Number(p.netEligible) || 0), 0);
  const ready = payouts
    .filter((p) => p.status === 'Released')
    .reduce((s, p) => s + (Number(p.netEligible) || 0), 0);
  return {
    balance: mfcFromEligible(ready),
    readyToSpend: mfcFromEligible(ready),
    totalEarned: mfcFromEligible(earned),
    totalSpent: 0,
    escrow: 0,
    released: mfcFromEligible(ready),
    unpaid: 0,
  };
}

export function buyerWalletFromPayments(payments: { amountDue: number; status: string }[]): WalletSnapshot {
  const escrow = payments.filter((p) => p.status === 'PaidHeld').reduce((s, p) => s + (Number(p.amountDue) || 0), 0);
  const released = payments.filter((p) => p.status === 'Released').reduce((s, p) => s + (Number(p.amountDue) || 0), 0);
  const unpaid = payments.filter((p) => p.status === 'Unpaid').reduce((s, p) => s + (Number(p.amountDue) || 0), 0);
  return {
    balance: mfcFromEligible(unpaid + escrow),
    readyToSpend: mfcFromEligible(unpaid),
    totalEarned: 0,
    totalSpent: mfcFromEligible(released),
    escrow: mfcFromEligible(escrow),
    released: mfcFromEligible(released),
    unpaid: mfcFromEligible(unpaid),
  };
}

export function productionProgress(c: ProductionCounts): number {
  const total = c.uploaded + c.inQa + c.packaged + c.delivered + c.certified;
  if (!total) return 0;
  const weighted = c.uploaded * 0.15 + c.inQa * 0.2 + c.packaged * 0.2 + c.delivered * 0.25 + c.certified * 0.2;
  const max = total * 0.2;
  return Math.min(100, Math.round((weighted / Math.max(max, 0.01)) * 100));
}

const PII_KEYS = ['legalName', 'phone', 'email', 'address', 'face', 'mobile', 'photo', 'rawVideo'];

export function stripPii<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (k, v) => {
      if (PII_KEYS.includes(k)) return undefined;
      return v;
    }),
  ) as T;
}

export function contributorPublicView<T extends Record<string, unknown>>(row: T): T {
  const next = stripPii({ ...row }) as T;
  const rec = next as Record<string, unknown>;
  if ('buyerCompany' in rec) rec.buyerCompany = '[Buyer]';
  if ('buyerId' in rec) rec.buyerId = '';
  return next;
}

export function osHref(n: string, role: UprmRole, user?: string): string {
  const pad = n.padStart(2, '0');
  const q = new URLSearchParams({ role });
  if (user) q.set('user', user);
  return `/dataset-store/os${pad}?${q.toString()}`;
}

export const CONTRIBUTOR_OS_META: Omit<OsGridCard, 'status' | 'count' | 'href'>[] = [
  { n: '01', name: 'Identity', desc: 'PDID + profile verification', cta: 'Open', badge: 'MINE', buyerLine: 'Codes only' },
  { n: '02', name: 'MICA Consent', desc: 'Consent + licence signing', cta: 'Open', badge: 'MINE', buyerLine: 'Licence scope visible' },
  { n: '03', name: 'Memory + Passport', desc: 'Companion memory + passport', cta: 'Open', badge: 'MINE', buyerLine: 'Saved briefs only' },
  { n: '04', name: 'Task + Matching', desc: 'Briefs + matching engine', cta: 'Open', badge: 'SHARED', buyerLine: 'Briefs live' },
  { n: '05', name: 'Capture + Video Studio', desc: 'Film + upload studio', cta: 'Open Studio', badge: 'CONTRIBUTOR ONLY', buyerLine: 'Spec + shot list' },
  { n: '06', name: 'QA + Validation', desc: 'AutoQA + HumanQA review', cta: 'Open QA', badge: 'SHARED', buyerLine: 'Results visible' },
  { n: '07', name: 'Packaging', desc: 'Seal + manifest creation', cta: 'Open', badge: 'SHARED', buyerLine: 'Manifest view' },
  { n: '08', name: 'Buyer Delivery', desc: 'Signed link + checksum', cta: 'Open', badge: 'SHARED', buyerLine: 'Checksum verified' },
  { n: '09', name: 'Payments', desc: 'Invoice + escrow + payout', cta: 'Open', badge: 'SHARED', buyerLine: 'Escrow held' },
  { n: '10', name: 'Legal Proof', desc: 'Hash chain + certificate', cta: 'Open Proof', badge: 'MINE', buyerLine: 'Chain verified' },
];

export const BUYER_OS_META: Omit<OsGridCard, 'status' | 'count' | 'href'>[] = [
  { n: '01', name: 'Buyer Identity', desc: 'Buyer profile + checks', cta: 'Open' },
  { n: '02', name: 'Buyer Gateway', desc: 'Access + permissions', cta: 'Open' },
  { n: '03', name: 'Buyer Memory', desc: 'Saved briefs + preferences', cta: 'Open' },
  { n: '04', name: 'Browse Briefs / Create Brief', desc: 'Browse + create briefs', cta: 'Create Brief' },
  { n: '05', name: 'View Capture Spec', desc: 'Shot list + spec', cta: 'View Spec' },
  { n: '06', name: 'View QA Results', desc: 'AutoQA + HumanQA', cta: 'View QA' },
  { n: '07', name: 'View Package + Manifest', desc: 'Sealed package + manifest', cta: 'View Package' },
  { n: '08', name: 'Download + Verify Checksum', desc: 'Verify delivery checksum', cta: 'Verify' },
  { n: '09', name: 'Pay / Escrow / Release', desc: 'Hold + release payment', cta: 'Open Payments' },
  { n: '10', name: 'Verify Certificate + Hash Chain', desc: 'Certificate + hash chain', cta: 'Verify Proof' },
];
