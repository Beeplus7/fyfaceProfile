/** OS 07 packaging — pure functions. No UI, no DB. */

import type { PipelineVideo } from '../os04/schema';
import { effectiveScore } from '../os06/qa';
import type { QaReview } from '../os06/schema';
import type { StudioSession } from '../os05/schema';
import type {
  DatasetPackage,
  ManifestVideo,
  OccupiedVideo,
  Os07Status,
  PackageManifest,
  PackageVideo,
} from './schema';
import { totalsFrom } from './schema';

const GATE_LABEL: Record<string, string> = {
  privacy: 'Privacy',
  safety: 'Safety',
  integrity: 'Integrity',
  commercialPermissions: 'Commercial',
};

const PII_KEY = /^(legalName|displayName|phone|email|address|face)$/i;
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_RE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\d{3,4}[\s.-]?\d{3,4}/;
const LOCKED: Os07Status[] = ['Sealed', 'ReadyForDelivery', 'Delivered'];

export type AddCheck = { canAdd: boolean; reason: string };

export function sessionChecksum(session: StudioSession | null | undefined): string {
  if (!session) return '';
  return session.originalChecksum || session.editedChecksum || session.metadataJson?.checksum || '';
}

export function canAddVideo(
  packageDraft: Pick<DatasetPackage, 'id' | 'packageId' | 'taskId' | 'licence' | 'videos' | 'qaMin'>,
  pipelineVideo: PipelineVideo,
  qaReview: QaReview,
  _studioSession: StudioSession | null,
  occupied: OccupiedVideo[] = [],
): AddCheck {
  void _studioSession;
  if (pipelineVideo.status !== 'Packaged') {
    return { canAdd: false, reason: 'Video not Packaged in OS 06' };
  }
  if (qaReview.status !== 'Packaged') {
    return { canAdd: false, reason: 'QA not Packaged' };
  }
  const gates = qaReview.mandatoryGates;
  for (const key of ['privacy', 'safety', 'integrity', 'commercialPermissions'] as const) {
    if (gates[key].status !== 'Pass') {
      const label = GATE_LABEL[key];
      if (gates[key].status === 'Fail') {
        return { canAdd: false, reason: `Gate ${label} Fail blocks packaging` };
      }
      return { canAdd: false, reason: `Gate ${label} Fail blocks packaging` };
    }
  }
  const score = effectiveScore(qaReview);
  const qaMin = packageDraft.qaMin ?? qaReview.qaMin;
  if (score < qaMin) {
    return { canAdd: false, reason: `QA ${score} < min ${qaMin}` };
  }
  const alreadyHere = packageDraft.videos.some(
    (v) => v.videoId === pipelineVideo.videoId || v.pipelineVideoId === pipelineVideo.id,
  );
  if (alreadyHere) {
    return { canAdd: false, reason: 'Already in package' };
  }
  const taken = occupied.find(
    (o) =>
      (o.videoId === pipelineVideo.videoId || o.pipelineVideoId === pipelineVideo.id) &&
      LOCKED.includes(o.status) &&
      o.taskId === packageDraft.taskId &&
      o.licence === packageDraft.licence,
  );
  if (taken) {
    return { canAdd: false, reason: `Already packaged in ${taken.packageId}` };
  }
  return { canAdd: true, reason: '' };
}

export function scanPII(obj: unknown): { clean: boolean; hits: string[] } {
  const hits = new Set<string>();
  const walk = (value: unknown, path: string) => {
    if (value == null) return;
    if (Array.isArray(value)) {
      value.forEach((v, i) => walk(v, `${path}[${i}]`));
      return;
    }
    if (typeof value === 'object') {
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        const next = path ? `${path}.${k}` : k;
        if (PII_KEY.test(k)) hits.add(k);
        walk(v, next);
      }
      return;
    }
    if (typeof value === 'string') {
      if (EMAIL_RE.test(value)) hits.add('email');
      if (/legalName/i.test(path) || /displayName/i.test(path)) hits.add(path);
      if ((/phone/i.test(path) && PHONE_RE.test(value)) || (/tel/i.test(path) && PHONE_RE.test(value))) {
        hits.add('phone');
      }
    }
  };
  walk(obj, '');
  const blob = JSON.stringify(obj);
  if (/legalName/i.test(blob)) hits.add('legalName');
  if (/displayName/i.test(blob)) hits.add('displayName');
  if (/"phone"\s*:/i.test(blob) || /"telephone"\s*:/i.test(blob)) hits.add('phone');
  if (/"email"\s*:/i.test(blob) || EMAIL_RE.test(blob)) hits.add('email');
  if (/"address"\s*:/i.test(blob)) hits.add('address');
  return { clean: hits.size === 0, hits: [...hits] };
}

