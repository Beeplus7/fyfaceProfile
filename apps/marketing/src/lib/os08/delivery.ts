/** OS 08 delivery — pure functions. No UI, no DB. */

import type { DatasetPackage } from '../os07/schema';
import type {
  BuyerDelivery,
  DeliveryAudit,
  DeliveryFile,
  Os08ActorRole,
  Os08Method,
  Os08Status,
} from './schema';
import { emptyAudit } from './schema';

const READY_PKG = new Set(['ReadyForDelivery', 'Sealed']);

export function generateSignedLink(deliveryId: string, expiresAt: string, secret = 'os08-wire'): string {
  const raw = `${deliveryId}|${expiresAt}|${secret}`;
  let h = 0;
  for (let i = 0; i < raw.length; i += 1) h = (h * 33 + raw.charCodeAt(i)) >>> 0;
  const token = h.toString(16).padStart(8, '0') + deliveryId.replace(/[^a-z0-9]/gi, '').slice(-8);
  return `https://myfaceprofile.aikova.co.uk/delivery/${deliveryId}?token=${token}&exp=${encodeURIComponent(expiresAt)}`;
}

export function tokenFromLink(signedLink: string): string {
  try {
    return new URL(signedLink).searchParams.get('token') || '';
  } catch {
    return '';
  }
}

export function addDays(now: Date, days: number): string {
  return new Date(now.getTime() + days * 86400000).toISOString();
}

export type PackageLike = Pick<
  DatasetPackage,
  'id' | 'packageId' | 'taskId' | 'taskName' | 'status' | 'licence' | 'licenceScope' | 'buyerId' | 'buyerCompany' | 'videos' | 'videoCount' | 'totalSizeBytes' | 'updatedAt' | 'createdAt'
>;

export type BuyerLike = { id: string; code: string; company: string };

