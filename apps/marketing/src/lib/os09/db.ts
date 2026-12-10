/** OS 09 DB — same supabase-js client as OS 04–08. No IndexedDB. Eligible pay only. */

import { supabase, isSupabaseConfigured } from '../supabase';
import type { Actor } from '../os04/schema';
import { getPackage, getPackages } from '../os07/db';
import type { DatasetPackage } from '../os07/schema';
import { getDeliveries, getDelivery } from '../os08/db';
import type { BuyerDelivery } from '../os08/schema';
import {
  checkReleaseAllowed,
  clearDispute as clearPure,
  createInvoice as createPure,
  disputePayment as disputePure,
  getPaymentForBuyer,
  getPaymentForContributor,
  methodFromUi,
  payInvoice as payPure,
  refundPayment as refundPure,
  releasePayout as releasePure,
  type BuyerLike,
} from './payments';
import { emptyAudit, type BuyerPayment, type ContributorPayout, type Os09Method, type Os09PayStatus, type PaymentAudit } from './schema';
import { buildSeedPayments, type SeedDel, type SeedPkg } from './seed';

const T_PAY = 'os09_buyer_payments';
const T_PO = 'os09_contributor_payouts';
const T_AUD = 'os09_payment_audit';
const T_PKG = 'os07_dataset_packages';

function mustClient() {
  if (!supabase || !isSupabaseConfigured) throw new Error('Supabase is not configured');
  return supabase;
}

const adminActor: Actor = { role: 'admin', id: 'os09' };

function toPayRow(p: BuyerPayment) {
  return {
    id: p.id,
    payment_id: p.paymentId,
    package_id: p.packageId,
    package_code: p.packageCode,
    delivery_id: p.deliveryId,
    task_id: p.taskId,
    task_name: p.taskName,
    buyer_id: p.buyerId,
    buyer_code: p.buyerCode,
    buyer_company: p.buyerCompany,
    licence: p.licence,
    eligible_hours: p.eligibleHours,
    rate_per_hour: p.ratePerHour,
    amount_due: p.amountDue,
    currency: p.currency,
    method: p.method,
    status: p.status,
    paid_at: p.paidAt || null,
    released_at: p.releasedAt || null,
    cooling_ends_at: p.coolingEndsAt || null,
    payload: p,
    created_at: p.createdAt,
    updated_at: p.updatedAt,
  };
}

function fromPayRow(r: { payload?: BuyerPayment }): BuyerPayment {
  if (r.payload && r.payload.id) return r.payload;
  throw new Error('Payment row missing payload');
}

function toPoRow(p: ContributorPayout) {
  return {
    id: p.id,
    payout_id: p.payoutId,
    payment_id: p.paymentId,
    package_id: p.packageId,
    contributor_code: p.contributorCode,
    eligible_hours: p.eligibleHours,
    gross_eligible: p.grossEligible,
    platform_fee: p.platformFee,
    net_eligible: p.netEligible,
    status: p.status,
    released_at: p.releasedAt || null,
    payload: p,
    created_at: p.createdAt,
    updated_at: p.updatedAt,
  };
}

function fromPoRow(r: { payload?: ContributorPayout } & Record<string, unknown>): ContributorPayout {
  if (r.payload && r.payload.id) return r.payload;
  throw new Error('Payout row missing payload');
}

function toAudRow(a: PaymentAudit) {
  return {
    id: a.id,
    payment_id: a.paymentId,
    payout_id: a.payoutId || '',
    actor_code: a.actorCode,
    actor_role: a.actorRole,
    action: a.action,
    amount: a.amount,
    result: a.result,
    reason: a.reason || '',
    created_at: a.createdAt,
  };
}

function fromAudRow(r: Record<string, unknown>): PaymentAudit {
  return {
    id: String(r.id),
    paymentId: String(r.payment_id),
    payoutId: String(r.payout_id || ''),
    actorCode: String(r.actor_code || 'SYSTEM'),
    actorRole: (r.actor_role as PaymentAudit['actorRole']) || 'System',
    action: r.action as PaymentAudit['action'],
    amount: Number(r.amount || 0),
    result: (r.result as PaymentAudit['result']) || 'Success',
    reason: String(r.reason || ''),
    createdAt: String(r.created_at),
  };
}

