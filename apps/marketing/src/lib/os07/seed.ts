/** OS 07 seed — Packaged pipeline + QA + sessions, then 3 packages. IDs prefixed os07- so OS 04 VID-1001 is not overwritten. */

import { emptyQaBreakdown, passGates as os04PassGates, type PipelineVideo } from '../os04/schema';
import { SEED_BRIEFS } from '../os04/seed';
import type { StudioSession } from '../os05/schema';
import { passGates, type QaReview } from '../os06/schema';
import { emptyGate } from '../os06/schema';
import { buildCertificate, buildManifest } from './packaging';
import type { DatasetPackage, PackageVideo } from './schema';

const now = '2026-05-14T10:20:00Z';

type SeedVid = {
  videoId: string;
  task: 'Jollof' | 'Brake Pads' | 'Ankara';
  taskId: string;
  code: string;
  qaScore: number;
  version: string;
  fileSizeBytes: number;
  durationSec: number;
  checksum: string;
  failPrivacy?: boolean;
};

/** Artifact queue (12) plus extras so Jollof Draft is 12/100, Brake 12 of target 200, Ankara 12 of target 50. */
export const SEED_PACKAGED_VIDEOS: SeedVid[] = [
  { videoId: 'VID-7101', task: 'Jollof', taskId: 'TB-001', code: 'MF-1001', qaScore: 95, version: 'v2', fileSizeBytes: 842000000, durationSec: 118, checksum: 'sha256:a1f3c9e2b8d44a91f0c2e7d5a9b3c1d8' },
  { videoId: 'VID-7102', task: 'Jollof', taskId: 'TB-001', code: 'MF-1002', qaScore: 93, version: 'v2', fileSizeBytes: 791000000, durationSec: 104, checksum: 'sha256:b2e4d0f3c9a55b82a1d3f8e6b0c4d2e9' },
  { videoId: 'VID-7103', task: 'Jollof', taskId: 'TB-001', code: 'MF-1003', qaScore: 91, version: 'v1', fileSizeBytes: 905000000, durationSec: 132, checksum: 'sha256:c3f5e1a4d0b66c93b2e4a9f7c1d5e3f0' },
  { videoId: 'VID-7104', task: 'Jollof', taskId: 'TB-001', code: 'MF-1004', qaScore: 94, version: 'v2', fileSizeBytes: 764000000, durationSec: 98, checksum: 'sha256:d4a6f2b5e1c77d04c3f5b0a8d2e6f401' },
  { videoId: 'VID-7105', task: 'Jollof', taskId: 'TB-001', code: 'MF-1005', qaScore: 89, version: 'v2', fileSizeBytes: 823000000, durationSec: 121, checksum: 'sha256:e5b7a3c6f2d88e15d4a6c1b9e3f7a512' },
  { videoId: 'VID-7106', task: 'Jollof', taskId: 'TB-001', code: 'MF-1006', qaScore: 92, version: 'v1', fileSizeBytes: 688000000, durationSec: 87, checksum: 'sha256:f6c8b4d7a3e99f26e5b7d2c0f4a8b623' },
  { videoId: 'VID-7113', task: 'Jollof', taskId: 'TB-001', code: 'MF-1013', qaScore: 93, version: 'v2', fileSizeBytes: 801000000, durationSec: 110, checksum: 'sha256:aa11bb22cc33dd44ee55ff6677889900' },
  { videoId: 'VID-7114', task: 'Jollof', taskId: 'TB-001', code: 'MF-1014', qaScore: 91, version: 'v2', fileSizeBytes: 776000000, durationSec: 101, checksum: 'sha256:bb22cc33dd44ee55ff6677889900aa11' },
  { videoId: 'VID-7115', task: 'Jollof', taskId: 'TB-001', code: 'MF-1015', qaScore: 94, version: 'v1', fileSizeBytes: 812000000, durationSec: 115, checksum: 'sha256:cc33dd44ee55ff6677889900aa11bb22' },
  { videoId: 'VID-7116', task: 'Jollof', taskId: 'TB-001', code: 'MF-1016', qaScore: 92, version: 'v2', fileSizeBytes: 790000000, durationSec: 108, checksum: 'sha256:dd44ee55ff6677889900aa11bb22cc33' },
  { videoId: 'VID-7117', task: 'Jollof', taskId: 'TB-001', code: 'MF-1017', qaScore: 90, version: 'v2', fileSizeBytes: 805000000, durationSec: 99, checksum: 'sha256:ee55ff6677889900aa11bb22cc33dd44' },
  { videoId: 'VID-7118', task: 'Jollof', taskId: 'TB-001', code: 'MF-1018', qaScore: 96, version: 'v1', fileSizeBytes: 820000000, durationSec: 122, checksum: 'sha256:ff6677889900aa11bb22cc33dd44ee55' },
  { videoId: 'VID-7107', task: 'Brake Pads', taskId: 'TB-002', code: 'MF-1007', qaScore: 90, version: 'v2', fileSizeBytes: 912000000, durationSec: 145, checksum: 'sha256:a7d9c5e8b4f0a137f6c8e3d1a5b9c734' },
  { videoId: 'VID-7108', task: 'Brake Pads', taskId: 'TB-002', code: 'MF-1008', qaScore: 88, version: 'v2', fileSizeBytes: 877000000, durationSec: 138, checksum: 'sha256:b8e0d6f9c5a1b248a7d9f4e2b6c0d845' },
  { videoId: 'VID-7109', task: 'Brake Pads', taskId: 'TB-002', code: 'MF-1009', qaScore: 94, version: 'v3', fileSizeBytes: 934000000, durationSec: 152, checksum: 'sha256:c9f1e7a0d6b2c359b8e0a5f3c7d1e956' },
  ...Array.from({ length: 42 }, (_, i) => ({
    videoId: `VID-72${String(i + 10).padStart(2, '0')}`,
    task: 'Brake Pads' as const,
    taskId: 'TB-002',
    code: `MF-1${String(20 + i).padStart(3, '0')}`,
    qaScore: 90 + (i % 5),
    version: 'v2',
    fileSizeBytes: 880000000 + i * 1000000,
    durationSec: 130 + i,
    checksum: `sha256:b${i.toString(16).padStart(31, '0')}`,
  })),
  { videoId: 'VID-7110', task: 'Ankara', taskId: 'TB-003', code: 'MF-1010', qaScore: 93, version: 'v2', fileSizeBytes: 756000000, durationSec: 112, checksum: 'sha256:d0a2f8b1e7c3d46ac9f1b6a4d8e2f067' },
  { videoId: 'VID-7111', task: 'Ankara', taskId: 'TB-003', code: 'MF-1011', qaScore: 89, version: 'v1', fileSizeBytes: 702000000, durationSec: 96, checksum: 'sha256:e1b3a9c2f8d4e57bd0a2c7b5e9f3a178' },
  ...Array.from({ length: 48 }, (_, i) => ({
    videoId: `VID-73${String(i + 10).padStart(2, '0')}`,
    task: 'Ankara' as const,
    taskId: 'TB-003',
    code: `MF-1${String(40 + i).padStart(3, '0')}`,
    qaScore: 92 + (i % 4),
    version: 'v2',
    fileSizeBytes: 720000000 + i * 1000000,
    durationSec: 100 + i,
    checksum: `sha256:c${i.toString(16).padStart(31, '0')}`,
  })),
  { videoId: 'VID-7112', task: 'Jollof', taskId: 'TB-001', code: 'MF-1012', qaScore: 91, version: 'v2', fileSizeBytes: 815000000, durationSec: 119, checksum: 'sha256:f2c4b0d3a9e5f68ce1b3d8c6f0a4b289', failPrivacy: true },
];

