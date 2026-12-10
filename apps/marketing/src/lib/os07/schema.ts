/** OS 07 — Packaging. Pipeline from OS 04, sessions from OS 05, QA from OS 06. */

import type { Actor, Licence } from '../os04/schema';

export type { Actor };
export type Os07Licence = Licence;

export const OS07_STATUSES = ['Draft', 'Validating', 'Sealed', 'ReadyForDelivery', 'Delivered'] as const;
export type Os07Status = (typeof OS07_STATUSES)[number];

export const OS07_LICENCES = ['Exclusive', 'Non-exclusive'] as const;

export type ManifestVideo = {
  videoId: string;
  contributorCode: string;
  qaScore: number;
  checksum: string;
  durationSec: number;
  metadata: {
    durationSec: number;
    fileSizeBytes: number;
    version: string;
  };
};

export type PackageManifest = {
  packageId: string;
  taskId: string;
  taskName: string;
  licence: Os07Licence;
  licenceScope: string;
  licenceVersion: string;
  videoCount: number;
  targetCount: number;
  totalDurationSec: number;
  totalSizeBytes: number;
  videos: ManifestVideo[];
  createdAt: string;
};

export type PackageVideo = {
  id: string;
  packageId: string;
  pipelineVideoId: string;
  videoId: string;
  contributorCode: string;
  qaScore: number;
  checksum: string;
  durationSec: number;
  fileSizeBytes: number;
  version: string;
  taskId: string;
  taskName: string;
  addedAt: string;
};

export type DatasetPackage = {
  id: string;
  packageId: string;
  packageName: string;
  taskId: string;
  taskName: string;
  buyerId: string;
  buyerCompany: string;
  licence: Os07Licence;
  licenceScope: string;
  licenceVersion: string;
  videoCount: number;
  targetCount: number;
  totalDurationSec: number;
  totalSizeBytes: number;
  qaMin: number;
  manifestJson: PackageManifest | null;
  certificateUrl: string;
  certificateText: string;
  status: Os07Status;
  createdAt: string;
  updatedAt: string;
  videos: PackageVideo[];
};

export type OccupiedVideo = {
  videoId: string;
  pipelineVideoId: string;
  packageId: string;
  status: Os07Status;
  taskId: string;
  licence: Os07Licence;
};

export type PackagedQueueItem = {
  pipelineVideoId: string;
  videoId: string;
  taskId: string;
  taskName: string;
  contributorCode: string;
  qaScore: number;
  version: string;
  fileSizeBytes: number;
  durationSec: number;
  checksum: string;
  status: string;
  gates: { name: string; pass: boolean }[];
  piiFound: boolean;
};

export function emptyPackage(partial: Partial<DatasetPackage> & Pick<DatasetPackage, 'id' | 'packageId' | 'taskId' | 'taskName'>): DatasetPackage {
  const now = new Date().toISOString();
  return {
    packageName: partial.packageName || partial.packageId,
    buyerId: '',
    buyerCompany: '',
    licence: 'Non-exclusive',
    licenceScope: 'AI training, worldwide, 5 years, no redistribution',
    licenceVersion: 'v1.2',
    videoCount: 0,
    targetCount: 0,
    totalDurationSec: 0,
    totalSizeBytes: 0,
    qaMin: 90,
    manifestJson: null,
    certificateUrl: '',
    certificateText: '',
    status: 'Draft',
    createdAt: now,
    updatedAt: now,
    videos: [],
    ...partial,
  };
}

export function totalsFrom(videos: PackageVideo[]): { videoCount: number; totalDurationSec: number; totalSizeBytes: number } {
  return {
    videoCount: videos.length,
    totalDurationSec: videos.reduce((a, v) => a + (v.durationSec || 0), 0),
    totalSizeBytes: videos.reduce((a, v) => a + (v.fileSizeBytes || 0), 0),
  };
}
