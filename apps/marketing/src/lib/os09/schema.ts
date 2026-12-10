/** OS 09 — Payments. Packages from OS 07, deliveries from OS 08. Eligible hours only. */

import type { Actor, Licence } from '../os04/schema';

export type { Actor };
export type Os09Licence = Licence;

export const OS09_PAY_STATUSES = ['Unpaid', 'PaidHeld', 'Released', 'Refunded', 'Disputed'] as const;
export type Os09PayStatus = (typeof OS09_PAY_STATUSES)[number];

export const OS09_PAYOUT_STATUSES = ['Pending', 'Eligible', 'Released', 'Held'] as const;
export type Os09PayoutStatus = (typeof OS09_PAYOUT_STATUSES)[number];

export const OS09_METHODS = ['Stripe', 'BankTransfer', 'MCLWallet'] as const;
export type Os09Method = (typeof OS09_METHODS)[number];

export const OS09_ACTIONS = [
  'InvoiceCreated',
  'Paid',
  'Held',
  'Released',
  'Refunded',
  'Disputed',
  'DisputeCleared',
] as const;
export type Os09Action = (typeof OS09_ACTIONS)[number];

export const OS09_RESULTS = ['Success', 'Failed', 'Blocked'] as const;
export type Os09Result = (typeof OS09_RESULTS)[number];

export const OS09_ROLES = ['Buyer', 'Admin', 'System', 'Contributor'] as const;
export type Os09ActorRole = (typeof OS09_ROLES)[number];

export const PLATFORM_FEE = 0.15;

export type ContributorShare = {
  contributorCode: string;
  eligibleHours: number;
};

export type PaymentAudit = {
  id: string;
  paymentId: string;
  payoutId: string;
  actorCode: string;
  actorRole: Os09ActorRole;
  action: Os09Action;
  amount: number;
  result: Os09Result;
  reason: string;
  createdAt: string;
};

export type ContributorPayout = {
  id: string;
  payoutId: string;
  paymentId: string;
  packageId: string;
  contributorCode: string;
  eligibleHours: number;
  grossEligible: number;
  platformFee: number;
  netEligible: number;
  status: Os09PayoutStatus;
  releasedAt: string;
  createdAt: string;
  updatedAt: string;
};

export type BuyerPayment = {
  id: string;
  paymentId: string;
  packageId: string;
  packageCode: string;
  deliveryId: string;
  deliveryUuid: string;
  taskId: string;
  taskName: string;
  buyerId: string;
  buyerCode: string;
  buyerCompany: string;
  licence: Os09Licence;
  eligibleHours: number;
  ratePerHour: number;
  amountDue: number;
  currency: 'GBP';
  method: Os09Method;
  status: Os09PayStatus;
  paidAt: string;
  releasedAt: string;
  coolingEndsAt: string;
  videoCount: number;
  dueDate: string;
  confirmed: boolean;
  checksumVerified: boolean;
  contributors: ContributorShare[];
  createdAt: string;
  updatedAt: string;
};

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function hoursFromSec(sec: number): number {
  return round2((sec || 0) / 3600);
}

export function emptyAudit(
  partial: Partial<PaymentAudit> & Pick<PaymentAudit, 'paymentId' | 'action'>,
): PaymentAudit {
  return {
    id: crypto.randomUUID(),
    payoutId: '',
    actorCode: 'SYSTEM',
    actorRole: 'System',
    amount: 0,
    result: 'Success',
    reason: '',
    createdAt: new Date().toISOString(),
    ...partial,
  };
}

export function emptyPayout(
  partial: Partial<ContributorPayout> & Pick<ContributorPayout, 'id' | 'payoutId' | 'paymentId' | 'packageId' | 'contributorCode'>,
): ContributorPayout {
  const now = new Date().toISOString();
  return {
    eligibleHours: 0,
    grossEligible: 0,
    platformFee: 0,
    netEligible: 0,
    status: 'Pending',
    releasedAt: '',
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}

export function emptyPayment(
  partial: Partial<BuyerPayment> & Pick<BuyerPayment, 'id' | 'paymentId' | 'packageId' | 'packageCode'>,
): BuyerPayment {
  const now = new Date().toISOString();
  return {
    deliveryId: '',
    deliveryUuid: '',
    taskId: '',
    taskName: '',
    buyerId: '',
    buyerCode: '',
    buyerCompany: '',
    licence: 'Non-exclusive',
    eligibleHours: 0,
    ratePerHour: 0,
    amountDue: 0,
    currency: 'GBP',
    method: 'Stripe',
    status: 'Unpaid',
    paidAt: '',
    releasedAt: '',
    coolingEndsAt: '',
    videoCount: 0,
    dueDate: '',
    confirmed: false,
    checksumVerified: false,
    contributors: [],
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}
