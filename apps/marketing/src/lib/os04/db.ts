import { supabase, isSupabaseConfigured } from '../supabase';
import { contributorFromMemory, taskBriefFromBuyer } from './fromMemory';
import { generateTags, readinessScore, runMatching } from './matching';
import { getVideoForAdmin, getVideoForBuyer, getVideoForContributor, transitionVideo, viewFor } from './pipeline';
import { SEED_BRIEFS, SEED_CONTRIBUTORS, SEED_VIDEOS } from './seed';
import {
  emptyQaBreakdown,
  fromUiStatus,
  normalizeEnv,
  projectRefFor,
  readProjectRef,
  toUiStatus,
  validateTaskBrief,
  type Actor,
  type Os04Contributor,
  type PipelineStatus,
  type PipelineVideo,
  type TaskBrief,
} from './schema';
import type { ContributorMemory } from '../mica/types';
import type { BuyerMemory } from '../mica-b/types';

const T_BRIEF = 'os04_task_briefs';
const T_CONTRIB = 'os04_contributors';
const T_VIDEO = 'os04_pipeline_videos';

function mustClient() {
  if (!supabase || !isSupabaseConfigured) throw new Error('Supabase is not configured');
  return supabase;
}

async function allPayload<T>(table: string): Promise<T[]> {
  const db = mustClient();
  const { data, error } = await db.from(table).select('payload').order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []).map((r: { payload: T }) => r.payload);
}

async function upsertPayload(table: string, id: string, payload: object, extra: Record<string, unknown> = {}) {
  const db = mustClient();
  const { error } = await db.from(table).upsert(
    {
      id,
      payload,
      updated_at: new Date().toISOString(),
      ...extra,
    },
    { onConflict: 'id' },
  );
  if (error) throw new Error(error.message);
}

export async function seedIfEmpty(): Promise<{ seeded: boolean; briefs: number; contributors: number; videos: number }> {
  const db = mustClient();
  const { count, error } = await db.from(T_BRIEF).select('id', { count: 'exact', head: true });
  if (error) throw new Error(error.message);
  if ((count || 0) > 0) return { seeded: false, briefs: count || 0, contributors: 0, videos: 0 };

  for (const b of SEED_BRIEFS) {
    await upsertPayload(T_BRIEF, b.id, b, { buyer_id: b.buyerId, status: b.status, task_name: b.taskName });
  }
  for (const c of SEED_CONTRIBUTORS) {
    await upsertPayload(T_CONTRIB, c.id, c, { contributor_code: c.contributorCode, status: c.status });
  }
  for (const v of SEED_VIDEOS) {
    await upsertPayload(T_VIDEO, v.id, v, {
      video_id: v.videoId,
      task_id: v.taskId,
      contributor_id: v.contributorId,
      status: v.status,
    });
  }
  return { seeded: true, briefs: SEED_BRIEFS.length, contributors: SEED_CONTRIBUTORS.length, videos: SEED_VIDEOS.length };
}

/** Contributor-facing brief: never include buyerCompany. */
export function briefForContributor(b: TaskBrief): TaskBrief {
  return { ...b, buyerCompany: '' };
}

export async function getTaskBriefs(buyerId?: string): Promise<TaskBrief[]> {
  const rows = await allPayload<TaskBrief>(T_BRIEF);
  if (buyerId) return rows.filter((b) => b.buyerId === buyerId);
  return rows;
}

export async function getContributorTags(contributorId?: string): Promise<Os04Contributor[]> {
  const rows = await allPayload<Os04Contributor>(T_CONTRIB);
  if (contributorId) return rows.filter((c) => c.id === contributorId || c.contributorCode === contributorId);
  return rows;
}

export async function getPipeline(taskId?: string, status?: string): Promise<PipelineVideo[]> {
  let rows = await allPayload<PipelineVideo>(T_VIDEO);
  if (taskId) rows = rows.filter((v) => v.taskId === taskId);
  if (status) {
    const want = status.includes(' ') ? fromUiStatus(status) : (status as PipelineStatus);
    rows = rows.filter((v) => v.status === want);
  }
  return rows.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}

export async function getMatching(taskId: string, overrides?: { qaMin?: number; mount?: string; countries?: string[] }) {
  const briefs = await getTaskBriefs();
  const brief = briefs.find((b) => b.id === taskId);
  if (!brief) throw new Error(`Unknown brief ${taskId}`);
  const contributors = await getContributorTags();
  return runMatching(brief, contributors, overrides);
}

