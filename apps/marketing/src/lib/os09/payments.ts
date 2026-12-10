/** OS 09 payments — pure functions. No UI, no DB. Eligible licensed hours only. */

import type { DatasetPackage, PackageVideo } from '../os07/schema';
import type { BuyerDelivery } from '../os08/schema';
import {
  emptyAudit,
  emptyPayout,
  hoursFromSec,
  PLATFORM_FEE,
  round2,
  type BuyerPayment,
  type ContributorPayout,
  type ContributorShare,
  type Os09Method,
  type PaymentAudit,
} from './schema';

export type PackageLike = Pick<
  DatasetPackage,
  'id' | 'packageId' | 'status' | 'taskId' | 'taskName' | 'buyerId' | 'buyerCompany' | 'licence' | 'videoCount' | 'totalDurationSec' | 'videos' | 'manifestJson'
>;

export type DeliveryLike = Pick<BuyerDelivery, 'id' | 'deliveryId' | 'status' | 'checksumVerified' | 'packageId'>;

export type BuyerLike = { id: string; code: string; company: string };

function sharesFrom(videos: PackageVideo[], fallbackHours: number): ContributorShare[] {
  const map = new Map<string, number>();
  for (const v of videos || []) {
    const code = v.contributorCode || 'MF-0000';
    map.set(code, (map.get(code) || 0) + (v.durationSec || 0));
  }
  if (!map.size && fallbackHours > 0) return [{ contributorCode: 'MF-0000', eligibleHours: fallbackHours }];
  return [...map.entries()].map(([contributorCode, sec]) => ({
    contributorCode,
    eligibleHours: hoursFromSec(sec),
  }));
}

export function eligibleHoursOf(pkg: PackageLike): number {
  const fromVideos = (pkg.videos || []).reduce((s, v) => s + (v.durationSec || 0), 0);
  const sec = fromVideos || pkg.totalDurationSec || pkg.manifestJson?.totalDurationSec || 0;
  return hoursFromSec(sec);
}

