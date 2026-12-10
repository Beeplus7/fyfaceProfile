/** OS 07 DB — same supabase-js client as OS 04 / 05 / 06. No IndexedDB. */

import { supabase, isSupabaseConfigured } from '../supabase';
import { getPipeline, getTaskBriefs } from '../os04/db';
import type { Actor, PipelineVideo } from '../os04/schema';
import { listSessions } from '../os05/db';
import type { StudioSession } from '../os05/schema';
import { listReviews } from '../os06/db';
import type { QaReview } from '../os06/schema';
import {
  buildCertificate,
  buildManifest,
  canAddVideo,
  sessionChecksum,
  validatePackage,
  viewFor,
} from './packaging';
import type { DatasetPackage, OccupiedVideo, Os07Status, PackageVideo, PackagedQueueItem } from './schema';
import { totalsFrom } from './schema';
import {
  SEED_PACKAGED_VIDEOS,
  SEED_PACKAGES,
  pipelineId,
  qaId,
  seedPipelineVideo,
  seedQaReview,
  seedStudioSession,
  sessionId,
} from './seed';

const T_PKG = 'os07_dataset_packages';
const T_JOIN = 'os07_package_videos';
const T_VIDEO = 'os04_pipeline_videos';
const T_QA = 'os06_qa_reviews';
const T_SESS = 'os05_studio_sessions';

function mustClient() {
  if (!supabase || !isSupabaseConfigured) throw new Error('Supabase is not configured');
  return supabase;
}

function toPkgRow(p: DatasetPackage) {
  return {
    id: p.id,
    package_id: p.packageId,
    task_id: p.taskId,
    task_name: p.taskName,
    buyer_id: p.buyerId,
    buyer_company: p.buyerCompany,
    licence: p.licence,
    licence_scope: p.licenceScope,
    licence_version: p.licenceVersion,
    video_count: p.videoCount,
    target_count: p.targetCount,
    total_duration_sec: p.totalDurationSec,
    total_size_bytes: p.totalSizeBytes,
    manifest_json: p.manifestJson,
    certificate_url: p.certificateUrl,
    status: p.status,
    payload: p,
    created_at: p.createdAt,
    updated_at: p.updatedAt,
  };
}

function fromPkgRow(r: { payload?: DatasetPackage } & Record<string, unknown>): DatasetPackage {
  if (r.payload && r.payload.id) return r.payload;
  throw new Error('Package row missing payload');
}

function toJoinRow(v: PackageVideo, packageUuid: string) {
  return {
    id: v.id,
    package_id: packageUuid,
    pipeline_video_id: v.pipelineVideoId,
    video_id: v.videoId,
    contributor_code: v.contributorCode,
    qa_score: v.qaScore,
    checksum: v.checksum,
    added_at: v.addedAt,
  };
}

async function upsertPackage(p: DatasetPackage) {
  const db = mustClient();
  const { error } = await db.from(T_PKG).upsert(toPkgRow(p), { onConflict: 'id' });
  if (error) throw new Error(error.message);
}

async function replaceJoins(pkg: DatasetPackage) {
  const db = mustClient();
  const { error: delErr } = await db.from(T_JOIN).delete().eq('package_id', pkg.id);
  if (delErr) throw new Error(delErr.message);
  if (!pkg.videos.length) return;
  const { error } = await db.from(T_JOIN).upsert(
    pkg.videos.map((v) => toJoinRow(v, pkg.id)),
    { onConflict: 'id' },
  );
  if (error) throw new Error(error.message);
}

async function listPackageRows(): Promise<DatasetPackage[]> {
  const db = mustClient();
  const { data, error } = await db.from(T_PKG).select('payload, updated_at').order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []).map((row) => fromPkgRow(row as { payload: DatasetPackage }));
}

async function listJoinRows(): Promise<{ package_id: string; pipeline_video_id: string; video_id: string }[]> {
  const db = mustClient();
  const { data, error } = await db.from(T_JOIN).select('package_id, pipeline_video_id, video_id');
  if (error) throw new Error(error.message);
  return data || [];
}

