/** OS 10 proof — pure functions. No UI, no DB. Evidence record only. */

import type { DatasetPackage, PackageVideo } from '../os07/schema';
import type { BuyerDelivery } from '../os08/schema';
import type { BuyerPayment } from '../os09/schema';
import {
  emptyCertificate,
  emptyProof,
  GENESIS,
  OS10_PROOF_TYPES,
  type LegalCertificate,
  type LegalProof,
  type Os10LinkedType,
  type Os10ProofType,
} from './schema';

export type PackageLike = Pick<
  DatasetPackage,
  'id' | 'packageId' | 'packageName' | 'status' | 'taskName' | 'buyerId' | 'buyerCompany' | 'licence' | 'videoCount' | 'totalDurationSec' | 'videos' | 'manifestJson'
>;

export type ContributorConsent = {
  contributorCode: string;
  consentVersions?: string[];
  consentProof?: string;
};

export type SessionLike = {
  pipelineVideoId: string;
  contributorCode: string;
  status: string;
  uploadStatus?: string;
};

export type ReviewLike = {
  pipelineVideoId: string;
  videoId?: string;
  status: string;
};

export type LinkedObject = {
  linkedType: Os10LinkedType;
  linkedId: string;
  contributors?: ContributorConsent[];
  sessions?: SessionLike[];
  reviews?: ReviewLike[];
  pipeline?: { contributorCode: string; consentProof?: string }[];
  delivery?: Pick<BuyerDelivery, 'id' | 'deliveryId' | 'status' | 'checksumVerified' | 'packageId'>;
  payment?: Pick<BuyerPayment, 'id' | 'paymentId' | 'status' | 'packageId'>;
};

/** Compact SHA-256 (ASCII). Same digest as Node crypto.createHash('sha256'). */
export function sha256Hex(ascii: string): string {
  function rightRotate(value: number, amount: number) {
    return (value >>> amount) | (value << (32 - amount));
  }
  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let result = '';
  const words: number[] = [];
  const asciiBitLength = ascii.length * 8;
  let hash: number[] = [];
  const k: number[] = [];
  let primeCounter = 0;
  const isComposite: Record<number, number> = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }
  ascii += '\x80';
  while ((ascii.length % 64) - 56) ascii += '\x00';
  for (let i = 0; i < ascii.length; i++) {
    const j = ascii.charCodeAt(i);
    if (j >> 8) throw new Error('hashProof payload must be ASCII');
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;
  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash;
    hash = hash.slice(0, 8);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash = [(temp1 + temp2) | 0].concat(hash);
      hash[4] = (hash[4] + temp1) | 0;
      hash.pop();
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }
  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

export function hashProof(
  previousHash: string,
  linkedId: string,
  proofType: Os10ProofType,
  manifestChecksum: string,
  createdAt: string,
  codes: string,
): string {
  return sha256Hex(`${previousHash}|${linkedId}|${proofType}|${manifestChecksum}|${createdAt}|${codes}`);
}

export function videosOf(pkg: PackageLike): PackageVideo[] {
  if (pkg.videos?.length) return pkg.videos;
  const manifest = pkg.manifestJson?.videos || [];
  return manifest.map((v) => ({
    id: '',
    packageId: pkg.id,
    pipelineVideoId: '',
    videoId: v.videoId,
    contributorCode: v.contributorCode,
    qaScore: v.qaScore,
    checksum: v.checksum,
    durationSec: v.durationSec,
    fileSizeBytes: v.metadata?.fileSizeBytes || 0,
    version: v.metadata?.version || 'v1',
    taskId: pkg.manifestJson?.taskId || '',
    taskName: pkg.taskName,
    addedAt: '',
  }));
}

export function codesOf(pkg: PackageLike): string {
  const set = new Set(videosOf(pkg).map((v) => v.contributorCode).filter(Boolean));
  return [...set].sort().join(',');
}

export function manifestChecksumOf(pkg: PackageLike): string {
  const sums = videosOf(pkg)
    .map((v) => v.checksum)
    .filter(Boolean);
  return sha256Hex(sums.join('|') || pkg.packageId || pkg.id);
}

export function nextProofType(chain: LegalProof[]): Os10ProofType | null {
  return OS10_PROOF_TYPES[chain.length] || null;
}

function hoursOf(pkg: PackageLike): number {
  const sec = pkg.totalDurationSec || videosOf(pkg).reduce((s, v) => s + (v.durationSec || 0), 0);
  return Math.round((sec / 3600) * 100) / 100;
}