export function pipelineId(videoId: string) {
  return `os07-pv-${videoId}`;
}
export function sessionId(videoId: string) {
  return `os07-sess-${videoId}`;
}
export function qaId(videoId: string) {
  return `os07-qa-${videoId}`;
}

function briefOf(taskId: string) {
  return SEED_BRIEFS.find((b) => b.id === taskId) || SEED_BRIEFS[0];
}

export function seedPipelineVideo(v: SeedVid): PipelineVideo {
  return {
    id: pipelineId(v.videoId),
    videoId: v.videoId,
    taskId: v.taskId,
    taskName: v.task,
    contributorId: `c-${v.code.toLowerCase()}`,
    contributorCode: v.code,
    contributorLevel: 'L3',
    status: 'Packaged',
    qaScore: v.qaScore,
    qaBreakdown: emptyQaBreakdown(),
    mandatoryGates: os04PassGates(),
    buyerDecision: 'Accepted',
    rejectReason: '',
    reshootTodo: '',
    version: parseInt(v.version.replace(/\D/g, ''), 10) || 1,
    fileUrl: `https://storage.myface.local/${v.videoId}.mp4`,
    metadataJson: { durationSec: v.durationSec, fileSizeBytes: v.fileSizeBytes, checksum: v.checksum, version: v.version },
    consentProof: `v1.2 · ${v.code}`,
    licenceCertificate: `LIC-${v.videoId}`,
    createdAt: now,
    updatedAt: now,
  };
}