async function upsertPayment(p: BuyerPayment) {
  const db = mustClient();
  const { error } = await db.from(T_PAY).upsert(toPayRow(p), { onConflict: 'id' });
  if (error) throw new Error(error.message);
}

async function upsertPayout(p: ContributorPayout) {
  const db = mustClient();
  const { error } = await db.from(T_PO).upsert(toPoRow(p), { onConflict: 'id' });
  if (error) throw new Error(error.message);
}

async function appendAudit(a: PaymentAudit) {
  const db = mustClient();
  const { error } = await db.from(T_AUD).insert(toAudRow(a));
  if (error) throw new Error(error.message);
}

async function listPayments(): Promise<BuyerPayment[]> {
  const db = mustClient();
  const { data, error } = await db.from(T_PAY).select('payload, updated_at').order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []).map((row) => fromPayRow(row as { payload: BuyerPayment }));
}

async function listPayouts(paymentUuid?: string): Promise<ContributorPayout[]> {
  const db = mustClient();
  let q = db.from(T_PO).select('payload').order('created_at', { ascending: true });
  if (paymentUuid) q = q.eq('payment_id', paymentUuid);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data || []).map((row) => fromPoRow(row as { payload: ContributorPayout }));
}

async function listAudit(paymentUuid?: string): Promise<PaymentAudit[]> {
  const db = mustClient();
  let q = db.from(T_AUD).select('*').order('created_at', { ascending: true });
  if (paymentUuid) q = q.eq('payment_id', paymentUuid);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data || []).map((row) => fromAudRow(row as Record<string, unknown>));
}

function findPay(rows: BuyerPayment[], id: string) {
  return rows.find((p) => p.id === id || p.paymentId === id);
}

async function loadPackage(id: string): Promise<DatasetPackage> {
  const pkg = await getPackage(id, adminActor);
  if (!pkg) throw new Error(`Unknown package ${id}`);
  return pkg;
}