export type ValidateResult = { valid: boolean; failures: string[] };

export function validatePackage(
  packageDraft: DatasetPackage,
  videos: PackageVideo[],
  qaReviews: QaReview[],
  studioSessions: StudioSession[],
  occupied: OccupiedVideo[] = [],
  pipelineById: Record<string, PipelineVideo> = {},
): ValidateResult {
  const failures: string[] = [];
  if (!videos.length) failures.push('Package empty');
  const seen = new Set<string>();
  for (const v of videos) {
    if (seen.has(v.videoId)) failures.push(`Duplicate ${v.videoId}`);
    seen.add(v.videoId);
    if (v.taskId !== packageDraft.taskId || (packageDraft.licence && false)) {
      /* task checked below */
    }
    if (v.taskId && v.taskId !== packageDraft.taskId) {
      failures.push('Mixed task / licence');
    }
    const qa = qaReviews.find((r) => r.videoId === v.videoId || r.pipelineVideoId === v.pipelineVideoId);
    const pipe =
      pipelineById[v.pipelineVideoId] ||
      Object.values(pipelineById).find((p) => p.videoId === v.videoId);
    const session =
      studioSessions.find((s) => s.pipelineVideoId === v.pipelineVideoId) ||
      studioSessions.find((s) => s.metadataJson?.checksum === v.checksum);
    if (pipe && qa) {
      const check = canAddVideo(
        { ...packageDraft, videos: videos.filter((x) => x.videoId !== v.videoId) },
        pipe,
        qa,
        session || null,
        occupied.filter((o) => o.packageId !== packageDraft.packageId),
      );
      if (!check.canAdd) failures.push(`${v.videoId}: ${check.reason}`);
    } else if (!qa) {
      failures.push(`${v.videoId}: QA not Packaged`);
    }
    const expected = sessionChecksum(session || null);
    if (expected && v.checksum && expected !== v.checksum) {
      failures.push(`Checksum mismatch ${v.videoId}`);
    }
  }
  const licences = new Set(videos.map(() => packageDraft.licence));
  if (licences.size > 1) failures.push('Mixed task / licence');
  const taskIds = new Set(videos.map((v) => v.taskId).filter(Boolean));
  if (taskIds.size > 1) failures.push('Mixed task / licence');

  const manifest = buildManifest(packageDraft, videos, qaReviews);
  const pii = scanPII(manifest);
  if (!pii.clean) failures.push('PII leak detected - block seal');
  if (packageDraft.manifestJson && !scanPII(packageDraft.manifestJson).clean) {
    failures.push('PII leak detected - block seal');
  }

  return { valid: failures.length === 0, failures: [...new Set(failures)] };
}

export function buildManifest(
  packageDraft: Pick<
    DatasetPackage,
    | 'packageId'
    | 'taskId'
    | 'taskName'
    | 'licence'
    | 'licenceScope'
    | 'licenceVersion'
    | 'targetCount'
    | 'createdAt'
  >,
  videos: PackageVideo[],
  _qaReviews: QaReview[] = [],
): PackageManifest {
  void _qaReviews;
  const sorted = [...videos].sort((a, b) => a.videoId.localeCompare(b.videoId));
  const t = totalsFrom(sorted);
  const rows: ManifestVideo[] = sorted.map((v) => ({
    videoId: v.videoId,
    contributorCode: v.contributorCode,
    qaScore: v.qaScore,
    checksum: v.checksum,
    durationSec: v.durationSec,
    metadata: {
      durationSec: v.durationSec,
      fileSizeBytes: v.fileSizeBytes,
      version: v.version,
    },
  }));
  return {
    packageId: packageDraft.packageId,
    taskId: packageDraft.taskId,
    taskName: packageDraft.taskName,
    licence: packageDraft.licence,
    licenceScope: packageDraft.licenceScope,
    licenceVersion: packageDraft.licenceVersion,
    videoCount: t.videoCount,
    targetCount: packageDraft.targetCount,
    totalDurationSec: t.totalDurationSec,
    totalSizeBytes: t.totalSizeBytes,
    videos: rows,
    createdAt: packageDraft.createdAt,
  };
}

