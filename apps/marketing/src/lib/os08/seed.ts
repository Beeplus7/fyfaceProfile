/** OS 08 seed — 3 deliveries + 8 audit rows. Uses live OS 07 packages when present. */

import { generateSignedLink, tokenFromLink } from './delivery';
import type { BuyerDelivery, DeliveryAudit, DeliveryFile } from './schema';
import { emptyAudit, emptyDelivery } from './schema';

export type SeedPackage = {
  id: string;
  packageId: string;
  taskId: string;
  taskName: string;
  buyerId: string;
  buyerCompany: string;
  licence: 'Exclusive' | 'Non-exclusive';
  licenceScope: string;
  videoCount: number;
  totalSizeBytes: number;
  updatedAt: string;
  createdAt: string;
  videos: DeliveryFile[];
};

const BUYERS = [
  { code: 'B-014', company: 'Lagos Fashion Studio', packageId: 'PKG-003' },
  { code: 'B-027', company: 'Mobility Safety Lab', packageId: 'PKG-002' },
  { code: 'B-009', company: 'Food Culture Archive', packageId: 'PKG-001' },
];

function filesOf(pkg?: SeedPackage, fallbackCount = 0): DeliveryFile[] {
  if (pkg?.videos?.length) return pkg.videos;
  return Array.from({ length: Math.min(6, fallbackCount) }, (_, i) => ({
    videoId: `VID-${7100 + i}`,
    pipelineVideoId: `os07-pv-VID-${7100 + i}`,
    contributorCode: `MF-${1042 + i}`,
    qaScore: 92,
    checksum: `sha256:${(900000 + i * 12345).toString(16)}`,
    fileSizeBytes: (340 + i * 18) * 1_000_000,
  }));
}