async function loadDeliveryFor(pkg: DatasetPackage): Promise<BuyerDelivery | null> {
  const rows = await getDeliveries(adminActor);
  const match = rows
    .map((r) => r.delivery)
    .filter((d) => d.packageId === pkg.id || d.packageCode === pkg.packageId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return match.find((d) => d.status === 'Confirmed' && d.checksumVerified) || match[0] || null;
}

export async function getDeliveredPackages(actor: Actor = adminActor): Promise<{ pkg: DatasetPackage; delivery: BuyerDelivery }[]> {
  const [packages, deliveries] = await Promise.all([getPackages(actor) as Promise<DatasetPackage[]>, getDeliveries(actor)]);
  const dels = deliveries.map((d) => d.delivery);
  const out: { pkg: DatasetPackage; delivery: BuyerDelivery }[] = [];
  for (const pkg of packages) {
    if (pkg.status !== 'Delivered') continue;
    const del = dels.find(
      (d) => (d.packageId === pkg.id || d.packageCode === pkg.packageId) && d.status === 'Confirmed' && d.checksumVerified,
    );
    if (!del) continue;
    out.push({ pkg, delivery: del });
  }
  return out;
}

export async function getPayments(
  actor: Actor = adminActor,
  status?: Os09PayStatus,
  buyerId?: string,
): Promise<{ payment: BuyerPayment; payouts: ContributorPayout[]; audit: PaymentAudit[] }[]> {
  let rows = await listPayments();
  const payouts = await listPayouts();
  const audits = await listAudit();
  if (status) rows = rows.filter((p) => p.status === status);
  if (buyerId) rows = rows.filter((p) => p.buyerId === buyerId || p.buyerCode === buyerId);
  if (actor.role === 'buyer') rows = rows.filter((p) => p.buyerId === actor.id || p.buyerCode === actor.id);
  if (actor.role === 'contributor') {
    const ids = new Set(payouts.filter((po) => po.contributorCode === actor.id).map((po) => po.paymentId));
    rows = rows.filter((p) => ids.has(p.id) || ids.has(p.paymentId));
  }
  return rows.map((p) => ({
    payment: p,
    payouts: payouts.filter((po) => po.paymentId === p.id),
    audit: audits.filter((a) => a.paymentId === p.id),
  }));
}

export async function getPayment(id: string): Promise<{ payment: BuyerPayment; payouts: ContributorPayout[]; audit: PaymentAudit[] }> {
  const rows = await listPayments();
  const p = findPay(rows, id);
  if (!p) throw new Error(`Unknown payment ${id}`);
  const payouts = (await listPayouts()).filter((po) => po.paymentId === p.id);
  const audit = await listAudit(p.id);
  return { payment: p, payouts, audit };
}

function buyerOf(pkg: DatasetPackage, buyerId: string): BuyerLike {
  const code = buyerId.startsWith('B-') ? buyerId : pkg.buyerId || buyerId;
  return { id: buyerId || pkg.buyerId, code: code.length <= 12 ? code : `B-${code.slice(-3)}`, company: pkg.buyerCompany || '' };
}

export async function createInvoiceInDb(
  packageId: string,
  buyerId: string,
  ratePerHour: number,
  method: Os09Method | string,
): Promise<BuyerPayment> {
  const pkg = await loadPackage(packageId);
  const delivery = await loadDeliveryFor(pkg);
  if (!delivery) throw new Error('Package not delivered + confirmed + checksum verified');
  const { payment, auditEntry } = createPure(pkg, delivery, buyerOf(pkg, buyerId || pkg.buyerId), ratePerHour, methodFromUi(String(method)));
  await upsertPayment(payment);
  await appendAudit(auditEntry);
  return payment;
}

export async function payInvoiceInDb(paymentId: string, actor: { code: string; role: 'Buyer' | 'Admin' }): Promise<{ payment: BuyerPayment; payouts: ContributorPayout[] }> {
  const { payment } = await getPayment(paymentId);
  const { paymentPatch, payoutRows, auditEntries } = payPure(payment, actor);
  await upsertPayment(paymentPatch);
  for (const po of payoutRows) await upsertPayout(po);
  for (const a of auditEntries) await appendAudit(a);
  return { payment: paymentPatch, payouts: payoutRows };
}

async function deliveryOf(payment: BuyerPayment): Promise<BuyerDelivery> {
  try {
    const { delivery } = await getDelivery(payment.deliveryUuid || payment.deliveryId);
    return delivery;
  } catch {
    const rows = await getDeliveries(adminActor);
    const d = rows.map((r) => r.delivery).find((x) => x.deliveryId === payment.deliveryId || x.id === payment.deliveryUuid);
    if (!d) {
      return {
        id: payment.deliveryUuid,
        deliveryId: payment.deliveryId,
        status: payment.confirmed ? 'Confirmed' : 'Ready',
        checksumVerified: payment.checksumVerified,
        packageId: payment.packageId,
      } as BuyerDelivery;
    }
    return d;
  }
}

export async function releasePayoutInDb(paymentId: string, _adminId: string): Promise<BuyerPayment> {
  void _adminId;
  const { payment, payouts } = await getPayment(paymentId);
  const delivery = await deliveryOf(payment);
  const check = checkReleaseAllowed(payment, delivery);
  if (!check.allowed) {
    await appendAudit(
      emptyAudit({
        paymentId: payment.id,
        actorCode: 'ADMIN-001',
        actorRole: 'Admin',
        action: 'Released',
        amount: 0,
        result: 'Blocked',
        reason: check.reason,
      }),
    );
    throw new Error(check.reason);
  }
  const { paymentPatch, payoutPatches, auditEntry } = releasePure(payment, payouts, delivery);
  await upsertPayment(paymentPatch);
  for (const po of payoutPatches) await upsertPayout(po);
  await appendAudit(auditEntry);
  return paymentPatch;
}

async function setPackageStatus(packageId: string, status: DatasetPackage['status']) {
  const db = mustClient();
  const { data, error } = await db.from(T_PKG).select('payload').eq('id', packageId).maybeSingle();
  if (error) throw new Error(error.message);
  const pkg = data?.payload as DatasetPackage | undefined;
  if (!pkg?.id) throw new Error(`Unknown package ${packageId}`);
  const next: DatasetPackage = { ...pkg, status, updatedAt: new Date().toISOString() };
  const { error: u } = await db.from(T_PKG).upsert(
    {
      id: next.id,
      package_id: next.packageId,
      task_id: next.taskId,
      task_name: next.taskName,
      buyer_id: next.buyerId,
      buyer_company: next.buyerCompany,
      licence: next.licence,
      licence_scope: next.licenceScope,
      licence_version: next.licenceVersion,
      video_count: next.videoCount,
      target_count: next.targetCount,
      total_duration_sec: next.totalDurationSec,
      total_size_bytes: next.totalSizeBytes,
      manifest_json: next.manifestJson,
      certificate_url: next.certificateUrl,
      status: next.status,
      payload: next,
      updated_at: next.updatedAt,
    },
    { onConflict: 'id' },
  );
  if (u) throw new Error(u.message);
}

export async function refundPaymentInDb(paymentId: string, adminId: string, reason: string): Promise<BuyerPayment> {
  const { payment, payouts } = await getPayment(paymentId);
  const { paymentPatch, payoutPatches, packagePatch, auditEntry } = refundPure(payment, payouts, { code: adminId || 'ADMIN-001' }, reason);
  await upsertPayment(paymentPatch);
  for (const po of payoutPatches) await upsertPayout(po);
  await setPackageStatus(packagePatch.id, packagePatch.status);
  await appendAudit(auditEntry);
  return paymentPatch;
}

export async function disputePaymentInDb(paymentId: string, buyerId: string, reason: string): Promise<BuyerPayment> {
  const { payment, payouts } = await getPayment(paymentId);
  const { paymentPatch, payoutPatches, auditEntry } = disputePure(payment, payouts, { code: buyerId || payment.buyerCode }, reason);
  await upsertPayment(paymentPatch);
  for (const po of payoutPatches) await upsertPayout(po);
  await appendAudit(auditEntry);
  return paymentPatch;
}

export async function clearDisputeInDb(paymentId: string, adminId: string): Promise<BuyerPayment> {
  const { payment, payouts } = await getPayment(paymentId);
  const { paymentPatch, payoutPatches, auditEntry } = clearPure(payment, payouts, { code: adminId || 'ADMIN-001' });
  await upsertPayment(paymentPatch);
  for (const po of payoutPatches) await upsertPayout(po);
  await appendAudit(auditEntry);
  return paymentPatch;
}

export function paymentView(payment: BuyerPayment, payouts: ContributorPayout[], audit: PaymentAudit[], actor: Actor) {
  if (actor.role === 'buyer') return getPaymentForBuyer(payment, payouts, audit, actor.id);
  if (actor.role === 'contributor') return getPaymentForContributor(payment, payouts, actor.id);
  return { ...payment, payouts, audit };
}

export async function seedIfEmpty(): Promise<{ seeded: boolean; payments: number; payouts: number; audits: number }> {
  const db = mustClient();
  const { count, error } = await db.from(T_PAY).select('id', { count: 'exact', head: true });
  if (error) throw new Error(error.message);
  if ((count || 0) > 0) return { seeded: false, payments: count || 0, payouts: 0, audits: 0 };

  const pkgs = (await getPackages(adminActor)) as DatasetPackage[];
  const dels = (await getDeliveries(adminActor)).map((d) => d.delivery);
  const seedPkgs: SeedPkg[] = pkgs.map((p) => ({
    id: p.id,
    packageId: p.packageId,
    taskId: p.taskId,
    taskName: p.taskName,
    buyerId: p.buyerId,
    buyerCompany: p.buyerCompany,
    licence: p.licence,
    videoCount: p.videoCount,
    totalDurationSec: p.totalDurationSec,
    videos: (p.videos || []).map((v) => ({ contributorCode: v.contributorCode, durationSec: v.durationSec })),
  }));
  const seedDels: SeedDel[] = dels.map((d) => ({
    id: d.id,
    deliveryId: d.deliveryId,
    packageId: d.packageId,
    packageCode: d.packageCode,
    status: d.status,
    checksumVerified: d.checksumVerified,
  }));
  const { payments, payouts, audits } = buildSeedPayments(seedPkgs, seedDels);
  for (const p of payments) await upsertPayment(p);
  for (const po of payouts) await upsertPayout(po);
  for (const a of audits) await appendAudit(a);
  return { seeded: true, payments: payments.length, payouts: payouts.length, audits: audits.length };
}

export type { BuyerPayment, ContributorPayout, PaymentAudit };
