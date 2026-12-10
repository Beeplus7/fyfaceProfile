/** OS 06 DB — same supabase-js client as OS 04 / OS 05. No IndexedDB. */

import { supabase, isSupabaseConfigured } from '../supabase';
import { getContributorTags, getPipeline, getTaskBriefs } from '../os04/db';
import type { Actor, PipelineVideo, TaskBrief } from '../os04/schema';
import { createStudioSession } from '../os05/db';
import type { StudioSession } from '../os05/schema';
import {
  advanceToBuyerQA,
  applyBuyerDecision,
  applyHumanQA,
  checkGates,
  draftFromUpload,
  getReviewForBuyer,
  type HumanInput,
  viewFor,
} from './qa';
import { SEED_REVIEWS } from './seed';
import type { Os06Status, QaReview } from './schema';

const T = 'os06_qa_reviews';
const T_VIDEO = 'os04_pipeline_videos';

function mustClient() {
  if (!supabase || !isSupabaseConfigured) throw new Error('Supabase is not configured');
  return supabase;
}

function toRow(r: QaReview) {
  return {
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
  };
}

function fromRow(r: { payload?: QaReview } & Record<string, unknown>): QaReview {
  if (r.payload && r.payload.id) return r.payload;
  throw new Error('QA review row missing payload');
}

async function upsertReview(r: QaReview) {
  const db = mustClient();
  const { error } = await db.from(T).upsert(toRow(r), { onConflict: 'id' });
  if (error) throw new Error(error.message);
}

export async function listReviews(): Promise<QaReview[]> {
  const db = mustClient();
  const { data, error } = await db.from(T).select('payload, updated_at').order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []).map((row) => fromRow(row as { payload: QaReview }));
}

export type QueueCounts = {
  qa: number;
  auto: number;
  human: number;
  buyer: number;
  packaged: number;
  reshoot: number;
  rejected: number;
};

export async function getQAQueue(
  actor: Actor = { role: 'admin', id: 'os06-ui' },
  status?: Os06Status,
): Promise<{ reviews: ReturnType<typeof viewFor>[]; counts: QueueCounts; raw: QaReview[] }> {
  await ensureReviewsForUploaded();
  let rows = await listReviews();
  if (actor.role === 'contributor') {
    rows = rows.filter((r) => r.contributorId === actor.id || r.contributorCode === actor.id);
  }
  if (actor.role === 'buyer') {
    const briefs = await getTaskBriefs(actor.id);
    const ids = new Set(briefs.map((b) => b.id));
    if (ids.size) rows = rows.filter((r) => ids.has(r.taskId));
  }
  if (status) rows = rows.filter((r) => r.status === status);
  rows.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  const inQa = rows.filter((r) => r.status === 'AutoQA' || r.status === 'HumanQA' || r.status === 'BuyerQA');
  const counts: QueueCounts = {
    qa: inQa.length,
    auto: rows.filter((r) => r.status === 'AutoQA').length,
    human: rows.filter((r) => r.status === 'HumanQA').length,
    buyer: rows.filter((r) => r.status === 'BuyerQA').length,
    packaged: rows.filter((r) => r.status === 'Packaged').length,
    reshoot: rows.filter((r) => r.status === 'Reshoot').length,
    rejected: rows.filter((r) => r.status === 'Rejected').length,
  };
  return { reviews: rows.map((r) => viewFor(r, actor.role)), counts, raw: rows };
}

export async function getReview(id: string, actor: Actor) {
  const rows = await listReviews();
  const cur = rows.find((r) => r.id === id || r.videoId === id || r.pipelineVideoId === id);
  if (!cur) return null;
  if (actor.role === 'contributor' && actor.id !== cur.contributorId && actor.id !== cur.contributorCode) {
    throw new Error('Contributor may only read own review');
  }
  return viewFor(cur, actor.role);
}

export async function createQAReview(
  pipelineVideo: PipelineVideo,
  studioSession: StudioSession | null,
  brief: Pick<TaskBrief, 'id' | 'taskName' | 'qaMin' | 'techSpec' | 'steps'>,
): Promise<QaReview> {
  const existing = (await listReviews()).find((r) => r.pipelineVideoId === pipelineVideo.id);
  if (existing) return existing;
  const draft = draftFromUpload(pipelineVideo, studioSession, brief);
  await upsertReview(draft);
  await patchPipeline(pipelineVideo.id, { status: 'AutoQA' });
  return draft;
}

/** Called from OS 05 completeUpload via dynamic import. */
export async function createQAReviewFromUpload(session: StudioSession): Promise<QaReview | null> {
  if (session.status !== 'Uploaded') return null;
  const briefs = await getTaskBriefs();
  const brief = briefs.find((b) => b.id === session.taskId);
  const videos = await getPipeline();
  const video =
    videos.find((v) => v.id === session.pipelineVideoId || v.videoId === session.pipelineVideoId) ||
    videos.find((v) => v.taskId === session.taskId && v.contributorCode === session.contributorCode);
  if (!brief || !video) return null;
  return createQAReview(video, session, brief);
}