export function createDelivery(
  pkg: PackageLike,
  buyer: BuyerLike,
  method: Os08Method,
  expiryDays: 7 | 14 | 30,
  now = new Date(),
): { delivery: BuyerDelivery; auditEntry: DeliveryAudit } {
  if (!READY_PKG.has(pkg.status)) {
    throw new Error('Package not ready for delivery');
  }
  const deliveryId = `DEL-${now.getTime().toString(36).toUpperCase().slice(-6)}`;
  const id = crypto.randomUUID();
  const expiresAt = addDays(now, expiryDays);
  const signedLink = generateSignedLink(deliveryId, expiresAt);
  const files: DeliveryFile[] = (pkg.videos || []).map((v) => ({
    videoId: v.videoId,
    pipelineVideoId: v.pipelineVideoId,
    contributorCode: v.contributorCode,
    qaScore: v.qaScore,
    checksum: v.checksum,
    fileSizeBytes: v.fileSizeBytes,
  }));
  const delivery: BuyerDelivery = {
    id,
    deliveryId,
    packageId: pkg.id,
    packageCode: pkg.packageId,
    taskId: pkg.taskId,
    taskName: pkg.taskName,
    buyerId: buyer.id,
    buyerCode: buyer.code,
    buyerCompany: buyer.company,
    licence: pkg.licence,
    licenceScope: pkg.licenceScope,
    deliveryMethod: method,
    signedLink,
    tokenHash: tokenFromLink(signedLink),
    expiresAt,
    downloadCount: 0,
    totalFiles: files.length || pkg.videoCount || 0,
    downloadedFiles: 0,
    downloadedVideoIds: [],
    checksumVerified: false,
    status: 'LinkCreated',
    files,
    totalSizeBytes: pkg.totalSizeBytes || files.reduce((a, f) => a + (f.fileSizeBytes || 0), 0),
    sealedDate: (pkg.updatedAt || pkg.createdAt || now.toISOString()).slice(0, 10),
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
  const auditEntry = emptyAudit({
    deliveryId: id,
    actorCode: 'ADMIN-001',
    actorRole: 'Admin',
    action: 'LinkCreated',
    result: 'Success',
    reason: `${method} · ${expiryDays}d`,
    createdAt: now.toISOString(),
  });
  return { delivery, auditEntry };
}

export function checkLinkValid(delivery: BuyerDelivery, now = new Date()): { valid: boolean; reason: string } {
  if (delivery.status === 'Revoked') return { valid: false, reason: 'Link revoked' };
  if (delivery.status === 'Expired') return { valid: false, reason: 'Link expired' };
  if (delivery.status === 'Confirmed') return { valid: false, reason: 'Delivery already confirmed' };
  if (delivery.expiresAt && now.getTime() > Date.parse(delivery.expiresAt)) {
    return { valid: false, reason: 'Link expired' };
  }
  return { valid: true, reason: '' };
}

export function recordDownload(
  delivery: BuyerDelivery,
  videoId: string,
  actor: { code: string; role: Os08ActorRole },
  now = new Date(),
): { deliveryPatch: BuyerDelivery; auditEntry: DeliveryAudit; extraAudit?: DeliveryAudit } {
  const check = checkLinkValid(delivery, now);
  if (!check.valid) {
    const expiredNow = check.reason === 'Link expired' && delivery.status !== 'Expired';
    const deliveryPatch: BuyerDelivery = expiredNow
      ? { ...delivery, status: 'Expired', updatedAt: now.toISOString() }
      : delivery;
    const extraAudit = expiredNow
      ? emptyAudit({
          deliveryId: delivery.id,
          actorCode: 'SYSTEM',
          actorRole: 'System',
          action: 'LinkExpired',
          result: 'Success',
          reason: 'Link expired',
          createdAt: now.toISOString(),
        })
      : undefined;
    const auditEntry = emptyAudit({
      deliveryId: delivery.id,
      actorCode: actor.code,
      actorRole: actor.role,
      action: 'FileDownloaded',
      videoId,
      result: 'Blocked',
      reason: check.reason,
      createdAt: now.toISOString(),
    });
    return { deliveryPatch, auditEntry, extraAudit };
  }
  const ids = delivery.downloadedVideoIds.includes(videoId)
    ? delivery.downloadedVideoIds
    : [...delivery.downloadedVideoIds, videoId];
  const deliveryPatch: BuyerDelivery = {
    ...delivery,
    downloadCount: delivery.downloadCount + 1,
    downloadedVideoIds: ids,
    downloadedFiles: ids.length,
    status: delivery.status === 'LinkCreated' || delivery.status === 'Ready' ? 'Downloading' : delivery.status,
    updatedAt: now.toISOString(),
  };
  const auditEntry = emptyAudit({
    deliveryId: delivery.id,
    actorCode: actor.code,
    actorRole: actor.role,
    action: 'FileDownloaded',
    videoId,
    result: 'Success',
    reason: videoId,
    createdAt: now.toISOString(),
  });
  return { deliveryPatch, auditEntry };
}

export type DownloadedFile = { videoId: string; checksum: string };

export function verifyChecksum(
  delivery: BuyerDelivery,
  manifest: { videos: { videoId: string; checksum: string }[] },
  downloadedFiles: DownloadedFile[],
  now = new Date(),
): { verified: boolean; failures: string[]; auditEntry: DeliveryAudit } {
  const byId = new Map(manifest.videos.map((v) => [v.videoId, v.checksum]));
  const failures: string[] = [];
  for (const f of downloadedFiles) {
    const expected = byId.get(f.videoId) || delivery.files.find((x) => x.videoId === f.videoId)?.checksum;
    if (!expected || expected !== f.checksum) failures.push(`${f.videoId} mismatch`);
  }
  const verified = failures.length === 0 && downloadedFiles.length > 0;
  const auditEntry = emptyAudit({
    deliveryId: delivery.id,
    actorCode: delivery.buyerCode || 'B-001',
    actorRole: 'Buyer',
    action: verified ? 'ChecksumVerified' : 'ChecksumFailed',
    result: verified ? 'Success' : 'Failed',
    reason: verified ? 'All checksums match' : failures.join('; '),
    createdAt: now.toISOString(),
  });
  return { verified, failures, auditEntry };
}

export function confirmDelivery(
  delivery: BuyerDelivery,
  _buyer: BuyerLike,
  now = new Date(),
): {
  deliveryPatch: BuyerDelivery;
  packagePatch: { id: string; status: 'Delivered' };
  pipelinePatch: { id: string; status: 'Delivered' }[];
  auditEntry: DeliveryAudit;
} {
  void _buyer;
  const check = checkLinkValid(delivery, now);
  if (!check.valid) throw new Error(check.reason);
  if (!delivery.checksumVerified) throw new Error('Verify checksum before confirming');
  const deliveryPatch: BuyerDelivery = {
    ...delivery,
    status: 'Confirmed',
    checksumVerified: true,
    updatedAt: now.toISOString(),
  };
  const packagePatch = { id: delivery.packageId, status: 'Delivered' as const };
  const pipelinePatch = delivery.files.map((f) => ({ id: f.pipelineVideoId, status: 'Delivered' as const }));
  const auditEntry = emptyAudit({
    deliveryId: delivery.id,
    actorCode: delivery.buyerCode || 'B-001',
    actorRole: 'Buyer',
    action: 'DeliveryConfirmed',
    result: 'Success',
    reason: 'Receipt + checksum verified',
    createdAt: now.toISOString(),
  });
  return { deliveryPatch, packagePatch, pipelinePatch, auditEntry };
}

export function revokeDelivery(
  delivery: BuyerDelivery,
  admin: { code: string },
  reason: string,
  now = new Date(),
): { deliveryPatch: BuyerDelivery; auditEntry: DeliveryAudit } {
  const deliveryPatch: BuyerDelivery = {
    ...delivery,
    status: 'Revoked',
    signedLink: '',
    updatedAt: now.toISOString(),
  };
  const auditEntry = emptyAudit({
    deliveryId: delivery.id,
    actorCode: admin.code || 'ADMIN-001',
    actorRole: 'Admin',
    action: 'LinkRevoked',
    result: 'Success',
    reason: reason || 'Revoked by Admin',
    createdAt: now.toISOString(),
  });
  return { deliveryPatch, auditEntry };
}

export function expireDelivery(delivery: BuyerDelivery, now = new Date()): { deliveryPatch: BuyerDelivery; auditEntry: DeliveryAudit } {
  const deliveryPatch: BuyerDelivery = { ...delivery, status: 'Expired', updatedAt: now.toISOString() };
  const auditEntry = emptyAudit({
    deliveryId: delivery.id,
    actorCode: 'SYSTEM',
    actorRole: 'System',
    action: 'LinkExpired',
    result: 'Success',
    reason: 'Link expired',
    createdAt: now.toISOString(),
  });
  return { deliveryPatch, auditEntry };
}

export function getDeliveryForBuyer(delivery: BuyerDelivery, audit: DeliveryAudit[], actorId?: string) {
  const owner = !actorId || actorId === delivery.buyerId || actorId === delivery.buyerCode;
  const linkOk = owner && checkLinkValid(delivery).valid;
  return {
    id: delivery.id,
    deliveryId: delivery.deliveryId,
    packageCode: delivery.packageCode,
    taskName: delivery.taskName,
    licence: delivery.licence,
    licenceScope: delivery.licenceScope,
    deliveryMethod: delivery.deliveryMethod,
    signedLink: linkOk ? delivery.signedLink : '',
    expiresAt: delivery.expiresAt,
    downloadCount: delivery.downloadCount,
    totalFiles: delivery.totalFiles,
    downloadedFiles: delivery.downloadedFiles,
    checksumVerified: delivery.checksumVerified,
    status: delivery.status,
    files: delivery.files.map((f) => ({
      videoId: f.videoId,
      contributorCode: f.contributorCode,
      qaScore: f.qaScore,
      checksum: f.checksum,
    })),
    audit: audit.map((a) => ({
      actorCode: a.actorCode,
      action: a.action,
      result: a.result,
      reason: a.reason,
      createdAt: a.createdAt,
      videoId: a.videoId,
    })),
    ...(owner ? { buyerId: delivery.buyerId, buyerCompany: delivery.buyerCompany, buyerCode: delivery.buyerCode } : {}),
  };
}

export function getDeliveryForContributor(delivery: BuyerDelivery, contributorCode: string) {
  return {
    ...delivery,
    buyerCompany: '[Buyer]',
    buyerId: '',
    signedLink: '',
    tokenHash: '',
    files: delivery.files.filter((f) => f.contributorCode === contributorCode),
  };
}

export function getDeliveryForAdmin(delivery: BuyerDelivery, audit: DeliveryAudit[]) {
  return { ...delivery, audit };
}

export function viewFor(
  delivery: BuyerDelivery,
  audit: DeliveryAudit[],
  role: 'buyer' | 'contributor' | 'admin',
  actorId = '',
) {
  if (role === 'buyer') return getDeliveryForBuyer(delivery, audit, actorId);
  if (role === 'contributor') return getDeliveryForContributor(delivery, actorId);
  return getDeliveryForAdmin(delivery, audit);
}

export function methodFromUi(raw: string): Os08Method {
  if (raw === 'API') return 'API';
  if (raw === 'Secure Download' || raw === 'SecureDownload') return 'SecureDownload';
  return 'SignedLink';
}

export function methodToUi(m: Os08Method): string {
  if (m === 'API') return 'API';
  if (m === 'SecureDownload') return 'Secure Download';
  return 'S3 Signed Link';
}

export function actionToUi(action: string): string {
  return action.replace(/([a-z])([A-Z])/g, '$1 $2');
}

export { READY_PKG };
export type { Os08Status };