function occupiedFrom(packages: DatasetPackage[]): OccupiedVideo[] {
  return packages.flatMap((p) =>
    p.videos.map((v) => ({
      videoId: v.videoId,
      pipelineVideoId: v.pipelineVideoId,
      packageId: p.packageId,
      status: p.status,
      taskId: p.taskId,
      licence: p.licence,
    })),
  );
}

function shortTask(name: string, taskId: string): string {
  const n = name.toLowerCase();
  if (n.includes('jollof') || taskId === 'TB-001') return 'Jollof';
  if (n.includes('brake') || taskId === 'TB-002') return 'Brake Pads';
  if (n.includes('ankara') || taskId === 'TB-003') return 'Ankara';
  return name;
}

export async function getPackagedVideos(
  actor: Actor = { role: 'admin', id: 'os07-ui' },
  taskId?: string,
): Promise<PackagedQueueItem[]> {
  const [pipeline, reviews, sessions] = await Promise.all([getPipeline(), listReviews(), listSessions()]);
  let videos = pipeline.filter((v) => v.status === 'Packaged');
  if (taskId) videos = videos.filter((v) => v.taskId === taskId);
  if (actor.role === 'contributor') {
    videos = videos.filter((v) => v.contributorId === actor.id || v.contributorCode === actor.id);
  }
  if (actor.role === 'buyer') {
    const briefs = await getTaskBriefs(actor.id);
    const ids = new Set(briefs.map((b) => b.id));
    if (ids.size) videos = videos.filter((v) => ids.has(v.taskId));
  }
  return videos.map((v) => {
    const qa =
      reviews.find((r) => r.pipelineVideoId === v.id || r.videoId === v.videoId) ||
      null;
    const sess =
      sessions.find((s) => s.pipelineVideoId === v.id) ||
      sessions.find((s) => s.id === qa?.studioSessionId) ||
      null;
    const gates = qa
      ? [
          { name: 'Privacy', pass: qa.mandatoryGates.privacy.status === 'Pass' },
          { name: 'Safety', pass: qa.mandatoryGates.safety.status === 'Pass' },
          { name: 'Integrity', pass: qa.mandatoryGates.integrity.status === 'Pass' },
          { name: 'Commercial', pass: qa.mandatoryGates.commercialPermissions.status === 'Pass' },
        ]
      : [
          { name: 'Privacy', pass: v.mandatoryGates.privacy === 'Pass' },
          { name: 'Safety', pass: v.mandatoryGates.safety === 'Pass' },
          { name: 'Integrity', pass: v.mandatoryGates.integrity === 'Pass' },
          { name: 'Commercial', pass: v.mandatoryGates.commercialPermissions === 'Pass' },
        ];
    const checksum = qa?.meta.checksum || sessionChecksum(sess) || String(v.metadataJson?.checksum || '');
    const durationSec = Number(sess?.metadataJson?.durationSec || v.metadataJson?.durationSec || 0);
    const fileSizeBytes = Number(sess?.metadataJson?.fileSizeBytes || v.metadataJson?.fileSizeBytes || 0);
    return {
      pipelineVideoId: v.id,
      videoId: v.videoId,
      taskId: v.taskId,
      taskName: shortTask(qa?.taskName || v.taskName, v.taskId),
      contributorCode: v.contributorCode,
      qaScore: qa ? qa.humanQa.score ?? qa.autoQa.total : v.qaScore || 0,
      version: String(v.metadataJson?.version || `v${v.version}`),
      fileSizeBytes,
      durationSec,
      checksum,
      status: 'Packaged',
      gates,
      piiFound: false,
    };
  });
}