export function seedQaReview(v: SeedVid): QaReview {
  const gates = v.failPrivacy
    ? {
        privacy: emptyGate('Fail', 'Unconsented bystander face visible.'),
        safety: emptyGate('Pass', 'No unsafe action observed.'),
        integrity: emptyGate('Pass', 'No staging found.'),
        commercialPermissions: emptyGate('Pass', 'Permissions confirmed.'),
      }
    : passGates();
  const total = v.qaScore;
  return {
    id: qaId(v.videoId),
    pipelineVideoId: pipelineId(v.videoId),
    videoId: v.videoId,
    taskId: v.taskId,
    taskName: v.task,
    contributorId: `c-${v.code.toLowerCase()}`,
    contributorCode: v.code,
    studioSessionId: sessionId(v.videoId),
    autoQa: {
      framing: 19, completeness: 18, handTool: 14, clarity: 9, stability: 9, lighting: 5, technical: 9, metadata: 4, adherence: 5,
      total, verdict: total >= 90 ? 'Pass' : 'Review', autoNotes: 'OS 07 seed. Mock scorer.',
    },
    qaMin: briefOf(v.taskId).qaMin,
    mandatoryGates: gates,
    humanQa: { reviewerCode: 'QA-01', score: total, notes: 'Seed packaged.', confirmedAuto: true, reviewedAt: now },
    buyerDecision: { decision: 'Accepted', reason: '', reshootTodo: '', decidedAt: now },
    status: 'Packaged',
    version: 1,
    meta: { resolution: '3840 × 2160', fps: 30, codec: 'H.264', duration: `${Math.floor(v.durationSec / 60)}:${String(v.durationSec % 60).padStart(2, '0')}`, checksum: v.checksum },
    createdAt: now,
    updatedAt: now,
  };
}

export function seedStudioSession(v: SeedVid): StudioSession {
  const brief = briefOf(v.taskId);
  return {
    id: sessionId(v.videoId),
    taskId: v.taskId,
    pipelineVideoId: pipelineId(v.videoId),
    contributorId: `c-${v.code.toLowerCase()}`,
    contributorCode: v.code,
    briefSnapshot: {
      taskName: v.task,
      skill: brief.skill,
      techSpec: brief.techSpec,
      startStage: brief.startStage,
      endStage: brief.endStage,
      steps: brief.steps,
      mustShow: brief.mustShow,
      mustNotShow: brief.mustNotShow,
      environment: brief.environment,
      payPerVideo: brief.payPerVideo,
      deadline: brief.deadline,
      licence: brief.licence,
    },
    originalFileUrl: `https://storage.myface.local/${v.videoId}.mp4`,
    editedFileUrl: '',
    originalChecksum: v.checksum,
    editedChecksum: v.checksum,
    version: 1,
    steps: brief.steps.map((title, i) => ({ stepNo: i + 1, title, startSec: i * 20, endSec: i * 20 + 18, note: '' })),
    checks: { privacy: v.failPrivacy ? 'Fail' : 'Pass', safety: 'Pass', framing: 'Pass', handsVisible: true, lighting: 'Good', angleOk: true, durationOk: true },
    metadataJson: {
      taskId: v.taskId,
      contributorCode: v.code,
      equipment: { mount: brief.techSpec.mount, resolution: brief.techSpec.resolution, fps: brief.techSpec.fps, codec: brief.techSpec.codec },
      environment: brief.environment,
      timestamps: { recordedAt: now, uploadedAt: now },
      durationSec: v.durationSec,
      codec: brief.techSpec.codec,
      fileSizeBytes: v.fileSizeBytes,
      checksum: v.checksum,
    },
    uploadProgress: 100,
    uploadStatus: 'Complete',
    status: 'Uploaded',
    reshootTodo: '',
    createdAt: now,
    updatedAt: now,
  };
}

