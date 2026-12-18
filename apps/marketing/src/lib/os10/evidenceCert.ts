/** Contributor evidence certificate — hashes + codes + timestamps. Not a court guarantee. */

import type { LegalHandoff } from './legalHandoff';
import { GENESIS, emptyProof, type LegalProof, type Os10ProofType } from './schema';
import { hashProof, sha256Hex, verifyChain } from './proof';

export const EVIDENCE_KEY = 'mf-evidence-latest';
export const EVIDENCE_PREFIX = 'mf-evidence:';

export type EvidenceProof = {
  type: Os10ProofType;
  proofId: string;
  hash: string;
  previousHash: string;
  status: string;
  createdAt: string;
};

export type EvidenceProcess = { step: string; os: string; status: string; detail: string };

export type EvidenceCert = {
  certificateId: string;
  contributorCode: string;
  videoId: string;
  taskId: string;
  taskName: string;
  packageId: string;
  packageName: string;
  deliveryId: string;
  invoiceId: string;
  licence: string;
  licenceScope: string;
  checksum: string;
  eligibleHours: number;
  durationSec: number;
  verified: boolean;
  adminStatus: 'queued' | 'approved' | 'held';
  proofs: EvidenceProof[];
  process: EvidenceProcess[];
  legal: { title: string; body: string }[];
  issuedAt: string;
  verifyPath: string;
  notice: string;
};

export function evidenceHref(cert: Pick<EvidenceCert, 'certificateId' | 'contributorCode'>): string {
  const q = new URLSearchParams({
    id: cert.certificateId,
    role: 'contributor',
    user: cert.contributorCode || '',
  });
  return `/dataset-store/os10/evidence?${q.toString()}`;
}

function asciiSafe(s: string) {
  return s.replace(/[^\x20-\x7E]/g, '?');
}

const TYPES: Os10ProofType[] = ['Consent', 'Capture', 'QA', 'Package', 'Delivery', 'Payment'];

export function chainFromHandoff(h: LegalHandoff): LegalProof[] {
  const now = new Date(h.receivedAt || Date.now());
  const checksum = h.checksum.startsWith('sha256:') ? asciiSafe(h.checksum) : `sha256:${sha256Hex(asciiSafe(h.checksum || h.videoId))}`;
  const codes = asciiSafe(h.contributorCode);
  const chain: LegalProof[] = [];
  TYPES.forEach((proofType, i) => {
    const createdAt = new Date(now.getTime() + i * 1000).toISOString();
    const previousHash = chain.length ? chain[chain.length - 1].hash : GENESIS;
    const linkedId = proofType === 'Payment' ? h.invoiceId || h.packageId : proofType === 'Delivery' ? h.deliveryId || h.packageId : h.packageId;
    const hash = hashProof(previousHash, asciiSafe(linkedId), proofType, checksum, createdAt, codes);
    chain.push(
      emptyProof({
        id: `ev-${proofType.toLowerCase()}`,
        proofId: `PRF-${proofType.slice(0, 3).toUpperCase()}${i + 1}`,
        linkedType: proofType === 'Payment' ? 'Payment' : proofType === 'Delivery' ? 'Delivery' : 'Package',
        linkedId,
        packageId: h.packageUuid || h.packageId,
        packageCode: h.packageId,
        proofType,
        hash,
        previousHash,
        manifestChecksum: checksum,
        codes,
        createdAt,
        updatedAt: createdAt,
        dataset: h.packageId,
        datasetLabel: h.taskName,
        ownerRole: 'Contributor',
        ownerCode: h.contributorCode,
        buyerCompany: '[Buyer]',
        licence: h.licence,
        videoCount: 1,
        totalDurationHours: h.eligibleHours,
      }),
    );
  });
  return chain;
}

export function toEvidenceProofs(chain: LegalProof[]): EvidenceProof[] {
  return chain.map((p) => ({
    type: p.proofType,
    proofId: p.proofId,
    hash: p.hash,
    previousHash: p.previousHash,
    status: p.status,
    createdAt: p.createdAt,
  }));
}

