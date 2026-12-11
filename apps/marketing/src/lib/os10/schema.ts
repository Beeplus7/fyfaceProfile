/** OS 10 — Legal Proof. Evidence record (hash + codes + timestamps + checksums). Not a court guarantee. */

import type { Actor, Licence } from '../os04/schema';

export type { Actor };
export type Os10Licence = Licence;

export const OS10_LINKED_TYPES = ['Package', 'Delivery', 'Payment'] as const;
export type Os10LinkedType = (typeof OS10_LINKED_TYPES)[number];

export const OS10_PROOF_TYPES = ['Consent', 'Capture', 'QA', 'Package', 'Delivery', 'Payment'] as const;
export type Os10ProofType = (typeof OS10_PROOF_TYPES)[number];

export const OS10_PROOF_STATUSES = ['Verified', 'Tampered', 'Revoked'] as const;
export type Os10ProofStatus = (typeof OS10_PROOF_STATUSES)[number];

export const OS10_CERT_STATUSES = ['Issued', 'Revoked'] as const;
export type Os10CertStatus = (typeof OS10_CERT_STATUSES)[number];

export const GENESIS = 'GENESIS';

export type LegalProof = {
  id: string;
  proofId: string;
  linkedType: Os10LinkedType;
  linkedId: string;
  packageId: string;
  packageCode: string;
  proofType: Os10ProofType;
  hash: string;
  previousHash: string;
  manifestChecksum: string;
  codes: string;
  status: Os10ProofStatus;
  createdAt: string;
  updatedAt: string;
  dataset: string;
  datasetLabel: string;
  ownerRole: 'Contributor' | 'Buyer';
  ownerCode: string;
  buyerId: string;
  buyerCompany: string;
  licence: Os10Licence;
  videoCount: number;
  totalDurationHours: number;
  tamperReason: string;
  revokedReason: string;
};

export type LegalCertificate = {
  id: string;
  certificateId: string;
  packageId: string;
  packageCode: string;
  taskName: string;
  licence: Os10Licence;
  videoCount: number;
  totalDurationHours: number;
  checksumsVerified: boolean;
  consentVerified: boolean;
  qaPassed: boolean;
  deliveryConfirmed: boolean;
  paymentReleased: boolean;
  proofHashes: string[];
  status: Os10CertStatus;
  issuedAt: string;
  revokedAt: string;
  revokedReason: string;
  createdAt: string;
};

export function emptyProof(
  partial: Partial<LegalProof> & Pick<LegalProof, 'id' | 'proofId' | 'packageId' | 'linkedId' | 'proofType'>,
): LegalProof {
  const now = new Date().toISOString();
  return {
    linkedType: 'Package',
    packageCode: '',
    hash: '',
    previousHash: GENESIS,
    manifestChecksum: '',
    codes: '',
    status: 'Verified',
    createdAt: now,
    updatedAt: now,
    dataset: '',
    datasetLabel: '',
    ownerRole: 'Contributor',
    ownerCode: '',
    buyerId: '',
    buyerCompany: '',
    licence: 'Non-exclusive',
    videoCount: 0,
    totalDurationHours: 0,
    tamperReason: '',
    revokedReason: '',
    ...partial,
  };
}

export function emptyCertificate(
  partial: Partial<LegalCertificate> & Pick<LegalCertificate, 'id' | 'certificateId' | 'packageId' | 'packageCode'>,
): LegalCertificate {
  const now = new Date().toISOString();
  return {
    taskName: '',
    licence: 'Non-exclusive',
    videoCount: 0,
    totalDurationHours: 0,
    checksumsVerified: false,
    consentVerified: false,
    qaPassed: false,
    deliveryConfirmed: false,
    paymentReleased: false,
    proofHashes: [],
    status: 'Issued',
    issuedAt: now,
    revokedAt: '',
    revokedReason: '',
    createdAt: now,
    ...partial,
  };
}
