/** Digital blueprint certificate — process data + licence + proof hashes. Evidence record, not a court guarantee. */

import { GENESIS, emptyCertificate, emptyProof, type LegalCertificate, type LegalProof, type Os10ProofType } from '../os10/schema';
import { hashProof, issueCertificate, sha256Hex } from '../os10/proof';
import type { DeliveryHandoff } from './deliveryHandoff';
import type { BuyerDelivery } from './schema';

export const BLUEPRINT_KEY = 'mf-blueprint-latest';
export const BLUEPRINT_PREFIX = 'mf-blueprint:';

export type BlueprintProcess = { step: string; os: string; status: string; detail: string };

export type BlueprintLegal = { title: string; body: string };

export type DigitalBlueprint = {
  certificateId: string;
  contributorCode: string;
  videoId: string;
  taskId: string;
  taskName: string;
  packageId: string;
  packageName: string;
  deliveryId: string;
  licence: string;
  licenceScope: string;
  qaScore: number;
  durationSec: number;
  checksum: string;
  videoCount: number;
  playlist: string[];
  process: BlueprintProcess[];
  proofs: { type: Os10ProofType; proofId: string; hash: string; previousHash: string; createdAt: string }[];
  certificate: LegalCertificate;
  legal: BlueprintLegal[];
  issuedAt: string;
  verifyPath: string;
};

function asciiSafe(s: string) {
  return s.replace(/[^\x20-\x7E]/g, '?');
}

function chainFor(pkgId: string, packageCode: string, deliveryId: string, codes: string, checksum: string, now: Date): LegalProof[] {
  const types: Os10ProofType[] = ['Consent', 'Capture', 'QA', 'Package', 'Delivery'];
  const chain: LegalProof[] = [];
  types.forEach((proofType, i) => {
    const createdAt = new Date(now.getTime() + i * 1000).toISOString();
    const previousHash = chain.length ? chain[chain.length - 1].hash : GENESIS;
    const linkedId = proofType === 'Delivery' ? deliveryId : packageCode;
    const hash = hashProof(previousHash, asciiSafe(linkedId), proofType, asciiSafe(checksum), createdAt, asciiSafe(codes));
    chain.push(
      emptyProof({
        id: `bp-${proofType.toLowerCase()}`,
        proofId: `PRF-${proofType.slice(0, 3).toUpperCase()}${String(i + 1)}`,
        linkedType: proofType === 'Delivery' ? 'Delivery' : 'Package',
        linkedId,
        packageId: pkgId,
        packageCode,
        proofType,
        hash,
        previousHash,
        manifestChecksum: asciiSafe(checksum),
        codes: asciiSafe(codes),
        createdAt,
        updatedAt: createdAt,
        ownerRole: proofType === 'Delivery' ? 'Buyer' : 'Contributor',
        ownerCode: codes.split(',')[0] || '',
      }),
    );
  });
  return chain;
}

export function legalBlocks(h: DeliveryHandoff): BlueprintLegal[] {
  return [
    {
      title: 'Licence',
      body: `${h.licence} licence for AI model training. ${h.licenceScope || 'Worldwide, no redistribution unless separately licensed.'} Original capture file is never overwritten.`,
    },
    {
      title: 'Privacy',
      body: 'This certificate stores MF-XXXX codes, hashes, timestamps and checksums only. No legal name, phone, email, address or face identifier.',
    },
    {
      title: 'Eligible credits',
      body: 'Credits that may follow delivery are eligible only — spend-only inside MyFace, never guaranteed, never owed, no cash-out.',
    },
    {
      title: 'Digital proof of production',
      body: 'Hash chain covers Consent → Capture → QA → Package → Delivery. Evidence record only. Not a court guarantee. Payment (OS 09) is not claimed on this certificate.',
    },
  ];
}

