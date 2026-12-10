/** OS 09 seed — 3 payments + payouts + 8 audit rows. Uses live OS 07/08 rows when present. */

import { PLATFORM_FEE, round2, emptyAudit, emptyPayment, emptyPayout, type BuyerPayment, type ContributorPayout, type PaymentAudit } from './schema';

export type SeedPkg = {
  id: string;
  packageId: string;
  taskId: string;
  taskName: string;
  buyerId: string;
  buyerCompany: string;
  licence: 'Exclusive' | 'Non-exclusive';
  videoCount: number;
  totalDurationSec: number;
  videos: { contributorCode: string; durationSec: number }[];
};

export type SeedDel = {
  id: string;
  deliveryId: string;
  packageId: string;
  packageCode: string;
  status: string;
  checksumVerified: boolean;
};

const JOLLOF_CODES = [
  'MF-1001', 'MF-1002', 'MF-1003', 'MF-1004', 'MF-1005', 'MF-1006',
  'MF-1013', 'MF-1014', 'MF-1015', 'MF-1016', 'MF-1017', 'MF-1018',
];

function hours(sec: number) {
  return round2((sec || 0) / 3600);
}

export function buildSeedPayments(
  packages: SeedPkg[],
  deliveries: SeedDel[],
): { payments: BuyerPayment[]; payouts: ContributorPayout[]; audits: PaymentAudit[] } {
  const byCode = Object.fromEntries(packages.map((p) => [p.packageId, p]));
  const delByCode = Object.fromEntries(deliveries.map((d) => [d.deliveryId, d]));
  const now = Date.now();
  const day = 86400000;

  const ankara = byCode['PKG-003'];
  const brake = byCode['PKG-002'];
  const jollof = byCode['PKG-001'];
  const d1 = delByCode['DEL-001'];
  const d2 = delByCode['DEL-002'];
  const d3 = delByCode['DEL-003'];

  const p1Hours = ankara ? hours(ankara.totalDurationSec) || 42.5 : 42.5;
  const p1Rate = 28;
  const p1: BuyerPayment = emptyPayment({
    id: 'os09-pay-001',
    paymentId: 'PAY-001',
    packageId: ankara?.id || 'os07-pkg-003',
    packageCode: 'PKG-003',
    deliveryId: d1?.deliveryId || 'DEL-001',
    deliveryUuid: d1?.id || 'os08-del-001',
    taskId: ankara?.taskId || 'TB-003',
    taskName: ankara?.taskName || 'Ankara-50-Batch-01',
    buyerId: ankara?.buyerId || 'B-014',
    buyerCode: 'B-014',
    buyerCompany: ankara?.buyerCompany || 'Lagos Fashion Studio',
    licence: ankara?.licence || 'Exclusive',
    eligibleHours: p1Hours,
    ratePerHour: p1Rate,
    amountDue: round2(p1Hours * p1Rate),
    method: 'Stripe',
    status: 'Unpaid',
    videoCount: ankara?.videoCount || 50,
    dueDate: new Date(now + 13 * day).toISOString().slice(0, 10),
    confirmed: false,
    checksumVerified: false,
    contributors: (ankara?.videos || []).map((v) => ({ contributorCode: v.contributorCode, eligibleHours: hours(v.durationSec) })),
    createdAt: new Date(now - day).toISOString(),
    updatedAt: new Date(now - day).toISOString(),
  });

  const p2Hours = brake ? hours(brake.totalDurationSec) || 68 : 68;
  const p2Rate = 30;
  const paidAt2 = new Date(now - 4 * day).toISOString();
  const cool2 = new Date(now + 3 * day).toISOString();
  const p2: BuyerPayment = emptyPayment({
    id: 'os09-pay-002',
    paymentId: 'PAY-002',
    packageId: brake?.id || 'os07-pkg-002',
    packageCode: 'PKG-002',
    deliveryId: d2?.deliveryId || 'DEL-002',
    deliveryUuid: d2?.id || 'os08-del-002',
    taskId: brake?.taskId || 'TB-002',
    taskName: brake?.taskName || 'Brake-200-Batch-01',
    buyerId: brake?.buyerId || 'B-027',
    buyerCode: 'B-027',
    buyerCompany: brake?.buyerCompany || 'Mobility Safety Lab',
    licence: brake?.licence || 'Non-exclusive',
    eligibleHours: p2Hours,
    ratePerHour: p2Rate,
    amountDue: round2(p2Hours * p2Rate),
    method: 'BankTransfer',
    status: 'PaidHeld',
    paidAt: paidAt2,
    coolingEndsAt: cool2,
    videoCount: brake?.videoCount || 200,
    dueDate: new Date(now - day).toISOString().slice(0, 10),
    confirmed: true,
    checksumVerified: true,
    contributors: (brake?.videos || []).slice(0, 3).map((v) => ({ contributorCode: v.contributorCode, eligibleHours: hours(v.durationSec) })),
    createdAt: new Date(now - 5 * day).toISOString(),
    updatedAt: paidAt2,
  });

  const p3Hours = jollof ? hours(jollof.totalDurationSec) || 96 : 96;
  const p3Rate = 27.5;
  const paidAt3 = new Date(now - 14 * day).toISOString();
  const relAt = new Date(now - 2 * day).toISOString();
  const p3: BuyerPayment = emptyPayment({
    id: 'os09-pay-003',
    paymentId: 'PAY-003',
    packageId: jollof?.id || 'os07-pkg-001',
    packageCode: 'PKG-001',
    deliveryId: d3?.deliveryId || 'DEL-003',
    deliveryUuid: d3?.id || 'os08-del-003',
    taskId: jollof?.taskId || 'TB-001',
    taskName: jollof?.taskName || 'Jollof-100-Batch-01',
    buyerId: jollof?.buyerId || 'B-009',
    buyerCode: 'B-009',
    buyerCompany: jollof?.buyerCompany || 'Food Culture Archive',
    licence: jollof?.licence || 'Exclusive',
    eligibleHours: p3Hours,
    ratePerHour: p3Rate,
    amountDue: round2(p3Hours * p3Rate),
    method: 'Stripe',
    status: 'Released',
    paidAt: paidAt3,
    releasedAt: relAt,
    coolingEndsAt: new Date(now - 7 * day).toISOString(),
    videoCount: jollof?.videoCount || 100,
    dueDate: new Date(now - 10 * day).toISOString().slice(0, 10),
    confirmed: true,
    checksumVerified: true,
    contributors: (jollof?.videos || []).map((v) => ({ contributorCode: v.contributorCode, eligibleHours: hours(v.durationSec) })),
    createdAt: new Date(now - 16 * day).toISOString(),
    updatedAt: relAt,
  });

  const mkPo = (
    id: string,
    payoutId: string,
    payment: BuyerPayment,
    code: string,
    h: number,
    status: ContributorPayout['status'],
    releasedAt: string,
  ): ContributorPayout => {
    const gross = round2(h * payment.ratePerHour);
    const fee = round2(gross * PLATFORM_FEE);
    return emptyPayout({
      id,
      payoutId,
      paymentId: payment.id,
      packageId: payment.packageId,
      contributorCode: code,
      eligibleHours: h,
      grossEligible: gross,
      platformFee: fee,
      netEligible: round2(gross - fee),
      status,
      releasedAt,
      createdAt: payment.createdAt,
      updatedAt: payment.updatedAt,
    });
  };

  const brakeShares = p2.contributors.length
    ? p2.contributors.slice(0, 3)
    : [
        { contributorCode: 'MF-2104', eligibleHours: 19 },
        { contributorCode: 'MF-5531', eligibleHours: 24 },
        { contributorCode: 'MF-7758', eligibleHours: 12 },
      ];
  const payouts: ContributorPayout[] = [
    ...brakeShares.map((s, i) =>
      mkPo(`os09-po-00${i + 1}`, `PO-00${i + 1}`, p2, s.contributorCode, s.eligibleHours || 10, 'Eligible', ''),
    ),
    ...JOLLOF_CODES.map((code, i) => {
      const h = p3.contributors[i]?.eligibleHours || round2(p3Hours / 12);
      return mkPo(`os09-po-j${String(i + 1).padStart(2, '0')}`, `PO-1${String(i + 1).padStart(2, '0')}`, p3, code, h, 'Released', relAt);
    }),
  ];

  const audits: PaymentAudit[] = [
    emptyAudit({ id: 'os09-aud-001', paymentId: p3.id, actorCode: 'ADMIN-001', actorRole: 'Admin', action: 'InvoiceCreated', amount: 0, result: 'Success', reason: 'Seed', createdAt: p3.createdAt }),
    emptyAudit({ id: 'os09-aud-002', paymentId: p3.id, actorCode: 'B-009', actorRole: 'Buyer', action: 'Paid', amount: p3.amountDue, result: 'Success', reason: 'Held in escrow', createdAt: paidAt3 }),
    emptyAudit({ id: 'os09-aud-003', paymentId: p3.id, actorCode: 'SYSTEM', actorRole: 'System', action: 'Held', amount: 0, result: 'Success', reason: 'Escrow', createdAt: paidAt3 }),
    emptyAudit({ id: 'os09-aud-004', paymentId: p3.id, actorCode: 'ADMIN-001', actorRole: 'Admin', action: 'Released', amount: p3.amountDue, result: 'Success', reason: 'Eligible payouts released', createdAt: relAt }),
    emptyAudit({ id: 'os09-aud-005', paymentId: p2.id, actorCode: 'ADMIN-001', actorRole: 'Admin', action: 'InvoiceCreated', amount: 0, result: 'Success', reason: 'Seed', createdAt: p2.createdAt }),
    emptyAudit({ id: 'os09-aud-006', paymentId: p2.id, actorCode: 'B-027', actorRole: 'Buyer', action: 'Paid', amount: p2.amountDue, result: 'Success', reason: 'Held in escrow', createdAt: paidAt2 }),
    emptyAudit({ id: 'os09-aud-007', paymentId: p2.id, actorCode: 'SYSTEM', actorRole: 'System', action: 'Held', amount: 0, result: 'Success', reason: `Escrow — cooling until ${cool2}`, createdAt: paidAt2 }),
    emptyAudit({ id: 'os09-aud-008', paymentId: p1.id, actorCode: 'ADMIN-001', actorRole: 'Admin', action: 'InvoiceCreated', amount: 0, result: 'Success', reason: 'Seed', createdAt: p1.createdAt }),
  ];

  return { payments: [p1, p2, p3], payouts, audits };
}