export async function createTaskBrief(data: Partial<TaskBrief> & { taskName: string }): Promise<{ brief: TaskBrief; matched: number }> {
  const err = validateTaskBrief(data);
  if (err.length) throw new Error(err.join('; '));
  const now = new Date().toISOString();
  const id = data.id || crypto.randomUUID();
  const brief: TaskBrief = {
    id,
    taskName: data.taskName,
    skill: data.skill || 'Cooking',
    techSpec: data.techSpec || {
      resolution: '1080p',
      fps: 60,
      codec: 'H.264',
      mount: 'Chest',
      angle: '45° down',
      fov: 'Standard',
    },
    startStage: data.startStage || 'Requested',
    endStage: data.endStage || 'Paid',
    steps: data.steps?.length ? data.steps : ['Prepare', 'Perform full sequence', 'Check', 'Finish'],
    mustShow: data.mustShow?.length ? data.mustShow : ['Hands', 'Tool', 'Work area'],
    mustNotShow: data.mustNotShow?.length ? data.mustNotShow : ['Faces', 'Kids', 'Customer screens'],
    environment: normalizeEnv(data.environment as string) || 'Domestic',
    countries: data.countries?.length ? data.countries : ['UK'],
    levelMin: data.levelMin || 'L3',
    qaMin: data.qaMin ?? 90,
    needVideos: data.needVideos ?? 10,
    needContributors: data.needContributors ?? 3,
    payPerVideo: data.payPerVideo ?? 40,
    deadline: data.deadline || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    licence: data.licence || 'Non-exclusive',
    licenceScope: data.licenceScope || data.licence || 'Non-exclusive',
    buyerId: data.buyerId || 'anon-buyer',
    buyerCompany: data.buyerCompany || '',
    status: 'Briefed',
    createdAt: data.createdAt || now,
    updatedAt: now,
  };

  const contributors = await getContributorTags();
  const match = runMatching(brief, contributors);
  brief.status = match.eligible.length ? 'Matching' : 'Briefed';
  await upsertPayload(T_BRIEF, brief.id, brief, {
    buyer_id: brief.buyerId,
    status: brief.status,
    task_name: brief.taskName,
  });

  const existingVids = await getPipeline(brief.id);
  const have = new Set(existingVids.map((v) => v.contributorId));

  for (const c of match.eligible) {
    if (have.has(c.id)) continue;
    const vid: PipelineVideo = {
      id: crypto.randomUUID(),
      videoId: `VID-${Math.floor(1000 + Math.random() * 9000)}`,
      taskId: brief.id,
      taskName: brief.taskName,
      contributorId: c.id,
      contributorCode: c.contributorCode,
      contributorLevel: c.level,
      status: 'Matched',
      qaScore: null,
      qaBreakdown: {
        framing: 0,
        completeness: 0,
        handToolVisibility: 0,
        clarity: 0,
        stability: 0,
        lighting: 0,
        technical: 0,
        metadata: 0,
        adherence: 0,
      },
      mandatoryGates: {
        privacy: 'Pending',
        safety: 'Pending',
        integrity: 'Pending',
        commercialPermissions: 'Pending',
      },
      buyerDecision: 'Pending',
      rejectReason: '',
      reshootTodo: '',
      version: 1,
      fileUrl: '',
      metadataJson: { taskId: brief.id },
      consentProof: `${c.legal.licenceVersion} · ${c.contributorCode}`,
      licenceCertificate: '',
      createdAt: now,
      updatedAt: now,
    };
    await upsertPayload(T_VIDEO, vid.id, vid, {
      video_id: vid.videoId,
      task_id: vid.taskId,
      contributor_id: vid.contributorId,
      status: vid.status,
    });
  }

  return { brief, matched: match.eligible.length };
}

export async function upsertContributorTags(c: Os04Contributor): Promise<Os04Contributor> {
  const next = { ...c, tags: generateTags(c), readiness: readinessScore(c), updatedAt: new Date().toISOString() };
  await upsertPayload(T_CONTRIB, next.id, next, { contributor_code: next.contributorCode, status: next.status });
  return next;
}

export async function syncContributorFromMemory(m: ContributorMemory): Promise<Os04Contributor> {
  return upsertContributorTags(contributorFromMemory(m));
}

export async function syncBuyerRequestFromMemory(m: BuyerMemory): Promise<TaskBrief | null> {
  const brief = taskBriefFromBuyer(m);
  if (!brief) return null;
  const existing = (await getTaskBriefs()).find((b) => b.id === brief.id);
  if (existing) {
    const merged = { ...existing, ...brief, createdAt: existing.createdAt, id: existing.id, updatedAt: new Date().toISOString() };
    await upsertPayload(T_BRIEF, merged.id, merged, {
      buyer_id: merged.buyerId,
      status: merged.status,
      task_name: merged.taskName,
    });
    return merged;
  }
  return (await createTaskBrief(brief)).brief;
}

