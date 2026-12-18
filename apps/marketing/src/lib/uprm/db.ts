/** UPRM DB — supabase-js to VPS Postgres. No IndexedDB. No localStorage. No mock arrays. */

import { supabase, isSupabaseConfigured } from '../supabase';
import { getContributorTags, getPipeline, getTaskBriefs } from '../os04/db';
import { runMatching } from '../os04/matching';
import { readProjectRef } from '../os04/schema';
import type { PipelineVideo, TaskBrief } from '../os04/schema';
import { listSessions } from '../os05/db';
import { listReviews } from '../os06/db';
import { getPackages } from '../os07/db';
import { getDeliveries } from '../os08/db';
import { getPayments } from '../os09/db';
import { getCertificates } from '../os10/db';
import type { Actor } from '../os04/schema';
import { isOpenBrief, requestFromBrief, type TaskRequest } from './requestFeed';
import {
  BUYER_OS_META,
  CONTRIBUTOR_OS_META,
  TIMELINE_BUYER,
  TIMELINE_CONTRIB,
  bannerCopy,
  buyerWalletFromPayments,
  cleanDisplayName,
  contributorPublicView,
  displayTaskId,
  inferRoleFromCode,
  isOnboardingComplete,
  micaFromConsents,
  mfcFromEligible,
  nextStepForStatus,
  osHref,
  pdidFromKyc,
  shouldShowBanner,
  stripPii,
  walletFromPayouts,
  type ActivityItem,
  type OnboardingMemory,
  type OsGridCard,
  type ProductionCounts,
  type TaskCard,
  type TimelineStep,
  type UprmEvent,
  type UprmRole,
  type UprmState,
  type WalletSnapshot,
  type WalletTx,
} from './schema';

const T_STATE = 'uprm_states';
const T_EVT = 'uprm_events';
const admin: Actor = { role: 'admin', id: 'uprm' };

function mustClient() {
  if (!supabase || !isSupabaseConfigured) throw new Error('Supabase is not configured');
  return supabase;
}

function fromStateRow(r: {
  id: string;
  mf_code: string;
  role: string;
  banner_shown: boolean;
  last_onboarding_step: number | null;
  onboarding_completed_at: string | null;
  last_seen_at: string;
}): UprmState {
  return {
    id: r.id,
    mfCode: r.mf_code,
    role: r.role === 'buyer' ? 'buyer' : 'contributor',
    bannerShown: Boolean(r.banner_shown),
    lastOnboardingStep: r.last_onboarding_step,
    onboardingCompletedAt: r.onboarding_completed_at,
    lastSeenAt: r.last_seen_at,
  };
}

export async function getUprmState(mfCode: string, role: UprmRole): Promise<UprmState | null> {
  const db = mustClient();
  const { data, error } = await db.from(T_STATE).select('*').eq('mf_code', mfCode).eq('role', role).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? fromStateRow(data as Parameters<typeof fromStateRow>[0]) : null;
}

export async function upsertUprmState(
  mfCode: string,
  role: UprmRole,
  patch: Partial<Pick<UprmState, 'bannerShown' | 'lastOnboardingStep' | 'onboardingCompletedAt'>>,
): Promise<UprmState> {
  const db = mustClient();
  const existing = await getUprmState(mfCode, role);
  const now = new Date().toISOString();
  const row: Record<string, unknown> = {
    mf_code: mfCode,
    role,
    banner_shown: patch.bannerShown ?? existing?.bannerShown ?? false,
    last_onboarding_step: patch.lastOnboardingStep ?? existing?.lastOnboardingStep ?? null,
    onboarding_completed_at: patch.onboardingCompletedAt ?? existing?.onboardingCompletedAt ?? null,
    last_seen_at: now,
  };
  if (existing?.id) {
    const { data, error } = await db.from(T_STATE).update(row).eq('id', existing.id).select('*').single();
    if (error) throw new Error(error.message);
    return fromStateRow(data as Parameters<typeof fromStateRow>[0]);
  }
  const { data, error } = await db.from(T_STATE).insert(row).select('*').single();
  if (error) throw new Error(error.message);
  return fromStateRow(data as Parameters<typeof fromStateRow>[0]);
}

export async function markBannerShown(mfCode: string, role: UprmRole): Promise<UprmState> {
  return upsertUprmState(mfCode, role, { bannerShown: true });
}

export async function touchSeen(mfCode: string, role: UprmRole): Promise<void> {
  await upsertUprmState(mfCode, role, {});
}

