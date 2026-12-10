/** OS 05 DB — same supabase-js client as OS 04. No IndexedDB. */

import { supabase, isSupabaseConfigured } from '../supabase';
import { getContributorTags, getPipeline, getTaskBriefs } from '../os04/db';
import type { Os04Contributor, PipelineVideo, TaskBrief } from '../os04/schema';
import { SEED_BRIEFS, SEED_CONTRIBUTORS, SEED_VIDEOS } from '../os04/seed';
import { loadStudioSession } from './fromBrief';
import {
  type Actor,
  type FileInfo,
  type Os05Status,
  type StudioSession,
} from './schema';
import { buildMetadata, getSessionForBuyer, validateChecks, viewFor } from './studio';
import { sha256Hex, uploadFile, verifyIntegrity } from './upload';

const T = 'os05_studio_sessions';
const T_VIDEO = 'os04_pipeline_videos';

function mustClient() {
  if (!supabase || !isSupabaseConfigured) throw new Error('Supabase is not configured');
  return supabase;
}

function toRow(s: StudioSession) {
  return {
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
  };
}

function fromRow(r: { payload?: StudioSession } & Record<string, unknown>): StudioSession {
  if (r.payload && r.payload.id) return r.payload;
  throw new Error('Studio session row missing payload');
}

async function upsertSession(s: StudioSession) {
  const db = mustClient();
  const { error } = await db.from(T).upsert(toRow(s), { onConflict: 'id' });
  if (error) throw new Error(error.message);
}

export async function listSessions(): Promise<StudioSession[]> {
  const db = mustClient();
  const { data, error } = await db.from(T).select('payload, updated_at').order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []).map((r) => fromRow(r as { payload: StudioSession }));
}

export async function getStudioSession(
  taskId: string,
  contributorId: string,
  actor: Actor = { role: 'contributor', id: contributorId },
): Promise<StudioSession | ReturnType<typeof getSessionForBuyer> | null> {
  const rows = (await listSessions()).filter((s) => s.taskId === taskId && (s.contributorId === contributorId || s.contributorCode === contributorId));
  const latest = rows.sort((a, b) => b.version - a.version || (a.updatedAt < b.updatedAt ? 1 : -1))[0];
  if (!latest) return null;
  if (actor.role === 'contributor' && actor.id !== latest.contributorId && actor.id !== latest.contributorCode) {
    throw new Error('Contributor may only read own session');
  }
  return viewFor(latest, actor.role);
}

export async function getSessionsForPipeline(taskId: string): Promise<StudioSession[]> {
  const rows = await listSessions();
  return rows.filter((s) => s.taskId === taskId).sort((a, b) => b.version - a.version);
}

export async function createStudioSession(
  brief: TaskBrief,
  contributor: Pick<Os04Contributor, 'id' | 'contributorCode'>,
  pipelineVideo?: PipelineVideo | null,
): Promise<StudioSession> {
  const existing = (await listSessions()).filter(
    (s) => s.taskId === brief.id && s.contributorId === contributor.id && !pipelineVideo?.reshootTodo,
  );
  if (existing.length && !pipelineVideo?.reshootTodo) {
    return existing.sort((a, b) => b.version - a.version)[0];
  }
  const draft = loadStudioSession(brief, contributor, pipelineVideo);
  draft.updatedAt = new Date().toISOString();
  await upsertSession(draft);
  return draft;
}

export async function updateStudioSession(id: string, patch: Partial<StudioSession>, actor: Actor): Promise<StudioSession> {
  const rows = await listSessions();
  const cur = rows.find((s) => s.id === id);
  if (!cur) throw new Error(`Unknown session ${id}`);
  if (actor.role === 'contributor' && actor.id !== cur.contributorId && actor.id !== cur.contributorCode) {
    throw new Error('Contributor may only update own session');
  }
  const next: StudioSession = { ...cur, ...patch, id: cur.id, updatedAt: new Date().toISOString() };
  if (next.status === 'Uploaded' && cur.status !== 'Uploaded') {
    const gate = validateChecks(next);
    if (!gate.canUpload) throw new Error(gate.blockers.join('; '));
  }
  await upsertSession(next);
  return next;
}

