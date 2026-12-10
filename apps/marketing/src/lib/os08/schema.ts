/** OS 08 — Buyer Delivery. Packages from OS 07, pipeline from OS 04. */

import type { Actor, Licence } from '../os04/schema';

export type { Actor };
export type Os08Licence = Licence;

export const OS08_STATUSES = [
  'Ready',
  'LinkCreated',
  'Downloading',
  'Delivered',
  'Confirmed',
  'Expired',
  'Revoked',
] as const;
export type Os08Status = (typeof OS08_STATUSES)[number];

export const OS08_METHODS = ['SecureDownload', 'SignedLink', 'API'] as const;
export type Os08Method = (typeof OS08_METHODS)[number];

export const OS08_ACTIONS = [
  'LinkCreated',
  'LinkAccessed',
  'FileDownloaded',
  'ChecksumVerified',
  'ChecksumFailed',
  'DeliveryConfirmed',
  'LinkRevoked',
  'LinkExpired',
] as const;
export type Os08Action = (typeof OS08_ACTIONS)[number];

export const OS08_RESULTS = ['Success', 'Failed', 'Blocked'] as const;
export type Os08Result = (typeof OS08_RESULTS)[number];

export const OS08_ROLES = ['Buyer', 'Admin', 'System', 'Contributor'] as const;
export type Os08ActorRole = (typeof OS08_ROLES)[number];

export type DeliveryFile = {
  videoId: string;
  pipelineVideoId: string;
  contributorCode: string;
  qaScore: number;
  checksum: string;
  fileSizeBytes: number;
};

export type DeliveryAudit = {
  id: string;
  deliveryId: string;
  actorCode: string;
  actorRole: Os08ActorRole;
  action: Os08Action;
  videoId: string;
  result: Os08Result;
  reason: string;
  createdAt: string;
};

export type BuyerDelivery = {
  id: string;
  deliveryId: string;
  packageId: string;
  packageCode: string;
  taskId: string;
  taskName: string;
  buyerId: string;
  buyerCode: string;
  buyerCompany: string;
  licence: Os08Licence;
  licenceScope: string;
  deliveryMethod: Os08Method;
  signedLink: string;
  tokenHash: string;
  expiresAt: string;
  downloadCount: number;
  totalFiles: number;
  downloadedFiles: number;
  downloadedVideoIds: string[];
  checksumVerified: boolean;
  status: Os08Status;
  files: DeliveryFile[];
  totalSizeBytes: number;
  sealedDate: string;
  createdAt: string;
  updatedAt: string;
};

export function emptyAudit(
  partial: Partial<DeliveryAudit> & Pick<DeliveryAudit, 'deliveryId' | 'action'>,
): DeliveryAudit {
  return {
    id: crypto.randomUUID(),
    actorCode: 'SYSTEM',
    actorRole: 'System',
    videoId: '',
    result: 'Success',
    reason: '',
    createdAt: new Date().toISOString(),
    ...partial,
  };
}

export function emptyDelivery(
  partial: Partial<BuyerDelivery> & Pick<BuyerDelivery, 'id' | 'deliveryId' | 'packageId' | 'packageCode'>,
): BuyerDelivery {
  const now = new Date().toISOString();
  return {
    taskId: '',
    taskName: '',
    buyerId: '',
    buyerCode: '',
    buyerCompany: '',
    licence: 'Non-exclusive',
    licenceScope: '',
    deliveryMethod: 'SignedLink',
    signedLink: '',
    tokenHash: '',
    expiresAt: '',
    downloadCount: 0,
    totalFiles: 0,
    downloadedFiles: 0,
    downloadedVideoIds: [],
    checksumVerified: false,
    status: 'Ready',
    files: [],
    totalSizeBytes: 0,
    sealedDate: now.slice(0, 10),
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}