export async function writeUprmEvent(
  mfCode: string,
  role: UprmRole,
  eventType: string,
  linkedId = '',
): Promise<UprmEvent> {
  const db = mustClient();
  const now = new Date().toISOString();
  const { data, error } = await db
    .from(T_EVT)
    .insert({ mf_code: mfCode, role, event_type: eventType, linked_id: linkedId || '', created_at: now })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  const ev: UprmEvent = {
    id: data.id as string,
    mfCode,
    role,
    eventType,
    linkedId: (data.linked_id as string) || '',
    createdAt: (data.created_at as string) || now,
  };
  await appendCompanionMemory(mfCode, role, eventType, linkedId);
  return ev;
}

export async function listUprmEvents(mfCode: string, role: UprmRole): Promise<UprmEvent[]> {
  const db = mustClient();
  const { data, error } = await db
    .from(T_EVT)
    .select('*')
    .eq('mf_code', mfCode)
    .eq('role', role)
    .order('created_at', { ascending: false })
    .limit(40);
  if (error) throw new Error(error.message);
  return (data || []).map((r) => ({
    id: r.id as string,
    mfCode: r.mf_code as string,
    role: r.role === 'buyer' ? 'buyer' : 'contributor',
    eventType: r.event_type as string,
    linkedId: (r.linked_id as string) || '',
    createdAt: r.created_at as string,
  }));
}

async function appendCompanionMemory(mfCode: string, role: UprmRole, eventType: string, linkedId: string) {
  const db = mustClient();
  const table = role === 'buyer' ? 'mica_buyers' : 'mica_contributors';
  const { data, error } = await db.from(table).select('id, payload').eq('code', mfCode).maybeSingle();
  if (error || !data) return;
  const payload = (data.payload || {}) as Record<string, unknown>;
  const conversation = Array.isArray(payload.conversation) ? [...(payload.conversation as object[])] : [];
  conversation.push({
    id: crypto.randomUUID(),
    role: 'system',
    text: linkedId ? `${eventType} ${linkedId}` : eventType,
    at: new Date().toISOString(),
  });
  await db
    .from(table)
    .update({ payload: { ...payload, conversation }, updated_at: new Date().toISOString() })
    .eq('id', data.id);
}

type MicaRow = { id: string; code: string; status: string; level: number; phase: number; payload: Record<string, unknown>; updated_at?: string };

function memoryFromContributor(row: MicaRow, state: UprmState | null): OnboardingMemory {
  const p = row.payload || {};
  const identity = (p.identity || {}) as Record<string, string | undefined>;
  const skills = (p.skills || {}) as Record<string, unknown>;
  const env = (p.environment || {}) as Record<string, string | undefined>;
  const consents = (p.consents || {}) as { items?: { id?: string; accepted?: boolean; version?: string; at?: string }[] };
  const mica = micaFromConsents(consents.items);
  const phase = Number(p.phase ?? row.phase) || 1;
  const draft = p.draft as boolean | undefined;
  const completedAt = state?.onboardingCompletedAt || (phase >= 10 ? row.updated_at || null : null);
  const complete = isOnboardingComplete(phase, draft, completedAt);
  const trades: string[] = [];
  if (typeof skills.primary === 'string' && skills.primary) trades.push(skills.primary);
  if (typeof skills.profession === 'string' && skills.profession) trades.push(skills.profession);
  if (Array.isArray(skills.categories)) trades.push(...(skills.categories as string[]));
  if (Array.isArray(skills.additional)) trades.push(...(skills.additional as string[]));
  const langs: string[] = [];
  if (identity.language) langs.push(identity.language);
  const loc = [identity.city, env.recordWhere].filter(Boolean).join(' · ');
  const availBits: string[] = [];
  if (typeof skills.employment === 'string' && skills.employment) availBits.push(skills.employment);
  return {
    displayName: cleanDisplayName(identity.displayName || identity.firstName, 'Contributor'),
    mfCode: row.code,
    pdidStatus: pdidFromKyc(identity.kycStatus, identity.kycRef),
    micaConsent: mica.status,
    micaSignedAt: mica.at,
    micaLicenceVersion: mica.version,
    skills: [...new Set(trades.filter(Boolean))],
    location: loc,
    availability: availBits.join(', '),
    languages: langs,
    onboardingCompletedAt: complete ? completedAt || row.updated_at || null : null,
    phase,
    lastOnboardingStep: state?.lastOnboardingStep ?? phase,
    complete,
  };
}