async function patchPipelineUploaded(session: StudioSession) {
  if (!session.pipelineVideoId) return;
  const db = mustClient();
  const videos = await getPipeline();
  const video = videos.find((v) => v.id === session.pipelineVideoId || v.videoId === session.pipelineVideoId);
  if (!video) return;
  const fileUrl = session.editedFileUrl || session.originalFileUrl;
  const next: PipelineVideo = {
    ...video,
    status: 'Uploaded',
    fileUrl,
    metadataJson: { ...video.metadataJson, ...session.metadataJson },
    version: session.version,
    updatedAt: new Date().toISOString(),
  };
  const { error } = await db.from(T_VIDEO).upsert(
    {
      id: next.id,
      payload: next,
      video_id: next.videoId,
      task_id: next.taskId,
      contributor_id: next.contributorId,
      status: next.status,
      updated_at: next.updatedAt,
    },
    { onConflict: 'id' },
  );
  if (error) throw new Error(error.message);
}

export async function completeUpload(sessionId: string, fileInfo: FileInfo, file?: Blob | Uint8Array): Promise<StudioSession> {
  const rows = await listSessions();
  const cur = rows.find((s) => s.id === sessionId);
  if (!cur) throw new Error(`Unknown session ${sessionId}`);
  const expected = cur.originalChecksum;
  let ok = expected ? fileInfo.checksum === expected : Boolean(fileInfo.checksum);
  if (file && expected) ok = ok && (await verifyIntegrity(file, expected));
  if (!ok) {
    const failed: StudioSession = {
      ...cur,
      uploadStatus: 'Failed',
      status: 'Uploading',
      updatedAt: new Date().toISOString(),
    };
    await upsertSession(failed);
    return failed;
  }
  const meta = buildMetadata(cur, fileInfo);
  const uploaded: StudioSession = {
    ...cur,
    originalFileUrl: cur.originalFileUrl || fileInfo.fileUrl,
    originalChecksum: cur.originalChecksum || fileInfo.checksum,
    metadataJson: meta,
    uploadProgress: 100,
    uploadStatus: 'Complete',
    status: 'Uploaded',
    updatedAt: new Date().toISOString(),
  };
  await upsertSession(uploaded);
  await patchPipelineUploaded(uploaded);
  try {
    const { createQAReviewFromUpload } = await import('../os06/db');
    await createQAReviewFromUpload(uploaded);
  } catch (e) {
    /* OS 06 may not be applied yet — studio upload still succeeds */
    void e;
  }
  return uploaded;
}

