/** Pure studio functions. No UI, no DB. */

import type { Resolution } from '../os04/schema';
import { loadStudioSession } from './fromBrief';
import {
  DEFAULT_DURATION_MAX,
  DEFAULT_DURATION_MIN,
  type DetectedSpec,
  type FileInfo,
  type StudioMetadata,
  type StudioSession,
} from './schema';

export { loadStudioSession };

const RES_RANK: Record<Resolution, number> = { '720p': 720, '1080p': 1080, '4K': 2160 };

function resRank(r: string): number {
  return RES_RANK[r as Resolution] ?? 0;
}

export function checkSpec(session: StudioSession, detected: DetectedSpec): { pass: boolean; failures: string[] } {
  const spec = session.briefSnapshot.techSpec;
  const failures: string[] = [];
  if (resRank(detected.resolution) < resRank(spec.resolution)) {
    failures.push(`Resolution ${detected.resolution} < required ${spec.resolution}`);
  }
  if (detected.fps < spec.fps) {
    failures.push(`FPS ${detected.fps} < required ${spec.fps}`);
  }
  const want = spec.codec;
  const got = detected.codec;
  const either = /either/i.test(want);
  const h26x = /H\.264|H\.265/i.test(got);
  if (either ? !h26x && got !== want : got !== want) {
    failures.push(`Codec ${got} does not match required ${want}`);
  }
  const mountWant = spec.mount.toLowerCase();
  const mountGot = detected.mount.toLowerCase();
  if (mountWant !== 'either' && mountWant !== 'both' && !mountGot.includes(mountWant.replace('-mount', ''))) {
    failures.push(`Mount ${detected.mount} does not match required ${spec.mount}`);
  }
  if (detected.durationSec < DEFAULT_DURATION_MIN || detected.durationSec > DEFAULT_DURATION_MAX) {
    failures.push(`Duration ${detected.durationSec}s outside ${DEFAULT_DURATION_MIN}-${DEFAULT_DURATION_MAX}s`);
  }
  return { pass: failures.length === 0, failures };
}

export function validateSteps(session: StudioSession): { pass: boolean; missing: string[] } {
  const want = session.briefSnapshot.steps;
  const have = session.steps;
  const missing: string[] = [];
  if (have.length !== want.length) {
    for (const title of want) {
      if (!have.some((s) => s.title === title)) missing.push(title);
    }
    if (!missing.length) missing.push(`Expected ${want.length} steps, got ${have.length}`);
  }
  const ordered = [...have].sort((a, b) => a.stepNo - b.stepNo);
  for (let i = 0; i < ordered.length; i++) {
    const s = ordered[i];
    if (!(s.startSec < s.endSec)) missing.push(s.title || `Step ${s.stepNo}`);
    if (i > 0) {
      const gap = s.startSec - ordered[i - 1].endSec;
      if (gap > 10) missing.push(`Gap before ${s.title}`);
    }
  }
  return { pass: missing.length === 0 && have.length === want.length, missing };
}

export function validateChecks(session: StudioSession): { canUpload: boolean; blockers: string[] } {
  const c = session.checks;
  const blockers: string[] = [];
  if (c.privacy === 'Fail') blockers.push('Privacy Fail blocks upload');
  if (c.safety === 'Fail') blockers.push('Safety Fail blocks upload');
  if (c.framing === 'Fail' || c.handsVisible === false) blockers.push('Hands / tool not visible');
  if (c.privacy === 'Pending' || c.safety === 'Pending') blockers.push('Complete Privacy + Safety checks first');
  return { canUpload: blockers.length === 0, blockers };
}

export function buildMetadata(session: StudioSession, fileInfo: FileInfo): StudioMetadata {
  const snap = session.briefSnapshot;
  return {
    taskId: session.taskId,
    contributorCode: session.contributorCode,
    equipment: {
      mount: snap.techSpec.mount,
      resolution: snap.techSpec.resolution,
      fps: snap.techSpec.fps,
      codec: snap.techSpec.codec,
    },
    environment: snap.environment,
    timestamps: {
      recordedAt: session.metadataJson.timestamps.recordedAt || session.createdAt,
      uploadedAt: new Date().toISOString(),
    },
    durationSec: fileInfo.durationSec ?? session.metadataJson.durationSec,
    codec: (fileInfo.codec as StudioMetadata['codec']) || snap.techSpec.codec,
    fileSizeBytes: fileInfo.fileSizeBytes,
    checksum: fileInfo.checksum,
  };
}

const PII_KEYS = /legalName|displayName|phone|email|address|face/i;

function stripPii<T>(value: T): T {
  if (Array.isArray(value)) return value.map((v) => stripPii(v)) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (PII_KEYS.test(k)) continue;
      if (typeof v === 'string' && /@/.test(v) && /email/i.test(k)) continue;
      out[k] = stripPii(v);
    }
    return out as T;
  }
  return value;
}

export function getSessionForBuyer(session: StudioSession) {
  return stripPii({
    id: session.id,
    taskId: session.taskId,
    contributorCode: session.contributorCode,
    briefSnapshot: { taskName: session.briefSnapshot.taskName },
    version: session.version,
    status: session.status,
    checks: session.checks,
    metadataJson: stripPii(session.metadataJson),
    uploadStatus: session.uploadStatus,
  });
}

export function getSessionForContributor(session: StudioSession): StudioSession {
  return { ...session };
}

export function getSessionForAdmin(session: StudioSession): StudioSession {
  return { ...session };
}

export function viewFor(session: StudioSession, role: 'buyer' | 'contributor' | 'admin') {
  if (role === 'buyer') return getSessionForBuyer(session);
  if (role === 'contributor') return getSessionForContributor(session);
  return getSessionForAdmin(session);
}

export function trimVideo(session: StudioSession, newStartSec: number, newEndSec: number): StudioSession {
  const oldStart = session.steps[0]?.startSec ?? 0;
  const oldEnd = session.steps[session.steps.length - 1]?.endSec ?? Math.max(newEndSec, 1);
  const oldDur = Math.max(1, oldEnd - oldStart);
  const newDur = Math.max(1, newEndSec - newStartSec);
  const scale = newDur / oldDur;
  const token = session.id.slice(0, 8);
  return {
    ...session,
    editedFileUrl: `os05://edited/${session.id}/${token}-${newStartSec}-${newEndSec}`,
    originalFileUrl: session.originalFileUrl,
    version: session.version,
    steps: session.steps.map((s) => ({
      ...s,
      startSec: newStartSec + (s.startSec - oldStart) * scale,
      endSec: newStartSec + (s.endSec - oldStart) * scale,
    })),
    updatedAt: new Date().toISOString(),
  };
}
