/** OS 10 seed — 3 package chains + 1 tampered example. Seed only if empty. */

import { hashProof, sha256Hex } from './proof';
import { emptyCertificate, emptyProof, GENESIS, type LegalCertificate, type LegalProof } from './schema';

export type SeedPkg = {
  id: string;
  packageId: string;
  packageName?: string;
  taskName: string;
  buyerId: string;
  buyerCompany: string;
  licence: 'Exclusive' | 'Non-exclusive';
  videoCount: number;
  totalDurationSec: number;
  videos: { contributorCode: string; checksum: string }[];
};

export type SeedDel = { id: string; deliveryId: string; packageId: string; packageCode: string };
export type SeedPay = { id: string; paymentId: string; packageId: string; packageCode: string };

function checksum(pkg: SeedPkg) {
  const sums = (pkg.videos || []).map((v) => v.checksum).filter(Boolean);
  return sha256Hex(sums.join('|') || pkg.packageId);
}

function hours(sec: number) {
  return Math.round((sec / 3600) * 100) / 100;
}

function codesOf(pkg: SeedPkg) {
  return [...new Set((pkg.videos || []).map((v) => v.contributorCode).filter(Boolean))].sort().join(',') || 'MF-0001';
}

function pushProof(
  out: LegalProof[],
  opts: {
    id: string;
    proofId: string;
    pkg: SeedPkg;
    proofType: LegalProof['proofType'];
    linkedType: LegalProof['linkedType'];
    linkedId: string;
    createdAt: string;
    ownerRole: 'Contributor' | 'Buyer';
    ownerCode: string;
    label: string;
    tamper?: boolean;
  },
) {
  const chain = out.filter((p) => p.packageId === opts.pkg.id);
  const previousHash = chain.length ? chain[chain.length - 1].hash : GENESIS;
  const manifestChecksum = checksum(opts.pkg);
  const codes = codesOf(opts.pkg);
  let hash = hashProof(previousHash, opts.linkedId, opts.proofType, manifestChecksum, opts.createdAt, codes);
  if (opts.tamper) hash = hash.slice(0, -1) + (hash.endsWith('a') ? 'b' : 'a');
  out.push(
    emptyProof({
      id: opts.id,
      proofId: opts.proofId,
      linkedType: opts.linkedType,
      linkedId: opts.linkedId,
      packageId: opts.pkg.id,
      packageCode: opts.pkg.packageId,
      proofType: opts.proofType,
      hash,
      previousHash,
      manifestChecksum,
      codes,
      status: opts.tamper ? 'Tampered' : 'Verified',
      createdAt: opts.createdAt,
      updatedAt: opts.createdAt,
      dataset: opts.pkg.packageId,
      datasetLabel: opts.label,
      ownerRole: opts.ownerRole,
      ownerCode: opts.ownerCode,
      buyerId: opts.pkg.buyerId,
      buyerCompany: opts.pkg.buyerCompany,
      licence: opts.pkg.licence,
      videoCount: opts.pkg.videoCount,
      totalDurationHours: hours(opts.pkg.totalDurationSec),
      tamperReason: opts.tamper ? 'Hash mismatch — stored hash does not recompute.' : '',
    }),
  );
}

function dummyPkg(code: string, name: string, fallback: SeedPkg | undefined): SeedPkg {
  return (
    fallback || {
      id: `os10-pkg-${code.toLowerCase()}`,
      packageId: code,
      packageName: name,
      taskName: name,
      buyerId: 'B-014',
      buyerCompany: 'Seed Buyer',
      licence: 'Exclusive',
      videoCount: 12,
      totalDurationSec: 3600,
      videos: [{ contributorCode: 'MF-0001', checksum: 'sha256:seed' }],
    }
  );
}