function pkgVideos(ids: string[]): PackageVideo[] {
  return ids.map((videoId) => {
    const v = SEED_PACKAGED_VIDEOS.find((x) => x.videoId === videoId)!;
    return {
      id: `os07-join-${videoId}`,
      packageId: '',
      pipelineVideoId: pipelineId(videoId),
      videoId,
      contributorCode: v.code,
      qaScore: v.qaScore,
      checksum: v.checksum,
      durationSec: v.durationSec,
      fileSizeBytes: v.fileSizeBytes,
      version: v.version,
      taskId: v.taskId,
      taskName: v.task,
      addedAt: now,
    };
  });
}

const JOLLOF_IDS = SEED_PACKAGED_VIDEOS.filter((v) => v.task === 'Jollof' && !v.failPrivacy).map((v) => v.videoId);
const BRAKE_IDS = SEED_PACKAGED_VIDEOS.filter((v) => v.task === 'Brake Pads').map((v) => v.videoId);
const ANKARA_IDS = SEED_PACKAGED_VIDEOS.filter((v) => v.task === 'Ankara').map((v) => v.videoId);

function finish(pkg: DatasetPackage, videoIds: string[], id: string): DatasetPackage {
  const videos = pkgVideos(videoIds).map((v) => ({ ...v, packageId: id }));
  const next: DatasetPackage = {
    ...pkg,
    id,
    videos,
    videoCount: videos.length,
    totalDurationSec: videos.reduce((a, v) => a + v.durationSec, 0),
    totalSizeBytes: videos.reduce((a, v) => a + v.fileSizeBytes, 0),
  };
  if (next.status === 'Sealed' || next.status === 'ReadyForDelivery') {
    const manifest = buildManifest(next, videos, []);
    next.manifestJson = manifest;
    next.certificateText = buildCertificate(next, manifest, '2026-05-16');
    next.certificateUrl = `cert-${next.packageId}`;
  }
  return next;
}

export const SEED_PACKAGES: DatasetPackage[] = [
  finish(
    {
      id: 'os07-pkg-001',
      packageId: 'PKG-001',
      packageName: 'Jollof-100-Batch-01',
      taskId: 'TB-001',
      taskName: 'Jollof',
      buyerId: 'seed-buyer-kitchen',
      buyerCompany: 'Northgate Foods Ltd',
      licence: 'Non-exclusive',
      licenceScope: 'Model training — UK, 24 months, single model family',
      licenceVersion: 'v1.2',
      videoCount: 0,
      targetCount: 100,
      totalDurationSec: 0,
      totalSizeBytes: 0,
      qaMin: 85,
      manifestJson: null,
      certificateUrl: '',
      certificateText: '',
      status: 'Draft',
      createdAt: '2026-05-12T09:00:00Z',
      updatedAt: now,
      videos: [],
    },
    JOLLOF_IDS,
    'os07-pkg-001',
  ),
  finish(
    {
      id: 'os07-pkg-002',
      packageId: 'PKG-002',
      packageName: 'Brake-200-Batch-01',
      taskId: 'TB-002',
      taskName: 'Brake Pads',
      buyerId: 'seed-buyer-auto',
      buyerCompany: 'Meridian Mobility Ltd',
      licence: 'Exclusive',
      licenceScope: 'Model training — Global, 36 months, exclusive use',
      licenceVersion: 'v1.2',
      videoCount: 0,
      targetCount: 200,
      totalDurationSec: 0,
      totalSizeBytes: 0,
      qaMin: 85,
      manifestJson: null,
      certificateUrl: '',
      certificateText: '',
      status: 'Validating',
      createdAt: '2026-05-10T09:00:00Z',
      updatedAt: '2026-05-15T08:10:00Z',
      videos: [],
    },
    BRAKE_IDS,
    'os07-pkg-002',
  ),
  finish(
    {
      id: 'os07-pkg-003',
      packageId: 'PKG-003',
      packageName: 'Ankara-50-Batch-01',
      taskId: 'TB-003',
      taskName: 'Ankara',
      buyerId: 'seed-buyer-garment',
      buyerCompany: 'Kente Studio Group',
      licence: 'Exclusive',
      licenceScope: 'Model training — Global, 24 months',
      licenceVersion: 'v1.2',
      videoCount: 0,
      targetCount: 50,
      totalDurationSec: 0,
      totalSizeBytes: 0,
      qaMin: 85,
      manifestJson: null,
      certificateUrl: '',
      certificateText: '',
      status: 'ReadyForDelivery',
      createdAt: '2026-05-08T09:00:00Z',
      updatedAt: '2026-05-16T11:00:00Z',
      videos: [],
    },
    ANKARA_IDS,
    'os07-pkg-003',
  ),
];