function memoryFromBuyer(row: MicaRow, state: UprmState | null): OnboardingMemory {
  const p = row.payload || {};
  const company = (p.company || {}) as Record<string, string | undefined>;
  const legal = (p.legal || {}) as { items?: { id?: string; accepted?: boolean; version?: string; at?: string }[] };
  const mica = micaFromConsents(legal.items);
  const phase = Number(p.phase ?? row.phase) || 1;
  const draft = p.draft as boolean | undefined;
  const completedAt = state?.onboardingCompletedAt || (phase >= 10 ? row.updated_at || null : null);
  const complete = isOnboardingComplete(phase, draft, completedAt);
  return {
    displayName: 'Buyer',
    mfCode: row.code,
    pdidStatus: pdidFromKyc(company.kycStatus, company.kycRef),
    micaConsent: mica.status,
    micaSignedAt: mica.at,
    micaLicenceVersion: mica.version,
    skills: [],
    location: company.country || '',
    availability: '',
    languages: company.language ? [company.language] : [],
    onboardingCompletedAt: complete ? completedAt || row.updated_at || null : null,
    phase,
    lastOnboardingStep: state?.lastOnboardingStep ?? phase,
    complete,
  };
}

export async function loadOnboardingMemory(mfCode: string, role: UprmRole): Promise<OnboardingMemory | null> {
  const db = mustClient();
  const table = role === 'buyer' ? 'mica_buyers' : 'mica_contributors';
  const { data, error } = await db.from(table).select('id, code, status, level, phase, payload, updated_at').eq('code', mfCode).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const state = await getUprmState(mfCode, role);
  const row = data as MicaRow;
  return role === 'buyer' ? memoryFromBuyer(row, state) : memoryFromContributor(row, state);
}

function fmtDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function fmtWhen(iso?: string): string {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const diff = Date.now() - t;
  const h = Math.round(diff / 3600000);
  if (h < 1) return 'just now';
  if (h < 24) return `${h}h ago`;
  const days = Math.round(h / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return fmtDate(iso);
}

const ACTIVE_PIPE = new Set([
  'Requested',
  'Briefed',
  'Matched',
  'Accepted',
  'Capturing',
  'Uploaded',
  'AutoQA',
  'HumanQA',
  'BuyerQA',
  'Packaged',
]);

function taskCard(v: PipelineVideo, brief: TaskBrief | undefined, loc: string): TaskCard {
  return {
    id: v.taskId,
    displayId: displayTaskId(v.taskId, v.taskName || brief?.taskName || ''),
    title: v.taskName || brief?.taskName || v.taskId,
    trade: brief?.skill || '',
    loc: loc || (brief?.countries || []).join(', '),
    status: v.status,
    next: nextStepForStatus(v.status),
    due: brief?.deadline ? fmtDate(brief.deadline) : '—',
    pay: brief?.payPerVideo ?? 0,
    licence: brief?.licence || '',
    pipelineId: v.id,
    videoId: v.videoId,
    projectRef: readProjectRef(v),
  };
}

export type UprmDashboard = {
  role: UprmRole;
  memory: OnboardingMemory | null;
  state: UprmState | null;
  showBanner: boolean;
  mismatchPath: string | null;
  wallet: WalletSnapshot;
  txs: WalletTx[];
  tasks: TaskCard[];
  briefs: { id: string; displayId: string; title: string; licence: string; pay: number; status: string; pkg: string }[];
  openRequests: TaskRequest[];
  production: ProductionCounts;
  osGrid: OsGridCard[];
  timeline: TimelineStep[];
  timelineTitle: string;
  activity: ActivityItem[];
  packages: { id: string; status: string }[];
  deliveries: { id: string; checksum: string; status: string }[];
  payments: { id: string; amount: number; status: string }[];
  certificates: { id: string; status: string }[];
};

function emptyWallet(): WalletSnapshot {
  return { balance: 0, readyToSpend: 0, totalEarned: 0, totalSpent: 0, escrow: 0, released: 0, unpaid: 0 };
}

/** Layout shell only — zeros and empty lists, never Demo User or fake tasks. */
export function emptyUprmDashboard(role: UprmRole): UprmDashboard {
  const osMeta = role === 'buyer' ? BUYER_OS_META : CONTRIBUTOR_OS_META;
  return {
    role,
    memory: null,
    state: null,
    showBanner: false,
    mismatchPath: null,
    wallet: emptyWallet(),
    txs: [],
    tasks: [],
    briefs: [],
    openRequests: [],
    production: { uploaded: 0, inQa: 0, packaged: 0, delivered: 0, certified: 0 },
    osGrid: osMeta.map((m) => ({ ...m, status: 'Idle', count: '—', href: osHref(m.n, role) })),
    timeline: [],
    timelineTitle: '',
    activity: [],
    packages: [],
    deliveries: [],
    payments: [],
    certificates: [],
  };
}

export async function loadUprmDashboard(mfCode: string, requested: UprmRole): Promise<UprmDashboard> {
  const role = inferRoleFromCode(mfCode, requested);
  const mismatchPath =
    mfCode && role !== requested ? `/dataset-store/uprm?role=${role}&user=${encodeURIComponent(mfCode)}` : null;

  const memory = mfCode ? await loadOnboardingMemory(mfCode, role) : null;
  let state = mfCode ? await getUprmState(mfCode, role) : null;
  if (memory?.complete && mfCode) {
    state = await upsertUprmState(mfCode, role, {
      onboardingCompletedAt: memory.onboardingCompletedAt,
      lastOnboardingStep: memory.phase,
    });
  } else if (mfCode) {
    await touchSeen(mfCode, role).catch(() => undefined);
    state = await getUprmState(mfCode, role);
  }

  const showBanner = shouldShowBanner(Boolean(memory?.complete), Boolean(state?.bannerShown));

  const [briefsAll, pipeline, sessions, reviews, packages, deliveries, payRows, certs, events] = await Promise.all([
    getTaskBriefs(),
    getPipeline(),
    listSessions(),
    listReviews(),
    getPackages(admin),
    getDeliveries(admin).then((rows) => rows.map((r) => r.delivery)),
    getPayments(admin),
    getCertificates(admin),
    mfCode ? listUprmEvents(mfCode, role) : Promise.resolve([] as UprmEvent[]),
  ]);

  const minePipe = role === 'contributor' && mfCode ? pipeline.filter((v) => v.contributorCode === mfCode) : pipeline;
  const loc = memory?.location || '';

  const tasks: TaskCard[] =
    role === 'contributor'
      ? minePipe.filter((v) => ACTIVE_PIPE.has(v.status)).map((v) => taskCard(v, briefsAll.find((b) => b.id === v.taskId), loc))
      : [];

  const buyerBriefs = role === 'buyer' ? briefsAll : [];
  let openRequests: TaskRequest[] = [];
  if (role === 'contributor') {
    const contribRows = mfCode ? await getContributorTags(mfCode) : [];
    const contrib = contribRows.find((c) => c.contributorCode === mfCode) || contribRows[0];
    const openBriefs = briefsAll.filter((b) => isOpenBrief(b.status));
    const matchedBriefs = contrib
      ? openBriefs.filter((b) => runMatching(b, [contrib]).eligible.some((e) => e.contributorCode === contrib.contributorCode))
      : [];
    openRequests = matchedBriefs.map((b) => requestFromBrief({ ...b, buyerCompany: '' }));
  }
  const briefs = buyerBriefs.map((b) => {
    const pkg = packages.find((p) => p.taskId === b.id);
    return {
      id: b.id,
      displayId: displayTaskId(b.id, b.taskName),
      title: b.taskName,
      licence: b.licence,
      pay: b.payPerVideo,
      status: b.status,
      pkg: pkg?.packageId || '—',
    };
  });

  const sessMine = role === 'contributor' && mfCode ? sessions.filter((s) => s.contributorCode === mfCode) : sessions;
  const revMine = role === 'contributor' && mfCode ? reviews.filter((r) => r.contributorCode === mfCode) : reviews;
  const pkgMine =
    role === 'contributor' && mfCode
      ? packages.filter((p) => (p.videos || []).some((v) => v.contributorCode === mfCode))
      : packages;
  const delMine =
    role === 'contributor' && mfCode
      ? deliveries.filter((d) => pkgMine.some((p) => p.id === d.packageId || p.packageId === d.packageCode))
      : deliveries;
  const certMine =
    role === 'contributor' && mfCode
      ? certs.filter((c) => pkgMine.some((p) => p.id === c.packageId || p.packageId === c.packageCode))
      : certs;

  const production: ProductionCounts = {
    uploaded: sessMine.filter((s) => s.status === 'Uploaded' || s.uploadStatus === 'Complete').length,
    inQa: revMine.filter((r) => ['AutoQA', 'HumanQA', 'BuyerQA'].includes(r.status)).length,
    packaged: pkgMine.filter((p) => ['Sealed', 'ReadyForDelivery', 'Delivered', 'Packaged'].includes(p.status)).length,
    delivered: delMine.filter((d) => d.status === 'Confirmed' || d.status === 'Delivered').length,
    certified: certMine.filter((c) => c.status === 'Issued').length,
  };

  const myPayouts = payRows.flatMap((r) => r.payouts).filter((po) => (mfCode ? po.contributorCode === mfCode : true));
  const wallet: WalletSnapshot =
    role === 'contributor'
      ? walletFromPayouts(mfCode ? myPayouts : [])
      : buyerWalletFromPayments(payRows.map((r) => r.payment));

  const payById = new Map(payRows.map((r) => [r.payment.id, r.payment]));
  const txs: WalletTx[] =
    role === 'contributor'
      ? myPayouts.map((po) => {
          const pay = payById.get(po.paymentId);
          const task = displayTaskId(pay?.taskId || '', pay?.taskName || '');
          const val = mfcFromEligible(po.netEligible);
          return {
            date: fmtDate(po.releasedAt || po.updatedAt || po.createdAt),
            type: po.status === 'Released' || po.status === 'Eligible' ? 'Earned — Eligible' : po.status,
            mfc: `+${val} MFC`,
            mfcValue: val,
            taskId: task,
            status: po.status,
          };
        })
      : payRows.map((r) => ({
          date: fmtDate(r.payment.releasedAt || r.payment.paidAt || r.payment.updatedAt),
          type: r.payment.status,
          mfc: `${mfcFromEligible(r.payment.amountDue)} credits`,
          mfcValue: mfcFromEligible(r.payment.amountDue),
          taskId: displayTaskId(r.payment.taskId, r.payment.taskName),
          status: r.payment.status,
        }));

  const osMeta = role === 'buyer' ? BUYER_OS_META : CONTRIBUTOR_OS_META;
  const osCounts = [
    memory?.pdidStatus === 'Verified' ? 'PDID active' : memory?.pdidStatus || '—',
    memory?.micaConsent === 'Signed' ? `Signed${memory.micaLicenceVersion ? ` ${memory.micaLicenceVersion}` : ''}` : 'Not Signed',
    events.length ? `${events.length} entries` : memory?.complete ? 'Active' : '—',
    `${role === 'contributor' ? tasks.length : briefs.length} ${role === 'contributor' ? 'Active Tasks' : 'Briefs'}`,
    `${production.uploaded} uploaded`,
    `${production.inQa} In QA`,
    `${production.packaged} Packaged`,
    `${production.delivered} Delivered`,
    `${payRows.filter((r) => r.payment.status === 'Released').length} Released`,
    `${production.certified} Certified`,
  ];
  const osStatus = [
    memory?.pdidStatus === 'Verified' ? 'Verified' : memory?.pdidStatus || '—',
    memory?.micaConsent === 'Signed' ? 'Signed' : 'Open',
    memory?.complete ? 'Active' : 'Pending',
    tasks.length || briefs.length ? 'Live' : 'Idle',
    production.uploaded ? 'Live' : 'Idle',
    production.inQa ? 'Live' : 'Idle',
    production.packaged ? 'Live' : 'Idle',
    production.delivered ? 'Live' : 'Idle',
    payRows.length ? 'Live' : 'Idle',
    production.certified ? 'Live' : 'Idle',
  ];
  const osGrid: OsGridCard[] = osMeta.map((m, i) => ({
    ...m,
    status: osStatus[i],
    count: osCounts[i],
    href: osHref(m.n, role, mfCode),
  }));

  const labels = role === 'buyer' ? TIMELINE_BUYER : TIMELINE_CONTRIB;
  const jollofPkg = packages.find((p) => /jollof/i.test(`${p.packageId} ${p.packageName} ${p.taskName}`) || p.packageId === 'PKG-001');
  const jollofDel = deliveries.find((d) => d.deliveryId === 'DEL-003' || d.packageCode === 'PKG-001' || d.packageId === jollofPkg?.id);
  const jollofPay = payRows.find((r) => r.payment.paymentId === 'PAY-003' || r.payment.packageCode === 'PKG-001');
  const jollofCert = certs.find((c) => c.certificateId === 'CERT-001' || c.packageCode === 'PKG-001');
  const ids = [
    jollofPkg ? 'Briefed' : '',
    minePipe.some((v) => /jollof/i.test(v.taskName) && ['Accepted', 'Capturing', 'Uploaded', 'AutoQA', 'HumanQA', 'BuyerQA', 'Packaged', 'Delivered', 'Paid'].includes(v.status))
      ? 'Accepted'
      : '',
    sessions.some((s) => /jollof/i.test(s.briefSnapshot?.taskName || '') || s.taskId === jollofPkg?.taskId) ? 'Captured' : '',
    reviews.some((r) => /jollof/i.test(r.taskName || '')) ? 'QA' : '',
    jollofPkg?.packageId || '',
    jollofDel?.deliveryId || '',
    jollofPay?.payment.paymentId || '',
    jollofCert?.certificateId || '',
  ];
  const lastDone = ids.reduce((acc, id, i) => (id ? i : acc), -1);
  const timeline: TimelineStep[] = labels.map((label, i) => ({
    label,
    id: ids[i] || '',
    done: i <= lastDone && Boolean(ids[i]),
    current: i === lastDone,
  }));
  const timelineTitle = jollofPkg || ids.some(Boolean) ? 'Jollof-100' : '';

  const derived: ActivityItem[] = [];
  if (jollofCert) derived.push({ label: 'Certificate Issued', meta: `${jollofCert.certificateId} · Jollof-100 · ${fmtWhen(jollofCert.issuedAt)}`, linkedId: jollofCert.certificateId, at: jollofCert.issuedAt || '' });
  if (jollofPay) derived.push({ label: 'Payment Released', meta: `${jollofPay.payment.paymentId} · Jollof-100 · ${fmtWhen(jollofPay.payment.releasedAt)}`, linkedId: jollofPay.payment.paymentId, at: jollofPay.payment.releasedAt || '' });
  if (jollofDel) derived.push({ label: 'Package Delivered', meta: `${jollofDel.deliveryId} · Jollof-100 · ${fmtWhen(jollofDel.updatedAt)}`, linkedId: jollofDel.deliveryId, at: jollofDel.updatedAt || '' });
  if (jollofPkg) derived.push({ label: 'Package Sealed', meta: `${jollofPkg.packageId} · Jollof-100 · ${fmtWhen(jollofPkg.updatedAt)}`, linkedId: jollofPkg.packageId, at: jollofPkg.updatedAt || '' });
  for (const r of revMine.filter((x) => x.status === 'Packaged').slice(0, 2)) {
    derived.push({ label: 'QA Passed', meta: `${r.id.slice(0, 8)} · ${displayTaskId(r.taskId, r.taskName)} · ${fmtWhen(r.updatedAt)}`, linkedId: r.id, at: r.updatedAt });
  }
  for (const s of sessMine.filter((x) => x.status === 'Uploaded').slice(0, 2)) {
    derived.push({ label: 'Video Uploaded', meta: `${s.id.slice(0, 8)} · ${displayTaskId(s.taskId, s.briefSnapshot?.taskName || '')} · ${fmtWhen(s.updatedAt)}`, linkedId: s.id, at: s.updatedAt });
  }
  for (const e of events) {
    derived.push({
      label: e.eventType,
      meta: `${e.linkedId || e.mfCode} · ${fmtWhen(e.createdAt)}`,
      linkedId: e.linkedId,
      at: e.createdAt,
    });
  }
  derived.sort((a, b) => (a.at < b.at ? 1 : -1));

  const dash: UprmDashboard = {
    role,
    memory,
    state,
    showBanner,
    mismatchPath,
    wallet,
    txs,
    tasks,
    briefs,
    openRequests,
    production,
    osGrid,
    timeline,
    timelineTitle,
    activity: derived.slice(0, 8),
    packages: pkgMine.map((p) => ({ id: p.packageId, status: p.status })),
    deliveries: delMine.map((d) => ({
      id: d.deliveryId,
      checksum: (d.checksumVerified ? 'verified' : 'pending').slice(0, 12),
      status: d.status,
    })),
    payments: payRows.map((r) => ({
      id: r.payment.paymentId,
      amount: mfcFromEligible(r.payment.amountDue),
      status: r.payment.status,
    })),
    certificates: certMine.map((c) => ({ id: c.certificateId, status: c.status })),
  };

  if (role === 'contributor') {
    return contributorPublicView(dash as unknown as Record<string, unknown>) as unknown as UprmDashboard;
  }
  return stripPii(dash);
}

export { bannerCopy };
export type { OnboardingMemory };