export function createInvoice(
  pkg: PackageLike,
  delivery: DeliveryLike,
  buyer: BuyerLike,
  ratePerHour: number,
  method: Os09Method,
  now = new Date(),
): { payment: BuyerPayment; auditEntry: PaymentAudit } {
  if (pkg.status !== 'Delivered' || delivery.status !== 'Confirmed' || delivery.checksumVerified !== true) {
    throw new Error('Package not delivered + confirmed + checksum verified');
  }
  const eligibleHours = eligibleHoursOf(pkg);
  const amountDue = round2(eligibleHours * ratePerHour);
  const paymentId = `PAY-${now.getTime().toString(36).toUpperCase().slice(-6)}`;
  const id = crypto.randomUUID();
  const payment: BuyerPayment = {
    id,
    paymentId,
    packageId: pkg.id,
    packageCode: pkg.packageId,
    deliveryId: delivery.deliveryId,
    deliveryUuid: delivery.id,
    taskId: pkg.taskId,
    taskName: pkg.taskName,
    buyerId: buyer.id,
    buyerCode: buyer.code,
    buyerCompany: buyer.company,
    licence: pkg.licence,
    eligibleHours,
    ratePerHour,
    amountDue,
    currency: 'GBP',
    method,
    status: 'Unpaid',
    paidAt: '',
    releasedAt: '',
    coolingEndsAt: '',
    videoCount: pkg.videoCount || (pkg.videos || []).length,
    dueDate: new Date(now.getTime() + 14 * 86400000).toISOString().slice(0, 10),
    confirmed: true,
    checksumVerified: true,
    contributors: sharesFrom(pkg.videos || [], eligibleHours),
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
  const auditEntry = emptyAudit({
    paymentId: id,
    actorCode: 'ADMIN-001',
    actorRole: 'Admin',
    action: 'InvoiceCreated',
    amount: 0,
    result: 'Success',
    reason: `${payment.packageCode} · ${eligibleHours}h × £${ratePerHour}`,
    createdAt: now.toISOString(),
  });
  return { payment, auditEntry };
}

export function payInvoice(
  payment: BuyerPayment,
  actor: { code: string; role: 'Buyer' | 'Admin' },
  now = new Date(),
): { paymentPatch: BuyerPayment; payoutRows: ContributorPayout[]; auditEntries: PaymentAudit[] } {
  if (payment.status !== 'Unpaid') throw new Error('Invoice already paid / refunded / disputed');
  const coolingEndsAt = new Date(now.getTime() + 7 * 86400000).toISOString();
  const paymentPatch: BuyerPayment = {
    ...payment,
    status: 'PaidHeld',
    paidAt: now.toISOString(),
    coolingEndsAt,
    updatedAt: now.toISOString(),
  };
  const shares = payment.contributors.length
    ? payment.contributors
    : [{ contributorCode: 'MF-0000', eligibleHours: payment.eligibleHours }];
  const payoutRows = shares.map((s, i) => {
    const gross = round2(s.eligibleHours * payment.ratePerHour);
    const fee = round2(gross * PLATFORM_FEE);
    return emptyPayout({
      id: crypto.randomUUID(),
      payoutId: `PO-${now.getTime().toString(36).toUpperCase().slice(-5)}${i}`,
      paymentId: payment.id,
      packageId: payment.packageId,
      contributorCode: s.contributorCode,
      eligibleHours: s.eligibleHours,
      grossEligible: gross,
      platformFee: fee,
      netEligible: round2(gross - fee),
      status: 'Eligible',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    });
  });
  const auditEntries = [
    emptyAudit({
      paymentId: payment.id,
      actorCode: actor.code,
      actorRole: actor.role,
      action: 'Paid',
      amount: payment.amountDue,
      result: 'Success',
      reason: 'Held in escrow',
      createdAt: now.toISOString(),
    }),
    emptyAudit({
      paymentId: payment.id,
      actorCode: 'SYSTEM',
      actorRole: 'System',
      action: 'Held',
      amount: 0,
      result: 'Success',
      reason: `Escrow — cooling until ${coolingEndsAt}`,
      createdAt: now.toISOString(),
    }),
  ];
  return { paymentPatch, payoutRows, auditEntries };
}

export function checkReleaseAllowed(
  payment: BuyerPayment,
  delivery: DeliveryLike,
  now = new Date(),
): { allowed: boolean; reason: string } {
  if (payment.status === 'Disputed') return { allowed: false, reason: 'Disputed — payout frozen' };
  if (payment.status !== 'PaidHeld') return { allowed: false, reason: 'Payment not in escrow' };
  if (delivery.status !== 'Confirmed') return { allowed: false, reason: 'Delivery not confirmed' };
  if (delivery.checksumVerified !== true) return { allowed: false, reason: 'Checksum not verified' };
  if (payment.coolingEndsAt && now.getTime() < Date.parse(payment.coolingEndsAt)) {
    const daysLeft = Math.max(1, Math.ceil((Date.parse(payment.coolingEndsAt) - now.getTime()) / 86400000));
    return { allowed: false, reason: `Cooling not passed — ${daysLeft} days left` };
  }
  return { allowed: true, reason: '' };
}

export function releasePayout(
  payment: BuyerPayment,
  payouts: ContributorPayout[],
  delivery: DeliveryLike,
  now = new Date(),
): { paymentPatch: BuyerPayment; payoutPatches: ContributorPayout[]; auditEntry: PaymentAudit } {
  const check = checkReleaseAllowed(payment, delivery, now);
  if (!check.allowed) throw new Error(check.reason);
  const paymentPatch: BuyerPayment = {
    ...payment,
    status: 'Released',
    releasedAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
  const payoutPatches = payouts.map((p) =>
    p.status === 'Eligible'
      ? { ...p, status: 'Released' as const, releasedAt: now.toISOString(), updatedAt: now.toISOString() }
      : p,
  );
  const auditEntry = emptyAudit({
    paymentId: payment.id,
    actorCode: 'ADMIN-001',
    actorRole: 'Admin',
    action: 'Released',
    amount: payment.amountDue,
    result: 'Success',
    reason: 'Eligible payouts released',
    createdAt: now.toISOString(),
  });
  return { paymentPatch, payoutPatches, auditEntry };
}

export function refundPayment(
  payment: BuyerPayment,
  payouts: ContributorPayout[],
  admin: { code: string },
  reason: string,
  now = new Date(),
): {
  paymentPatch: BuyerPayment;
  payoutPatches: ContributorPayout[];
  packagePatch: { id: string; status: 'ReadyForDelivery' };
  auditEntry: PaymentAudit;
} {
  if (payment.status !== 'PaidHeld') throw new Error('Only PaidHeld can be refunded');
  const paymentPatch: BuyerPayment = { ...payment, status: 'Refunded', updatedAt: now.toISOString() };
  const payoutPatches = payouts.map((p) =>
    p.status === 'Eligible' ? { ...p, status: 'Held' as const, updatedAt: now.toISOString() } : p,
  );
  const packagePatch = { id: payment.packageId, status: 'ReadyForDelivery' as const };
  const auditEntry = emptyAudit({
    paymentId: payment.id,
    actorCode: admin.code || 'ADMIN-001',
    actorRole: 'Admin',
    action: 'Refunded',
    amount: payment.amountDue,
    result: 'Success',
    reason: reason || 'Refunded by Admin',
    createdAt: now.toISOString(),
  });
  return { paymentPatch, payoutPatches, packagePatch, auditEntry };
}

export function disputePayment(
  payment: BuyerPayment,
  payouts: ContributorPayout[],
  buyer: { code: string },
  reason: string,
  now = new Date(),
): { paymentPatch: BuyerPayment; payoutPatches: ContributorPayout[]; auditEntry: PaymentAudit } {
  if (payment.status !== 'PaidHeld') throw new Error('Only PaidHeld can be disputed');
  const paymentPatch: BuyerPayment = { ...payment, status: 'Disputed', updatedAt: now.toISOString() };
  const payoutPatches = payouts.map((p) =>
    p.status === 'Eligible' ? { ...p, status: 'Held' as const, updatedAt: now.toISOString() } : p,
  );
  const auditEntry = emptyAudit({
    paymentId: payment.id,
    actorCode: buyer.code || 'B-001',
    actorRole: 'Buyer',
    action: 'Disputed',
    amount: payment.amountDue,
    result: 'Success',
    reason: reason || 'Disputed by Buyer — payout frozen',
    createdAt: now.toISOString(),
  });
  return { paymentPatch, payoutPatches, auditEntry };
}

export function clearDispute(
  payment: BuyerPayment,
  payouts: ContributorPayout[],
  admin: { code: string },
  now = new Date(),
): { paymentPatch: BuyerPayment; payoutPatches: ContributorPayout[]; auditEntry: PaymentAudit } {
  if (payment.status !== 'Disputed') throw new Error('No dispute to clear');
  const paymentPatch: BuyerPayment = {
    ...payment,
    status: 'PaidHeld',
    coolingEndsAt: payment.coolingEndsAt,
    updatedAt: now.toISOString(),
  };
  const payoutPatches = payouts.map((p) =>
    p.status === 'Held' ? { ...p, status: 'Eligible' as const, updatedAt: now.toISOString() } : p,
  );
  const auditEntry = emptyAudit({
    paymentId: payment.id,
    actorCode: admin.code || 'ADMIN-001',
    actorRole: 'Admin',
    action: 'DisputeCleared',
    amount: 0,
    result: 'Success',
    reason: 'Cooling clock unchanged',
    createdAt: now.toISOString(),
  });
  return { paymentPatch, payoutPatches, auditEntry };
}

export function getPaymentForBuyer(payment: BuyerPayment, payouts: ContributorPayout[], audit: PaymentAudit[], actorId?: string) {
  const owner = !actorId || actorId === payment.buyerId || actorId === payment.buyerCode;
  return {
    id: payment.id,
    paymentId: payment.paymentId,
    packageCode: payment.packageCode,
    taskName: payment.taskName,
    licence: payment.licence,
    eligibleHours: payment.eligibleHours,
    ratePerHour: payment.ratePerHour,
    amountDue: payment.amountDue,
    currency: payment.currency,
    method: payment.method,
    status: payment.status,
    paidAt: payment.paidAt,
    releasedAt: payment.releasedAt,
    coolingEndsAt: payment.coolingEndsAt,
    payouts: payouts.map((p) => ({
      contributorCode: p.contributorCode,
      eligibleHours: p.eligibleHours,
      netEligible: p.netEligible,
      status: p.status,
    })),
    audit: audit.map((a) => ({
      actorCode: a.actorCode,
      action: a.action,
      amount: a.amount,
      result: a.result,
      reason: a.reason,
      createdAt: a.createdAt,
    })),
    ...(owner ? { buyerId: payment.buyerId, buyerCompany: payment.buyerCompany, buyerCode: payment.buyerCode } : {}),
  };
}

export function getPaymentForContributor(payment: BuyerPayment, payouts: ContributorPayout[], contributorCode: string) {
  return {
    ...payment,
    buyerCompany: '[Buyer]',
    buyerId: '',
    payouts: payouts.filter((p) => p.contributorCode === contributorCode),
  };
}

export function getPaymentForAdmin(payment: BuyerPayment, payouts: ContributorPayout[], audit: PaymentAudit[]) {
  return { ...payment, payouts, audit };
}

export function methodFromUi(raw: string): Os09Method {
  if (raw === 'Bank Transfer' || raw === 'BankTransfer') return 'BankTransfer';
  if (raw === 'MCL Wallet' || raw === 'MCLWallet') return 'MCLWallet';
  return 'Stripe';
}

export function methodToUi(m: Os09Method): 'Stripe' | 'Bank Transfer' | 'MCL Wallet' {
  if (m === 'BankTransfer') return 'Bank Transfer';
  if (m === 'MCLWallet') return 'MCL Wallet';
  return 'Stripe';
}

export function actionToUi(action: string): string {
  return action.replace(/([a-z])([A-Z])/g, '$1 $2');
}