export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h) return `${h}h ${m}m ${r}s`;
  return `${m}m ${r}s`;
}

export function buildCertificate(
  packageDraft: Pick<DatasetPackage, 'packageId' | 'taskName' | 'buyerCompany' | 'licence' | 'licenceVersion' | 'licenceScope'>,
  manifest: PackageManifest,
  issuedAt = new Date().toISOString().slice(0, 10),
): string {
  return (
    `This dataset [${packageDraft.packageId}] — [${packageDraft.taskName}] — is licensed to ` +
    `[${packageDraft.buyerCompany || 'Buyer'}] under [${packageDraft.licence}] licence ` +
    `v[${packageDraft.licenceVersion}], scope: [${packageDraft.licenceScope}], ` +
    `videos: [${manifest.videoCount}], total duration: [${formatDuration(manifest.totalDurationSec)}], ` +
    `checksums verified, no PII, no redistribution unless licensed. Issued [${issuedAt}].`
  );
}

export function getCertificateForContributor(certificateText: string): string {
  return certificateText.replace(/\[[^[\]]*Ltd\]/gi, '[Buyer]').replace(/licensed to \[[^\]]+\]/i, 'licensed to [Buyer]');
}

export function getPackageForBuyer(
  pkg: DatasetPackage,
  actorId?: string,
): Omit<DatasetPackage, 'buyerId' | 'buyerCompany'> & { buyerId?: string; buyerCompany?: string } {
  const manifest = pkg.manifestJson ? scanPII(pkg.manifestJson).clean ? pkg.manifestJson : stripManifest(pkg.manifestJson) : null;
  const owner = !actorId || actorId === pkg.buyerId;
  return {
    id: pkg.id,
    packageId: pkg.packageId,
    packageName: pkg.packageName,
    taskId: pkg.taskId,
    taskName: pkg.taskName,
    licence: pkg.licence,
    licenceScope: pkg.licenceScope,
    licenceVersion: pkg.licenceVersion,
    videoCount: pkg.videoCount,
    targetCount: pkg.targetCount,
    totalDurationSec: pkg.totalDurationSec,
    totalSizeBytes: pkg.totalSizeBytes,
    qaMin: pkg.qaMin,
    manifestJson: manifest,
    certificateUrl: pkg.certificateUrl,
    certificateText: pkg.certificateText,
    status: pkg.status,
    createdAt: pkg.createdAt,
    updatedAt: pkg.updatedAt,
    videos: pkg.videos.map((v) => ({
      ...v,
    })),
    ...(owner ? { buyerId: pkg.buyerId, buyerCompany: pkg.buyerCompany } : {}),
  };
}

export function getPackageForContributor(pkg: DatasetPackage, contributorCode: string): DatasetPackage {
  const own = pkg.videos.filter((v) => v.contributorCode === contributorCode);
  const t = totalsFrom(own);
  return {
    ...pkg,
    buyerCompany: '[Buyer]',
    buyerId: '',
    videos: own,
    videoCount: t.videoCount,
    totalDurationSec: t.totalDurationSec,
    totalSizeBytes: t.totalSizeBytes,
    certificateText: getCertificateForContributor(pkg.certificateText),
  };
}

export function getPackageForAdmin(pkg: DatasetPackage): DatasetPackage {
  return pkg;
}

export function viewFor(pkg: DatasetPackage, role: 'buyer' | 'contributor' | 'admin', actorId = '') {
  if (role === 'buyer') return getPackageForBuyer(pkg, actorId);
  if (role === 'contributor') return getPackageForContributor(pkg, actorId);
  return getPackageForAdmin(pkg);
}

function stripManifest(m: PackageManifest): PackageManifest {
  return {
    ...m,
    videos: m.videos.map((v) => ({
      videoId: v.videoId,
      contributorCode: v.contributorCode,
      qaScore: v.qaScore,
      checksum: v.checksum,
      durationSec: v.durationSec,
      metadata: v.metadata,
    })),
  };
}

export { LOCKED };