export async function getPackages(
  actor: Actor = { role: 'admin', id: 'os07-ui' },
  status?: Os07Status,
  taskId?: string,
): Promise<ReturnType<typeof viewFor>[]> {
  let rows = await listPackageRows();
  if (status) rows = rows.filter((p) => p.status === status);
  if (taskId) rows = rows.filter((p) => p.taskId === taskId);
  if (actor.role === 'buyer') {
    rows = rows.filter((p) => !p.buyerId || p.buyerId === actor.id);
  }
  if (actor.role === 'contributor') {
    rows = rows.filter((p) => p.videos.some((v) => v.contributorCode === actor.id));
  }
  return rows.map((p) => viewFor(p, actor.role, actor.id));
}

export async function getPackage(id: string, actor: Actor): Promise<DatasetPackage | null> {
  const rows = await listPackageRows();
  const cur = rows.find((p) => p.id === id || p.packageId === id);
  if (!cur) return null;
  return viewFor(cur, actor.role, actor.id) as DatasetPackage;
}

export async function createPackage(
  draft: Partial<DatasetPackage> & Pick<DatasetPackage, 'packageName' | 'taskId' | 'licence'>,
  actor: Actor,
): Promise<DatasetPackage> {
  if (actor.role === 'contributor') throw new Error('Contributor cannot create packages');
  const existing = await listPackageRows();
  const n = existing.length + 1;
  const briefs = await getTaskBriefs();
  const brief = briefs.find((b) => b.id === draft.taskId);
  const now = new Date().toISOString();
  const pkg: DatasetPackage = {
    id: crypto.randomUUID(),
    packageId: draft.packageId || `PKG-${String(n).padStart(3, '0')}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`,
    packageName: draft.packageName.trim(),
    taskId: draft.taskId,
    taskName: draft.taskName || shortTask(brief?.taskName || '', draft.taskId),
    buyerId: draft.buyerId || (actor.role === 'buyer' ? actor.id : brief?.buyerId || ''),
    buyerCompany: draft.buyerCompany || brief?.buyerCompany || '— Awaiting buyer assignment —',
    licence: draft.licence,
    licenceScope: draft.licenceScope || brief?.licenceScope || 'AI training, worldwide, 5 years, no redistribution',
    licenceVersion: draft.licenceVersion || 'v1.2',
    videoCount: 0,
    targetCount: draft.targetCount || brief?.needVideos || 0,
    totalDurationSec: 0,
    totalSizeBytes: 0,
    qaMin: draft.qaMin || brief?.qaMin || 90,
    manifestJson: null,
    certificateUrl: '',
    certificateText: '',
    status: 'Draft',
    createdAt: now,
    updatedAt: now,
    videos: [],
  };
  await upsertPackage(pkg);
  return pkg;
}

async function context() {
  const [packages, pipeline, reviews, sessions] = await Promise.all([
    listPackageRows(),
    getPipeline(),
    listReviews(),
    listSessions(),
  ]);
  return { packages, pipeline, reviews, sessions, occupied: occupiedFrom(packages) };
}

export async function addVideoToPackage(packageId: string, pipelineVideoId: string, actor: Actor): Promise<DatasetPackage> {
  void actor;
  const ctx = await context();
  const pkg = ctx.packages.find((p) => p.id === packageId || p.packageId === packageId);
  if (!pkg) throw new Error(`Unknown package ${packageId}`);
  if (pkg.status === 'Sealed' || pkg.status === 'ReadyForDelivery' || pkg.status === 'Delivered') {
    throw new Error('Package is sealed — locked.');
  }
  const pipe =
    ctx.pipeline.find((v) => v.id === pipelineVideoId || v.videoId === pipelineVideoId) ||
    null;
  if (!pipe) throw new Error(`Unknown video ${pipelineVideoId}`);
  const qa = ctx.reviews.find((r) => r.pipelineVideoId === pipe.id || r.videoId === pipe.videoId);
  if (!qa) throw new Error('QA not Packaged');
  const sess = ctx.sessions.find((s) => s.pipelineVideoId === pipe.id) || null;
  const check = canAddVideo(pkg, pipe, qa, sess, ctx.occupied);
  if (!check.canAdd) throw new Error(check.reason);
  const join: PackageVideo = {
    id: crypto.randomUUID(),
    packageId: pkg.id,
    pipelineVideoId: pipe.id,
    videoId: pipe.videoId,
    contributorCode: pipe.contributorCode,
    qaScore: qa.humanQa.score ?? qa.autoQa.total,
    checksum: sessionChecksum(sess) || qa.meta.checksum || String(pipe.metadataJson?.checksum || ''),
    durationSec: Number(sess?.metadataJson?.durationSec || pipe.metadataJson?.durationSec || 0),
    fileSizeBytes: Number(sess?.metadataJson?.fileSizeBytes || pipe.metadataJson?.fileSizeBytes || 0),
    version: String(pipe.metadataJson?.version || `v${pipe.version}`),
    taskId: pipe.taskId,
    taskName: shortTask(pipe.taskName, pipe.taskId),
    addedAt: new Date().toISOString(),
  };
  const videos = [...pkg.videos, join];
  const t = totalsFrom(videos);
  const next: DatasetPackage = { ...pkg, videos, ...t, updatedAt: new Date().toISOString() };
  await upsertPackage(next);
  const db = mustClient();
  const { error } = await db.from(T_JOIN).upsert(toJoinRow(join, pkg.id), { onConflict: 'id' });
  if (error) throw new Error(error.message);
  return next;
}