export async function deleteStudioSession(id: string) {
  const db = mustClient();
  const { error } = await db.from(T).delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function persistProgress(id: string, pct: number, status: StudioSession['uploadStatus'] = 'Uploading') {
  const rows = await listSessions();
  const cur = rows.find((s) => s.id === id);
  if (!cur) return;
  await upsertSession({ ...cur, uploadProgress: pct, uploadStatus: status, status: pct >= 100 ? cur.status : 'Uploading', updatedAt: new Date().toISOString() });
}

export async function runUpload(
  session: StudioSession,
  file: Blob | Uint8Array,
  opts?: { tamper?: boolean },
): Promise<StudioSession> {
  const bytes = file instanceof Uint8Array ? file : new Uint8Array(await file.arrayBuffer());
  const checksum = await sha256Hex(bytes);
  const withOriginal: StudioSession = {
    ...session,
    originalChecksum: session.originalChecksum || checksum,
    originalFileUrl: session.originalFileUrl || `os05://original/${session.id}/${checksum}`,
    uploadStatus: 'Uploading',
    status: 'Uploading',
    updatedAt: new Date().toISOString(),
  };
  await upsertSession(withOriginal);
  const result = await uploadFile(withOriginal, bytes, (pct) => persistProgress(withOriginal.id, pct, 'Uploading'), {
    tamper: opts?.tamper,
    expectedChecksum: withOriginal.originalChecksum,
  });
  if (!result.ok) {
    const paused = (await listSessions()).find((s) => s.id === session.id);
    return paused || withOriginal;
  }
  return completeUpload(withOriginal.id, {
    fileUrl: result.fileUrl,
    checksum: opts?.tamper ? result.checksum : withOriginal.originalChecksum,
    fileSizeBytes: bytes.byteLength,
  }, opts?.tamper ? bytes : undefined);
}

function seedDraft(
  brief: TaskBrief,
  contrib: Os04Contributor,
  video: PipelineVideo | undefined,
  patch: Partial<StudioSession>,
): StudioSession {
  const s = loadStudioSession(brief, contrib, video);
  return { ...s, ...patch, id: patch.id || s.id, briefSnapshot: s.briefSnapshot };
}

export async function seedIfEmpty(): Promise<{ seeded: boolean; sessions: number }> {
  const db = mustClient();
  const { data, error } = await db.from(T).select('id');
  if (error) throw new Error(error.message);
  const ids = new Set((data || []).map((r: { id: string }) => r.id));
  const haveSeeds = ['os05-seed-capturing', 'os05-seed-reviewing', 'os05-seed-uploaded'].every((id) => ids.has(id));
  if (haveSeeds) return { seeded: false, sessions: ids.size };

  const b1 = SEED_BRIEFS.find((b) => b.id === 'TB-001')!;
  const b2 = SEED_BRIEFS.find((b) => b.id === 'TB-002')!;
  const b3 = SEED_BRIEFS.find((b) => b.id === 'TB-003')!;
  const c1 = SEED_CONTRIBUTORS.find((c) => c.contributorCode === 'MF-0001')!;
  const c2 = SEED_CONTRIBUTORS.find((c) => c.contributorCode === 'MF-0002')!;
  const c3 = SEED_CONTRIBUTORS.find((c) => c.contributorCode === 'MF-0003')!;
  const livePipe = await getPipeline();
  const v3 =
    livePipe.find((v) => v.taskId === 'TB-003' && v.contributorCode === 'MF-0003') ||
    SEED_VIDEOS.find((v) => v.taskId === 'TB-003' && v.contributorCode === 'MF-0003');

  const capturing = seedDraft(b1, c1, undefined, {
    id: 'os05-seed-capturing',
    status: 'Capturing',
    uploadProgress: 0,
    uploadStatus: 'NotStarted',
    contributorCode: 'MF-0001',
  });
  const reviewing = seedDraft(b2, c2, undefined, {
    id: 'os05-seed-reviewing',
    status: 'Reviewing',
    uploadProgress: 0,
    uploadStatus: 'NotStarted',
    contributorCode: 'MF-0002',
  });
  const uploaded = seedDraft(b3, c3, v3, {
    id: 'os05-seed-uploaded',
    status: 'Uploaded',
    uploadProgress: 100,
    uploadStatus: 'Complete',
    contributorCode: 'MF-0003',
    pipelineVideoId: v3?.id || '',
    originalFileUrl: 'os05://original/os05-seed-uploaded/seed',
    originalChecksum: 'seed',
  });
  if (!ids.has(capturing.id)) await upsertSession(capturing);
  if (!ids.has(reviewing.id)) await upsertSession(reviewing);
  if (!ids.has(uploaded.id)) {
    await upsertSession(uploaded);
    if (v3) await patchPipelineUploaded(uploaded);
  }
  return { seeded: true, sessions: ids.size + [capturing, reviewing, uploaded].filter((s) => !ids.has(s.id)).length };
}

export { getTaskBriefs, getContributorTags, getPipeline, getSessionForBuyer, viewFor };