export function buildBlueprint(h: DeliveryHandoff, delivery?: Pick<BuyerDelivery, 'deliveryId' | 'status' | 'checksumVerified' | 'totalFiles'> | null): DigitalBlueprint {
  const now = new Date();
  const deliveryId = delivery?.deliveryId || `DEL-${now.getTime().toString(36).toUpperCase().slice(-6)}`;
  const checksum = h.checksum.startsWith('sha256:') ? h.checksum : `sha256:${sha256Hex(asciiSafe(h.checksum || h.videoId))}`;
  const chain = chainFor(h.packageUuid || h.packageId, h.packageId, deliveryId, h.contributorCode, checksum, now);
  const { certificate } = issueCertificate(
    {
      id: h.packageUuid || h.packageId,
      packageId: h.packageId,
      packageName: h.packageName,
      status: 'ReadyForDelivery',
      taskName: h.taskName,
      buyerId: '',
      buyerCompany: '[Buyer]',
      licence: h.licence,
      videoCount: h.videoCount || 1,
      totalDurationSec: h.durationSec,
      videos: [
        {
          id: `join-${h.videoId}`,
          packageId: h.packageUuid || h.packageId,
          pipelineVideoId: '',
          videoId: h.videoId,
          contributorCode: h.contributorCode,
          qaScore: h.qaScore,
          checksum,
          durationSec: h.durationSec,
          fileSizeBytes: 0,
          version: 'v1',
          taskId: h.taskId,
          taskName: h.taskName,
          addedAt: h.packedAt,
        },
      ],
      manifestJson: null,
    },
    chain,
    now,
  );
  const certificateId = certificate.certificateId;
  const verifyPath = `/dataset-store/os08/blueprint?id=${encodeURIComponent(certificateId)}`;
  return {
    certificateId,
    contributorCode: h.contributorCode,
    videoId: h.videoId,
    taskId: h.taskId,
    taskName: h.taskName,
    packageId: h.packageId,
    packageName: h.packageName,
    deliveryId,
    licence: h.licence,
    licenceScope: h.licenceScope,
    qaScore: h.qaScore,
    durationSec: h.durationSec,
    checksum,
    videoCount: h.videoCount || 1,
    playlist: h.playlist,
    process: [
      { step: 'Capture', os: 'OS 05', status: 'Complete', detail: `${h.videoId} filmed · original kept` },
      { step: 'QA', os: 'OS 06', status: 'Accepted', detail: `AutoScore ${h.qaScore}/100 · gates Pass` },
      { step: 'Packaging', os: 'OS 07', status: 'Packed', detail: `${h.packageId} · ${h.packageName}` },
      { step: 'Delivery', os: 'OS 08', status: delivery?.status || 'Confirmed', detail: `${deliveryId} · checksum ${delivery?.checksumVerified ? 'verified' : 'checked'}` },
      { step: 'Payment', os: 'OS 09', status: 'Not on this cert', detail: 'Eligible credits only — never guaranteed' },
      { step: 'Legal proof', os: 'OS 10', status: 'Issued here', detail: `${certificateId} · evidence record` },
    ],
    proofs: chain.map((p) => ({
      type: p.proofType,
      proofId: p.proofId,
      hash: p.hash,
      previousHash: p.previousHash,
      createdAt: p.createdAt,
    })),
    certificate,
    legal: legalBlocks(h),
    issuedAt: certificate.issuedAt,
    verifyPath,
  };
}

export function saveBlueprint(bp: DigitalBlueprint) {
  try {
    const raw = JSON.stringify(bp);
    sessionStorage.setItem(BLUEPRINT_KEY, raw);
    localStorage.setItem(BLUEPRINT_KEY, raw);
    localStorage.setItem(BLUEPRINT_PREFIX + bp.certificateId, raw);
  } catch {
    /* private mode */
  }
}

export function loadBlueprint(id?: string | null): DigitalBlueprint | null {
  try {
    const raw = (id && localStorage.getItem(BLUEPRINT_PREFIX + id)) || sessionStorage.getItem(BLUEPRINT_KEY) || localStorage.getItem(BLUEPRINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DigitalBlueprint;
    if (!parsed?.certificateId) return null;
    if (id && parsed.certificateId !== id && !localStorage.getItem(BLUEPRINT_PREFIX + id)) return null;
    if (id && parsed.certificateId !== id) {
      const exact = localStorage.getItem(BLUEPRINT_PREFIX + id);
      return exact ? (JSON.parse(exact) as DigitalBlueprint) : parsed;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function blueprintJson(bp: DigitalBlueprint) {
  return JSON.stringify(
    {
      certificateId: bp.certificateId,
      contributorCode: bp.contributorCode,
      videoId: bp.videoId,
      packageId: bp.packageId,
      deliveryId: bp.deliveryId,
      licence: bp.licence,
      licenceScope: bp.licenceScope,
      process: bp.process,
      proofs: bp.proofs,
      issuedAt: bp.issuedAt,
      verifyPath: bp.verifyPath,
      notice: 'Evidence record only. Not a court guarantee. Eligible credits only.',
    },
    null,
    2,
  );
}

export function qrSrc(data: string) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=220x220&ecc=M&margin=8&bgcolor=0b0b1e&color=8fff4a&data=${encodeURIComponent(data)}`;
}