export async function createContributorPipelineVideo(
  brief: TaskBrief,
  c: Os04Contributor,
  status: PipelineStatus = 'Matched',
): Promise<PipelineVideo> {
  const now = new Date().toISOString();
  const videoId = `VID-${Math.floor(1000 + Math.random() * 9000)}`;
  const vid: PipelineVideo = {
    id: crypto.randomUUID(),
    videoId,
    taskId: brief.id,
    taskName: brief.taskName,
    contributorId: c.id,
    contributorCode: c.contributorCode,
    contributorLevel: c.level,
    status,
    qaScore: null,
    qaBreakdown: emptyQaBreakdown(),
    mandatoryGates: {
      privacy: 'Pending',
      safety: 'Pending',
      integrity: 'Pending',
      commercialPermissions: 'Pending',
    },
    buyerDecision: 'Pending',
    rejectReason: '',
    reshootTodo: '',
    version: 1,
    fileUrl: '',
    metadataJson: {
      taskId: brief.id,
      projectRef: projectRefFor(brief.id, videoId),
      deployedBy: 'main-system-admin',
    },
    consentProof: `${c.legal.licenceVersion} · ${c.contributorCode}`,
    licenceCertificate: '',
    createdAt: now,
    updatedAt: now,
  };
  await upsertPayload(T_VIDEO, vid.id, vid, {
    video_id: vid.videoId,
    task_id: vid.taskId,
    contributor_id: vid.contributorId,
    status: vid.status,
  });
  return vid;
}

export async function patchPipelineVideo(
  id: string,
  patch: Partial<Pick<PipelineVideo, 'metadataJson' | 'taskName' | 'fileUrl'>>,
): Promise<PipelineVideo> {
  const rows = await getPipeline();
  const video = rows.find((v) => v.id === id || v.videoId === id);
  if (!video) throw new Error(`Unknown video ${id}`);
  const next = {
    ...video,
    ...patch,
    metadataJson: { ...video.metadataJson, ...patch.metadataJson },
    updatedAt: new Date().toISOString(),
  };
  if (!next.metadataJson.projectRef) {
    next.metadataJson = { ...next.metadataJson, projectRef: readProjectRef(next) };
  }
  await upsertPayload(T_VIDEO, next.id, next, {
    video_id: next.videoId,
    task_id: next.taskId,
    contributor_id: next.contributorId,
    status: next.status,
  });
  return next;
}

export async function updatePipelineVideo(
  id: string,
  newStatus: PipelineStatus | string,
  actor: Actor,
  reason?: string,
) {
  const rows = await getPipeline();
  const video = rows.find((v) => v.id === id || v.videoId === id);
  if (!video) throw new Error(`Unknown video ${id}`);
  const status = typeof newStatus === 'string' && newStatus.includes(' ') ? fromUiStatus(newStatus) : (newStatus as PipelineStatus);
  const next = transitionVideo(video, status, actor, reason);
  await upsertPayload(T_VIDEO, next.id, next, {
    video_id: next.videoId,
    task_id: next.taskId,
    contributor_id: next.contributorId,
    status: next.status,
  });
  return next;
}

export function videoForApi(video: PipelineVideo, actor: Actor) {
  if (actor.role === 'buyer') return getVideoForBuyer(video);
  if (actor.role === 'contributor') return getVideoForContributor(video);
  return getVideoForAdmin(video);
}

export { viewFor, toUiStatus, fromUiStatus };

/** Flatten schema brief to the existing OS 04 UI shape (do not rebuild UI). */
export function briefToUi(b: TaskBrief) {
  return {
    ...b,
    recordId: b.id,
    mount: b.techSpec.mount,
    resolution: b.techSpec.resolution,
    fps: b.techSpec.fps,
    codec: b.techSpec.codec,
    angle: b.techSpec.angle,
    levelMin: Number(String(b.levelMin).replace(/\D/g, '')) || 3,
    mustShow: b.mustShow,
    mustNotShow: b.mustNotShow,
  };
}

export function contributorToUi(c: Os04Contributor) {
  return {
    recordId: c.id,
    id: c.contributorCode,
    contributorCode: c.contributorCode,
    skills: c.skills.map((s) => s.skill),
    environments: c.environments.map((e) => e.type),
    equipment: c.equipment,
    legal: c.legal,
    quality: c.quality,
    availability: c.availability,
    level: Number(String(c.level).replace(/\D/g, '')) || 0,
    payMin: c.availability.payMin,
    preference: c.availability.preferredSkill,
    tags: c.tags,
    readiness: c.readiness,
  };
}

export function videoToUi(v: PipelineVideo) {
  return {
    ...v,
    recordId: v.id,
    contributorIdAnonymised: v.contributorCode,
    status: toUiStatus(v.status),
    qaScore: v.qaScore ?? 0,
  };
}