export function buildSeedProofs(
  packages: SeedPkg[],
  deliveries: SeedDel[],
  payments: SeedPay[],
): { proofs: LegalProof[]; certificates: LegalCertificate[] } {
  const byCode = Object.fromEntries(packages.map((p) => [p.packageId, p]));
  const delByPkg = Object.fromEntries(deliveries.map((d) => [d.packageCode, d]));
  const payByPkg = Object.fromEntries(payments.map((p) => [p.packageCode, p]));
  const ankara = dummyPkg('PKG-003', 'Ankara-50', byCode['PKG-003']);
  const brake = dummyPkg('PKG-002', 'Brake-200', byCode['PKG-002']);
  const jollof = dummyPkg('PKG-001', 'Jollof-100', byCode['PKG-001']);
  const tamper: SeedPkg = {
    id: 'os10-pkg-tamper',
    packageId: 'PKG-TAMPER',
    packageName: 'Jollof-Tamper',
    taskName: 'Jollof-Tamper',
    buyerId: jollof.buyerId,
    buyerCompany: jollof.buyerCompany,
    licence: 'Exclusive',
    videoCount: 12,
    totalDurationSec: 580,
    videos: [{ contributorCode: 'MF-0001', checksum: 'sha256:tamper' }],
  };
  if (byCode['PKG-003']) Object.assign(ankara, byCode['PKG-003']);
  if (byCode['PKG-002']) Object.assign(brake, byCode['PKG-002']);
  if (byCode['PKG-001']) Object.assign(jollof, byCode['PKG-001']);

  const dBrake = delByPkg['PKG-002'] || { id: 'os08-del-002', deliveryId: 'DEL-002', packageId: brake.id, packageCode: 'PKG-002' };
  const dJollof = delByPkg['PKG-001'] || { id: 'os08-del-003', deliveryId: 'DEL-003', packageId: jollof.id, packageCode: 'PKG-001' };
  const pBrake = payByPkg['PKG-002'] || { id: 'os09-pay-002', paymentId: 'PAY-002', packageId: brake.id, packageCode: 'PKG-002' };
  const pJollof = payByPkg['PKG-001'] || { id: 'os09-pay-003', paymentId: 'PAY-003', packageId: jollof.id, packageCode: 'PKG-001' };

  const proofs: LegalProof[] = [];
  const ankaraCode = codesOf(ankara).split(',')[0] || 'MF-1042';
  const brakeCode = codesOf(brake).split(',')[0] || 'MF-2091';
  const jollofCode = codesOf(jollof).split(',')[0] || 'MF-3304';

  const a = (n: string, t: LegalProof['proofType'], at: string) =>
    pushProof(proofs, {
      id: `os10-prf-${n}`,
      proofId: `PRF-${n}`,
      pkg: ankara,
      proofType: t,
      linkedType: 'Package',
      linkedId: ankara.packageId,
      createdAt: at,
      ownerRole: 'Contributor',
      ownerCode: ankaraCode,
      label: 'Ankara-50',
    });
  a('001', 'Consent', '2026-02-01T09:12:00Z');
  a('002', 'Capture', '2026-02-01T11:40:00Z');
  a('003', 'QA', '2026-02-02T08:05:00Z');
  a('004', 'Package', '2026-02-02T10:22:00Z');

  const b = (n: string, t: LegalProof['proofType'], linkedType: LegalProof['linkedType'], linkedId: string, at: string, role: 'Contributor' | 'Buyer') =>
    pushProof(proofs, {
      id: `os10-prf-${n}`,
      proofId: `PRF-${n}`,
      pkg: brake,
      proofType: t,
      linkedType,
      linkedId,
      createdAt: at,
      ownerRole: role,
      ownerCode: brakeCode,
      label: 'Brake-200',
    });
  b('005', 'Consent', 'Package', brake.packageId, '2026-02-03T07:00:00Z', 'Contributor');
  b('006', 'Capture', 'Package', brake.packageId, '2026-02-03T08:00:00Z', 'Contributor');
  b('007', 'QA', 'Package', brake.packageId, '2026-02-03T08:30:00Z', 'Contributor');
  b('008', 'Package', 'Package', brake.packageId, '2026-02-03T09:00:00Z', 'Buyer');
  b('009', 'Delivery', 'Delivery', dBrake.deliveryId, '2026-02-04T14:18:00Z', 'Buyer');
  b('010', 'Payment', 'Payment', pBrake.paymentId, '2026-02-11T09:30:00Z', 'Buyer');

  const j = (n: string, t: LegalProof['proofType'], linkedType: LegalProof['linkedType'], linkedId: string, at: string, role: 'Contributor' | 'Buyer') =>
    pushProof(proofs, {
      id: `os10-prf-${n}`,
      proofId: `PRF-${n}`,
      pkg: jollof,
      proofType: t,
      linkedType,
      linkedId,
      createdAt: at,
      ownerRole: role,
      ownerCode: jollofCode,
      label: 'Jollof-100',
    });
  j('011', 'Consent', 'Package', jollof.packageId, '2026-02-05T08:10:00Z', 'Contributor');
  j('012', 'Capture', 'Package', jollof.packageId, '2026-02-05T12:55:00Z', 'Contributor');
  j('013', 'QA', 'Package', jollof.packageId, '2026-02-06T09:20:00Z', 'Contributor');
  j('014', 'Package', 'Package', jollof.packageId, '2026-02-06T11:45:00Z', 'Contributor');
  j('015', 'Delivery', 'Delivery', dJollof.deliveryId, '2026-02-07T16:02:00Z', 'Contributor');
  j('016', 'Payment', 'Payment', pJollof.paymentId, '2026-02-14T10:12:00Z', 'Contributor');

  pushProof(proofs, {
    id: 'os10-prf-017',
    proofId: 'PRF-017',
    pkg: tamper,
    proofType: 'Consent',
    linkedType: 'Package',
    linkedId: tamper.packageId,
    createdAt: '2026-02-08T09:00:00Z',
    ownerRole: 'Contributor',
    ownerCode: 'MF-0001',
    label: 'Jollof-Tamper',
    tamper: true,
  });

  const jollofChain = proofs.filter((p) => p.packageId === jollof.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const certificates: LegalCertificate[] = [
    emptyCertificate({
      id: 'os10-cert-001',
      certificateId: 'CERT-001',
      packageId: jollof.id,
      packageCode: jollof.packageId,
      taskName: 'Jollof-100',
      licence: jollof.licence,
      videoCount: jollof.videoCount,
      totalDurationHours: hours(jollof.totalDurationSec),
      checksumsVerified: true,
      consentVerified: true,
      qaPassed: true,
      deliveryConfirmed: true,
      paymentReleased: true,
      proofHashes: jollofChain.map((p) => p.hash),
      status: 'Issued',
      issuedAt: '2026-02-14T10:20:00Z',
      createdAt: '2026-02-14T10:20:00Z',
    }),
  ];

  return { proofs, certificates };
}