export async function removeVideoFromPackage(packageId: string, videoId: string, actor: Actor): Promise<DatasetPackage> {
  void actor;
  const pkg = (await listPackageRows()).find((p) => p.id === packageId || p.packageId === packageId);
  if (!pkg) throw new Error(`Unknown package ${packageId}`);
  if (pkg.status === 'Sealed' || pkg.status === 'ReadyForDelivery' || pkg.status === 'Delivered') {
    throw new Error('Package is sealed — locked.');
  }
  const videos = pkg.videos.filter((v) => v.videoId !== videoId && v.pipelineVideoId !== videoId);
  const t = totalsFrom(videos);
  const next: DatasetPackage = { ...pkg, videos, ...t, updatedAt: new Date().toISOString() };
  await upsertPackage(next);
  await replaceJoins(next);
  return next;
}

export async function validatePackageInDb(packageId: string, actor: Actor): Promise<{ valid: boolean; failures: string[]; package: DatasetPackage }> {
  void actor;
  const ctx = await context();
  const pkg = ctx.packages.find((p) => p.id === packageId || p.packageId === packageId);
  if (!pkg) throw new Error(`Unknown package ${packageId}`);
  const pipeMap = Object.fromEntries(ctx.pipeline.map((v) => [v.id, v]));
  const result = validatePackage(pkg, pkg.videos, ctx.reviews, ctx.sessions, ctx.occupied, pipeMap);
  if (result.valid && pkg.status === 'Draft') {
    const next: DatasetPackage = { ...pkg, status: 'Validating', updatedAt: new Date().toISOString() };
    await upsertPackage(next);
    return { valid: true, failures: [], package: next };
  }
  return { valid: result.valid, failures: result.failures, package: pkg };
}

export async function sealPackage(packageId: string, actor: Actor): Promise<DatasetPackage> {
  void actor;
  const ctx = await context();
  const pkg = ctx.packages.find((p) => p.id === packageId || p.packageId === packageId);
  if (!pkg) throw new Error(`Unknown package ${packageId}`);
  const pipeMap = Object.fromEntries(ctx.pipeline.map((v) => [v.id, v]));
  const result = validatePackage(pkg, pkg.videos, ctx.reviews, ctx.sessions, ctx.occupied, pipeMap);
  if (!result.valid) throw new Error(result.failures.join('; ') || 'Package is not valid');
  const manifest = buildManifest(pkg, pkg.videos, ctx.reviews);
  const certificateText = buildCertificate(pkg, manifest);
  const next: DatasetPackage = {
    ...pkg,
    status: 'Sealed',
    manifestJson: manifest,
    certificateText,
    certificateUrl: `cert-${pkg.packageId}`,
    ...totalsFrom(pkg.videos),
    updatedAt: new Date().toISOString(),
  };
  await upsertPackage(next);
  return next;
}