export async function ensureReviewsForUploaded(): Promise<number> {
  const videos = await getPipeline();
  const uploaded = videos.filter((v) => v.status === 'Uploaded' || v.status === 'AutoQA');
  if (!uploaded.length) return 0;
  const existing = await listReviews();
  const have = new Set(existing.map((r) => r.pipelineVideoId));
  const briefs = await getTaskBriefs();
  let n = 0;
  for (const v of uploaded) {
    if (have.has(v.id)) continue;
    const brief = briefs.find((b) => b.id === v.taskId);
    if (!brief) continue;
    await createQAReview(v, null, brief);
    n += 1;
  }
  return n;
}

export async function updateQAReview(id: string, patch: Partial<QaReview>, actor: Actor): Promise<QaReview> {
  const rows = await listReviews();
  const cur = rows.find((r) => r.id === id);
  if (!cur) throw new Error(`Unknown review ${id}`);
  if (actor.role === 'contributor' && actor.id !== cur.contributorId && actor.id !== cur.contributorCode) {
    throw new Error('Contributor may only update own review');
  }
  const next: QaReview = { ...cur, ...patch, id: cur.id, updatedAt: new Date().toISOString() };
  if (patch.status === 'Packaged' && cur.status !== 'Packaged') {
    const g = checkGates(next);
    if (!g.canAccept) throw new Error('Blocked by gates / score');
  }
  await upsertReview(next);
  return next;
}

export async function saveHumanQA(id: string, humanInput: HumanInput, actor: Actor): Promise<QaReview> {
  const rows = await listReviews();
  const cur = rows.find((r) => r.id === id);
  if (!cur) throw new Error(`Unknown review ${id}`);
  const briefs = await getTaskBriefs();
  const brief = briefs.find((b) => b.id === cur.taskId);
  const next = applyHumanQA(cur, humanInput, brief);
  await upsertReview(next);
  if (next.status === 'HumanQA' || next.status === 'BuyerQA') {
    await patchPipeline(next.pipelineVideoId, { status: next.status });
  }
  void actor;
  return next;
}

export async function sendToBuyerQA(id: string, actor: Actor): Promise<QaReview> {
  const rows = await listReviews();
  const cur = rows.find((r) => r.id === id);
  if (!cur) throw new Error(`Unknown review ${id}`);
  const briefs = await getTaskBriefs();
  const brief = briefs.find((b) => b.id === cur.taskId);
  const next = advanceToBuyerQA(cur, brief);
  await upsertReview(next);
  await patchPipeline(next.pipelineVideoId, { status: 'BuyerQA' });
  void actor;
  return next;
}

export async function applyDecision(
  reviewId: string,
  decision: 'Accept' | 'Reject' | 'Reshoot',
  reason: string,
  actor: Actor,
): Promise<{ review: QaReview; pipelineId: string }> {
  const rows = await listReviews();
  const cur = rows.find((r) => r.id === reviewId);
  if (!cur) throw new Error(`Unknown review ${reviewId}`);
  if (actor.role === 'contributor') throw new Error('Contributor cannot decide BuyerQA');
  const { qaReview, pipelinePatch } = applyBuyerDecision(cur, decision, reason);
  await upsertReview(qaReview);
  await patchPipeline(pipelinePatch.id, {
    status: pipelinePatch.status,
    buyerDecision: pipelinePatch.buyerDecision,
    rejectReason: pipelinePatch.rejectReason,
    reshootTodo: pipelinePatch.reshootTodo,
    version: pipelinePatch.version,
    qaScore: pipelinePatch.qaScore,
  });
  if (decision === 'Reshoot') {
    const briefs = await getTaskBriefs();
    const contribs = await getContributorTags();
    const videos = await getPipeline();
    const brief = briefs.find((b) => b.id === qaReview.taskId);
    const contrib = contribs.find((c) => c.id === qaReview.contributorId || c.contributorCode === qaReview.contributorCode);
    const video = videos.find((v) => v.id === qaReview.pipelineVideoId);
    if (brief && contrib && video) {
      await createStudioSession(brief, contrib, video);
    }
  }
  return { review: qaReview, pipelineId: pipelinePatch.id };
}

async function patchPipeline(id: string, patch: Partial<PipelineVideo>) {
  if (!id) return;
  const videos = await getPipeline();
  const video = videos.find((v) => v.id === id || v.videoId === id);
  if (!video) return;
  const next: PipelineVideo = { ...video, ...patch, id: video.id, updatedAt: new Date().toISOString() };
  const db = mustClient();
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

export async function seedIfEmpty(): Promise<{ seeded: boolean; reviews: number }> {
  const db = mustClient();
  const { count, error } = await db.from(T).select('id', { count: 'exact', head: true });
  if (error) throw new Error(error.message);
  if ((count || 0) > 0) return { seeded: false, reviews: count || 0 };
  for (const r of SEED_REVIEWS) {
    await upsertReview(r);
  }
  return { seeded: true, reviews: SEED_REVIEWS.length };
}

export { checkGates, getReviewForBuyer, viewFor, getTaskBriefs, getPipeline };