export function buildSeedDeliveries(packages: SeedPackage[]): { deliveries: BuyerDelivery[]; audits: DeliveryAudit[] } {
  const byCode = Object.fromEntries(packages.map((p) => [p.packageId, p]));
  const now = new Date();
  const exp14 = new Date(now.getTime() + 14 * 86400000).toISOString();
  const exp6 = new Date(now.getTime() + 6 * 86400000).toISOString();

  const ankara = byCode['PKG-003'];
  const brake = byCode['PKG-002'];
  const jollof = byCode['PKG-001'];

  const d1Files = filesOf(ankara, 50);
  const d1Link = generateSignedLink('DEL-001', exp14);
  const d1 = emptyDelivery({
    id: 'os08-del-001',
    deliveryId: 'DEL-001',
    packageId: ankara?.id || 'os07-pkg-003',
    packageCode: 'PKG-003',
    taskId: ankara?.taskId || 'TB-003',
    taskName: ankara?.taskName || 'Ankara-50-Batch-01',
    buyerId: ankara?.buyerId || 'B-014',
    buyerCode: BUYERS[0].code,
    buyerCompany: ankara?.buyerCompany || BUYERS[0].company,
    licence: ankara?.licence || 'Exclusive',
    licenceScope: ankara?.licenceScope || 'exclusive use, no redistribution',
    deliveryMethod: 'SignedLink',
    signedLink: d1Link,
    tokenHash: tokenFromLink(d1Link),
    expiresAt: exp14,
    downloadCount: 0,
    totalFiles: ankara?.videoCount || d1Files.length || 50,
    downloadedFiles: 0,
    downloadedVideoIds: [],
    checksumVerified: false,
    status: 'LinkCreated',
    files: d1Files,
    totalSizeBytes: ankara?.totalSizeBytes || 18.4e9,
    sealedDate: (ankara?.updatedAt || '2026-05-12').slice(0, 10),
    createdAt: '2026-05-12T09:20:00Z',
    updatedAt: now.toISOString(),
  });

  const d2Files = filesOf(brake, 200);
  const d2Link = generateSignedLink('DEL-002', exp6);
  const d2Downloaded = d2Files.slice(0, Math.min(22, d2Files.length)).map((f) => f.videoId);
  const d2 = emptyDelivery({
    id: 'os08-del-002',
    deliveryId: 'DEL-002',
    packageId: brake?.id || 'os07-pkg-002',
    packageCode: brake?.packageId || 'PKG-002',
    taskId: brake?.taskId || 'TB-002',
    taskName: brake?.taskName || 'Brake-200-Batch-01',
    buyerId: brake?.buyerId || 'B-027',
    buyerCode: BUYERS[1].code,
    buyerCompany: brake?.buyerCompany || BUYERS[1].company,
    licence: brake?.licence || 'Non-exclusive',
    licenceScope: brake?.licenceScope || 'licensed use, no redistribution',
    deliveryMethod: 'SignedLink',
    signedLink: d2Link,
    tokenHash: tokenFromLink(d2Link),
    expiresAt: exp6,
    downloadCount: 22,
    totalFiles: brake?.videoCount || 200,
    downloadedFiles: Math.min(22, brake?.videoCount || 200),
    downloadedVideoIds: d2Downloaded,
    checksumVerified: false,
    status: 'Downloading',
    files: d2Files,
    totalSizeBytes: brake?.totalSizeBytes || 74.2e9,
    sealedDate: (brake?.updatedAt || '2026-05-14').slice(0, 10),
    createdAt: '2026-05-14T11:05:00Z',
    updatedAt: now.toISOString(),
  });

  const d3Files = filesOf(jollof, 100);
  const d3 = emptyDelivery({
    id: 'os08-del-003',
    deliveryId: 'DEL-003',
    packageId: jollof?.id || 'os07-pkg-001',
    packageCode: jollof?.packageId || 'PKG-001',
    taskId: jollof?.taskId || 'TB-001',
    taskName: jollof?.taskName || 'Jollof-100-Batch-01',
    buyerId: jollof?.buyerId || 'B-009',
    buyerCode: BUYERS[2].code,
    buyerCompany: jollof?.buyerCompany || BUYERS[2].company,
    licence: jollof?.licence || 'Exclusive',
    licenceScope: jollof?.licenceScope || 'exclusive use, no redistribution',
    deliveryMethod: 'SecureDownload',
    signedLink: '',
    tokenHash: '',
    expiresAt: '',
    downloadCount: jollof?.videoCount || 100,
    totalFiles: jollof?.videoCount || 100,
    downloadedFiles: jollof?.videoCount || 100,
    downloadedVideoIds: d3Files.map((f) => f.videoId),
    checksumVerified: true,
    status: 'Confirmed',
    files: d3Files,
    totalSizeBytes: jollof?.totalSizeBytes || 36.8e9,
    sealedDate: (jollof?.updatedAt || '2026-05-08').slice(0, 10),
    createdAt: '2026-05-08T08:00:00Z',
    updatedAt: '2026-05-11T16:40:00Z',
  });

  const audits: DeliveryAudit[] = [
    emptyAudit({ id: 'os08-aud-001', deliveryId: d1.id, actorCode: 'ADMIN-001', actorRole: 'Admin', action: 'LinkCreated', result: 'Success', reason: 'SignedLink · 14d', createdAt: '2026-05-12T09:22:00Z' }),
    emptyAudit({ id: 'os08-aud-002', deliveryId: d1.id, actorCode: 'SYSTEM', actorRole: 'System', action: 'LinkAccessed', result: 'Success', reason: 'Seed', createdAt: '2026-05-12T09:23:00Z' }),
    emptyAudit({ id: 'os08-aud-003', deliveryId: d2.id, actorCode: 'ADMIN-001', actorRole: 'Admin', action: 'LinkCreated', result: 'Success', reason: 'SignedLink · 14d', createdAt: '2026-05-15T09:10:00Z' }),
    emptyAudit({ id: 'os08-aud-004', deliveryId: d2.id, actorCode: 'B-027', actorRole: 'Buyer', action: 'LinkAccessed', result: 'Success', reason: '', createdAt: '2026-05-15T09:12:00Z' }),
    emptyAudit({ id: 'os08-aud-005', deliveryId: d2.id, actorCode: 'B-027', actorRole: 'Buyer', action: 'FileDownloaded', videoId: d2Downloaded[0] || '', result: 'Success', reason: '22 files', createdAt: '2026-05-20T14:12:00Z' }),
    emptyAudit({ id: 'os08-aud-006', deliveryId: d3.id, actorCode: 'ADMIN-001', actorRole: 'Admin', action: 'LinkCreated', result: 'Success', reason: 'SecureDownload · 14d', createdAt: '2026-05-09T10:00:00Z' }),
    emptyAudit({ id: 'os08-aud-007', deliveryId: d3.id, actorCode: 'B-009', actorRole: 'Buyer', action: 'FileDownloaded', result: 'Success', reason: '100 files', createdAt: '2026-05-10T12:30:00Z' }),
    emptyAudit({ id: 'os08-aud-008', deliveryId: d3.id, actorCode: 'B-009', actorRole: 'Buyer', action: 'DeliveryConfirmed', result: 'Success', reason: 'checksum match', createdAt: '2026-05-11T16:40:00Z' }),
  ];

  return { deliveries: [d1, d2, d3], audits };
}