export async function markReadyForDelivery(packageId: string, actor: Actor): Promise<DatasetPackage> {
  void actor;
  const pkg = (await listPackageRows()).find((p) => p.id === packageId || p.packageId === packageId);
  if (!pkg) throw new Error(`Unknown package ${packageId}`);
  if (pkg.status !== 'Sealed') throw new Error('Only a Sealed package can be marked Ready for Delivery');
  const next: DatasetPackage = { ...pkg, status: 'ReadyForDelivery', updatedAt: new Date().toISOString() };
  await upsertPackage(next);
  return next;
}

async function batchUpsert(table: string, rows: Record<string, unknown>[]) {
  const db = mustClient();
  const chunk = 40;
  for (let i = 0; i < rows.length; i += chunk) {
    const slice = rows.slice(i, i + chunk);
    const { error } = await db.from(table).upsert(slice, { onConflict: 'id' });
    if (error) throw new Error(error.message);
  }
}

export async function seedIfEmpty(): Promise<{ seeded: boolean; packages: number; videos: number }> {
  const db = mustClient();
  const { count, error } = await db.from(T_PKG).select('id', { count: 'exact', head: true });
  if (error) throw new Error(error.message);
  if ((count || 0) > 0) return { seeded: false, packages: count || 0, videos: 0 };

  const pipes = SEED_PACKAGED_VIDEOS.map(seedPipelineVideo);
  const qas = SEED_PACKAGED_VIDEOS.map(seedQaReview);
  const sess = SEED_PACKAGED_VIDEOS.map(seedStudioSession);

  await batchUpsert(
    T_VIDEO,
    pipes.map((v) => ({
      id: v.id,
      payload: v,
      video_id: v.videoId,
      task_id: v.taskId,
      contributor_id: v.contributorId,
      status: v.status,
      updated_at: v.updatedAt,
    })),
  );
  await batchUpsert(
    T_QA,
    qas.map((r) => ({
      id: r.id,
      pipeline_video_id: r.pipelineVideoId,
      video_id: r.videoId,
      task_id: r.taskId,
      task_name: r.taskName,
      contributor_id: r.contributorId,
      contributor_code: r.contributorCode,
      studio_session_id: r.studioSessionId || null,
      auto_qa: r.autoQa,
      qa_min: r.qaMin,
      mandatory_gates: r.mandatoryGates,
      human_qa: r.humanQa,
      buyer_decision: r.buyerDecision,
      status: r.status,
      version: r.version,
      payload: r,
      updated_at: r.updatedAt,
      created_at: r.createdAt,
    })),
  );
  await batchUpsert(
    T_SESS,
    sess.map((s) => ({
      id: s.id,
      task_id: s.taskId,
      pipeline_video_id: s.pipelineVideoId || null,
      contributor_id: s.contributorId,
      contributor_code: s.contributorCode,
      brief_snapshot: s.briefSnapshot,
      original_file_url: s.originalFileUrl || null,
      edited_file_url: s.editedFileUrl || null,
      original_checksum: s.originalChecksum || null,
      edited_checksum: s.editedChecksum || null,
      version: s.version,
      steps: s.steps,
      checks: s.checks,
      metadata_json: s.metadataJson,
      upload_progress: s.uploadProgress,
      upload_status: s.uploadStatus,
      status: s.status,
      reshoot_todo: s.reshootTodo || null,
      payload: s,
      updated_at: s.updatedAt,
    })),
  );
  for (const p of SEED_PACKAGES) {
    await upsertPackage(p);
    await replaceJoins(p);
  }
  void pipelineId;
  void qaId;
  void sessionId;
  return { seeded: true, packages: SEED_PACKAGES.length, videos: SEED_PACKAGED_VIDEOS.length };
}

export { viewFor, getPackageForBuyer, getPackageForContributor, getPackageForAdmin, scanPII, canAddVideo, validatePackage, buildManifest, buildCertificate } from './packaging';
export type { DatasetPackage, PackagedQueueItem };