export function buildEvidence(h: LegalHandoff, chain: LegalProof[]): EvidenceCert {
  const { verified } = verifyChain(chain);
  const issuedAt = new Date().toISOString();
  const certificateId = `EVD-${Date.now().toString(36).toUpperCase().slice(-6)}`;
  const draft: EvidenceCert = {
    certificateId,
    contributorCode: h.contributorCode,
    videoId: h.videoId,
    taskId: h.taskId,
    taskName: h.taskName,
    packageId: h.packageId,
    packageName: h.packageName,
    deliveryId: h.deliveryId,
    invoiceId: h.invoiceId,
    licence: h.licence,
    licenceScope: h.licenceScope,
    checksum: h.checksum,
    eligibleHours: h.eligibleHours,
    durationSec: h.durationSec,
    verified,
    adminStatus: 'queued',
    proofs: toEvidenceProofs(chain),
    process: [
      { step: 'Capture', os: 'OS 05', status: 'Complete', detail: `${h.videoId} filmed · original kept` },
      { step: 'QA', os: 'OS 06', status: 'Accepted', detail: 'AutoQA + HumanQA · gates Pass' },
      { step: 'Packaging', os: 'OS 07', status: 'Packed', detail: `${h.packageId} · ${h.packageName || h.taskName}` },
      { step: 'Delivery', os: 'OS 08', status: 'Confirmed', detail: `${h.deliveryId || 'DEL'} · checksum checked` },
      { step: 'Payment', os: 'OS 09', status: 'Eligible only', detail: `${h.eligibleHours} hours · spend-only · never owed` },
      { step: 'Legal proof', os: 'OS 10', status: 'Issued', detail: `${certificateId} · evidence record` },
      { step: 'Admin review', os: 'Admin', status: 'Queued', detail: 'Main system admin — final review + eligible-hours allocation' },
    ],
    legal: [
      {
        title: 'What this records',
        body: 'Hashes, MF-XXXX codes, timestamps and checksums for Consent → Capture → QA → Package → Delivery → Payment. No legal name, phone, email, address or face.',
      },
      {
        title: 'Licence',
        body: `${h.licence} · ${h.licenceScope || 'AI training'}. Original capture file is never overwritten.`,
      },
      {
        title: 'Payment',
        body: 'Eligible licensed hours only. Spend-only MFC if a buyer later settles. Never guaranteed, never owed, no cash-out. This certificate does not claim payment. Admin allocates eligible hours after review.',
      },
      {
        title: 'Evidence, not a court guarantee',
        body: 'This is an evidence record of the production chain. It is not a court judgement, not a visa, and not a cash-out instrument. Buyer company is hidden.',
      },
    ],
    issuedAt,
    verifyPath: '',
    notice: 'Evidence record only. Not a court guarantee. Eligible hours only — spend-only, never owed. Queued for main system admin.',
  };
  draft.verifyPath = evidenceHref(draft);
  return draft;
}

export function saveEvidence(cert: EvidenceCert) {
  try {
    const raw = JSON.stringify(cert);
    sessionStorage.setItem(EVIDENCE_KEY, raw);
    localStorage.setItem(EVIDENCE_KEY, raw);
    localStorage.setItem(EVIDENCE_PREFIX + cert.certificateId, raw);
  } catch {
    /* private mode */
  }
}

export function listEvidence(contributorCode?: string): EvidenceCert[] {
  const out: EvidenceCert[] = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (!k?.startsWith(EVIDENCE_PREFIX)) continue;
      const parsed = JSON.parse(localStorage.getItem(k) || '') as EvidenceCert;
      if (!parsed?.certificateId) continue;
      if (contributorCode && parsed.contributorCode && parsed.contributorCode !== contributorCode) continue;
      out.push(parsed);
    }
  } catch {
    /* private mode */
  }
  const latest = loadEvidence();
  if (latest && !out.some((c) => c.certificateId === latest.certificateId)) {
    if (!contributorCode || latest.contributorCode === contributorCode) out.push(latest);
  }
  return out.sort((a, b) => (b.issuedAt || '').localeCompare(a.issuedAt || ''));
}

export function loadEvidence(id?: string | null): EvidenceCert | null {
  try {
    if (id) {
      const exact = localStorage.getItem(EVIDENCE_PREFIX + id);
      if (exact) return JSON.parse(exact) as EvidenceCert;
    }
    const raw = sessionStorage.getItem(EVIDENCE_KEY) || localStorage.getItem(EVIDENCE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EvidenceCert;
    if (!parsed?.certificateId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function evidenceJson(cert: EvidenceCert) {
  return JSON.stringify(
    {
      certificateId: cert.certificateId,
      contributorCode: cert.contributorCode,
      videoId: cert.videoId,
      packageId: cert.packageId,
      deliveryId: cert.deliveryId,
      invoiceId: cert.invoiceId,
      licence: cert.licence,
      verified: cert.verified,
      proofs: cert.proofs,
      process: cert.process,
      adminStatus: cert.adminStatus,
      issuedAt: cert.issuedAt,
      verifyPath: cert.verifyPath,
      notice: cert.notice,
    },
    null,
    2,
  );
}

export function qrSrc(data: string) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=220x220&ecc=M&margin=8&bgcolor=0b0b1e&color=8fff4a&data=${encodeURIComponent(data)}`;
}