function hasConsent(code: string, linked: LinkedObject): boolean {
  const row = (linked.contributors || []).find((c) => c.contributorCode === code);
  if (row && (row.consentVersions?.length || row.consentProof)) return true;
  if ((linked.pipeline || []).some((p) => p.contributorCode === code && p.consentProof)) return true;
  return false;
}

function captureOk(video: PackageVideo, linked: LinkedObject): boolean {
  return (linked.sessions || []).some((s) => {
    const match = (video.pipelineVideoId && s.pipelineVideoId === video.pipelineVideoId) || s.contributorCode === video.contributorCode;
    if (!match) return false;
    return s.status === 'Uploaded' || s.status === 'Completed' || s.uploadStatus === 'Complete';
  });
}

function qaOk(video: PackageVideo, linked: LinkedObject): boolean {
  return (linked.reviews || []).some((r) => {
    const match =
      (video.pipelineVideoId && r.pipelineVideoId === video.pipelineVideoId) ||
      (video.videoId && r.videoId === video.videoId);
    return match && r.status === 'Packaged';
  });
}

function assertGate(pkg: PackageLike, linked: LinkedObject, proofType: Os10ProofType) {
  const videos = videosOf(pkg);
  if (proofType === 'Consent') {
    const codes = [...new Set(videos.map((v) => v.contributorCode).filter(Boolean))];
    const missing = codes.find((c) => !hasConsent(c, linked));
    if (missing) throw new Error(`No consent record for ${missing}`);
  }
  if (proofType === 'Capture') {
    if (!videos.length || videos.some((v) => !captureOk(v, linked))) throw new Error('No capture record');
  }
  if (proofType === 'QA') {
    if (!videos.length || videos.some((v) => !qaOk(v, linked))) throw new Error('No QA record');
  }
  if (proofType === 'Package') {
    if (pkg.status === 'Draft' || pkg.status === 'Validating' || !['Sealed', 'ReadyForDelivery', 'Delivered'].includes(pkg.status)) {
      throw new Error('Package not sealed');
    }
  }
  if (proofType === 'Delivery') {
    const d = linked.delivery;
    if (!d || d.status !== 'Confirmed' || d.checksumVerified !== true) {
      throw new Error('Delivery not confirmed + checksum verified');
    }
  }
  if (proofType === 'Payment') {
    if (!linked.payment || linked.payment.status !== 'Released') throw new Error('Payment not released');
  }
}

export function createProof(
  pkg: PackageLike,
  linked: LinkedObject,
  proofType: Os10ProofType,
  chain: LegalProof[],
  now = new Date(),
): { proof: LegalProof } {
  assertGate(pkg, linked, proofType);
  const next = nextProofType(chain);
  if (!next || proofType !== next) {
    throw new Error(`Proof out of order — expected ${next || 'Payment'}`);
  }
  const createdAt = now.toISOString();
  const previousHash = chain.length ? chain[chain.length - 1].hash : GENESIS;
  const manifestChecksum = manifestChecksumOf(pkg);
  const codes = codesOf(pkg);
  const linkedId =
    proofType === 'Delivery'
      ? linked.delivery?.deliveryId || linked.linkedId
      : proofType === 'Payment'
        ? linked.payment?.paymentId || linked.linkedId
        : pkg.packageId;
  const linkedType: Os10LinkedType = proofType === 'Delivery' || proofType === 'Payment' ? proofType : 'Package';
  const hash = hashProof(previousHash, linkedId, proofType, manifestChecksum, createdAt, codes);
  const ownerCode = codes.split(',')[0] || '';
  const proof = emptyProof({
    id: crypto.randomUUID(),
    proofId: `PRF-${now.getTime().toString(36).toUpperCase().slice(-6)}`,
    linkedType,
    linkedId,
    packageId: pkg.id,
    packageCode: pkg.packageId,
    proofType,
    hash,
    previousHash,
    manifestChecksum,
    codes,
    status: 'Verified',
    createdAt,
    updatedAt: createdAt,
    dataset: pkg.packageId,
    datasetLabel: pkg.packageName || pkg.taskName,
    ownerRole: proofType === 'Delivery' || proofType === 'Payment' ? 'Buyer' : 'Contributor',
    ownerCode,
    buyerId: pkg.buyerId || '',
    buyerCompany: pkg.buyerCompany || '',
    licence: pkg.licence,
    videoCount: pkg.videoCount || videosOf(pkg).length,
    totalDurationHours: hoursOf(pkg),
  });
  return { proof };
}

export function verifyChain(chain: LegalProof[]): { verified: boolean; failures: string[] } {
  const failures: string[] = [];
  const ordered = [...chain].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.proofId.localeCompare(b.proofId));
  for (let i = 0; i < ordered.length; i++) {
    const p = ordered[i];
    const expectedPrev = i === 0 ? GENESIS : ordered[i - 1].hash;
    if (p.previousHash !== expectedPrev) failures.push(`Chain break ${p.proofId}`);
    const recomputed = hashProof(p.previousHash, p.linkedId, p.proofType, p.manifestChecksum, p.createdAt, p.codes);
    if (recomputed !== p.hash) failures.push(`Hash mismatch ${p.proofId}`);
    if (i > 0 && p.createdAt < ordered[i - 1].createdAt) failures.push(`Timestamp out of order ${p.proofId}`);
  }
  return { verified: failures.length === 0, failures };
}

export function issueCertificate(pkg: PackageLike, chain: LegalProof[], now = new Date()): { certificate: LegalCertificate } {
  const { verified, failures } = verifyChain(chain);
  if (!verified) {
    void failures;
    throw new Error('Chain tampered — certificate blocked');
  }
  const has = (t: Os10ProofType) => chain.some((p) => p.proofType === t && p.status === 'Verified');
  const issuedAt = now.toISOString();
  const certificate = emptyCertificate({
    id: crypto.randomUUID(),
    certificateId: `CERT-${now.getTime().toString(36).toUpperCase().slice(-6)}`,
    packageId: pkg.id,
    packageCode: pkg.packageId,
    taskName: pkg.packageName || pkg.taskName,
    licence: pkg.licence,
    videoCount: pkg.videoCount || videosOf(pkg).length,
    totalDurationHours: hoursOf(pkg),
    checksumsVerified: chain.length > 0 && chain.every((p) => p.status === 'Verified'),
    consentVerified: has('Consent'),
    qaPassed: has('QA'),
    deliveryConfirmed: has('Delivery'),
    paymentReleased: has('Payment'),
    proofHashes: [...chain].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((p) => p.hash),
    status: 'Issued',
    issuedAt,
    createdAt: issuedAt,
  });
  return { certificate };
}

export function revokeCertificate(
  certificate: LegalCertificate,
  _admin: { code: string },
  reason: string,
  now = new Date(),
): { certificatePatch: LegalCertificate } {
  void _admin;
  return {
    certificatePatch: {
      ...certificate,
      status: 'Revoked',
      revokedAt: now.toISOString(),
      revokedReason: reason || 'Revoked by Admin',
    },
  };
}

export function revokeProof(
  proof: LegalProof,
  _admin: { code: string },
  reason: string,
  now = new Date(),
): { proofPatch: LegalProof } {
  void _admin;
  if (proof.status !== 'Verified') throw new Error('Only Verified proofs can be revoked');
  return {
    proofPatch: {
      ...proof,
      status: 'Revoked',
      revokedReason: reason || 'Revoked by Admin',
      updatedAt: now.toISOString(),
    },
  };
}

export function getProofForBuyer(proof: LegalProof, chain: LegalProof[]) {
  return {
    id: proof.id,
    proofId: proof.proofId,
    linkedType: proof.linkedType,
    linkedId: proof.linkedId,
    packageCode: proof.packageCode,
    proofType: proof.proofType,
    hash: proof.hash,
    previousHash: proof.previousHash,
    manifestChecksum: proof.manifestChecksum,
    status: proof.status,
    createdAt: proof.createdAt,
    chain: chain.map((p) => ({ proofId: p.proofId, hash: p.hash, proofType: p.proofType })),
  };
}

export function getProofForContributor(proof: LegalProof, chain: LegalProof[], contributorCode: string) {
  const own = chain.filter((p) => p.ownerCode === contributorCode || p.codes.split(',').includes(contributorCode));
  return {
    ...proof,
    buyerCompany: '[Buyer]',
    buyerId: '',
    chain: own,
  };
}

export function getProofForAdmin(proof: LegalProof, chain: LegalProof[]) {
  return { ...proof, chain };
}

export function linkedTypeFor(proofType: Os10ProofType): Os10LinkedType {
  if (proofType === 'Delivery' || proofType === 'Payment') return proofType;
  return 'Package';
}
