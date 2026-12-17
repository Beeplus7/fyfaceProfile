/**
 * System tasks from Main-system admin → UPRM accept → gated OS chain.
 * Every production OS (05–10) runs only against a pipeline video + project ref.
 */

import {
  createContributorPipelineVideo,
  getContributorTags,
  getPipeline,
  getTaskBriefs,
  patchPipelineVideo,
  updatePipelineVideo,
} from '../os04/db';
import { runMatching } from '../os04/matching';
import {
  PIPELINE_STATUSES,
  readProjectRef,
  type PipelineStatus,
  type PipelineVideo,
  type TaskBrief,
} from '../os04/schema';
import { displayTaskId } from './schema';
import { saveProcessSnapshot, type ProcessOs, type ProcessSaveInput } from './processSaves';
import { loadOnboardingMemory, writeUprmEvent } from './db';

const CHAIN: PipelineStatus[] = [...PIPELINE_STATUSES];

const OS_MIN: Record<number, PipelineStatus> = {
  5: 'Accepted',
  6: 'Uploaded',
  7: 'Packaged',
  8: 'Packaged',
  9: 'Delivered',
  10: 'Delivered',
};

const OS_INSTRUCTIONS: Record<number, string> = {
  5: 'Film the assigned take. Task ID and project ref must match the pipeline row.',
  6: 'Run AutoQA + HumanQA on the uploaded take for this task and project ref.',
  7: 'Seal manifest and checksum for the packaged batch tied to this project ref.',
  8: 'Release signed delivery link — buyer sees checksum, not raw media.',
  9: 'Allocate eligible hours payout for delivered work on this project ref.',
  10: 'Issue hash chain + certificate for legal proof on this project ref.',
};

export type SystemPipelineCtx = {
  mfCode: string;
  taskId: string;
  videoId: string;
  pipelineId: string;
  projectRef: string;
  status: PipelineStatus;
  brief: TaskBrief;
  video: PipelineVideo;
};

export function findBriefByRef(briefs: TaskBrief[], ref: string): TaskBrief | undefined {
  const key = ref.trim();
  return briefs.find((b) => b.id === key || displayTaskId(b.id, b.taskName) === key);
}

function stageIndex(status: PipelineStatus): number {
  const i = CHAIN.indexOf(status);
  return i < 0 ? 0 : i;
}

export function canAccessOs(osNum: number, video: PipelineVideo | null): { ok: boolean; message: string; instruction: string } {
  const instruction = OS_INSTRUCTIONS[osNum] || 'Process the system task from your UPRM pipeline.';
  if (!video) {
    return {
      ok: false,
      message: 'No system task in pipeline. Main-system admin deploys tasks — accept one from UPRM first.',
      instruction,
    };
  }
  const min = OS_MIN[osNum];
  if (!min) return { ok: true, message: '', instruction };
  if (stageIndex(video.status) < stageIndex(min)) {
    return {
      ok: false,
      message: `Task ${video.videoId} is ${video.status}. Complete the prior step in the pipeline before opening OS ${String(osNum).padStart(2, '0')}.`,
      instruction,
    };
  }
  return { ok: true, message: '', instruction };
}

export function pipelineOsHref(
  osNum: number,
  ctx: Pick<SystemPipelineCtx, 'taskId' | 'videoId' | 'projectRef' | 'mfCode'>,
): string {
  const pad = String(osNum).padStart(2, '0');
  const q = new URLSearchParams({
    role: 'contributor',
    user: ctx.mfCode,
    task: ctx.taskId,
    video: ctx.videoId,
    project: ctx.projectRef,
  });
  return `/dataset-store/os${pad}?${q.toString()}`;
}

export function parsePipelineSearch(sp: URLSearchParams) {
  return {
    taskId: sp.get('task') || '',
    videoId: sp.get('video') || '',
    projectRef: sp.get('project') || '',
    mfCode: sp.get('user') || sp.get('contributor') || '',
  };
}

export async function resolveSystemPipeline(
  sp: URLSearchParams,
  fallbackMfCode?: string,
): Promise<SystemPipelineCtx | null> {
  const { taskId, videoId, projectRef, mfCode: fromUrl } = parsePipelineSearch(sp);
  const mfCode = fromUrl || fallbackMfCode || '';
  if (!mfCode || !taskId) return null;

  const [briefs, pipeline] = await Promise.all([getTaskBriefs(), getPipeline(taskId)]);
  const brief = findBriefByRef(briefs, taskId);
  if (!brief) return null;

  const mine = pipeline.filter((v) => v.contributorCode === mfCode);
  let video =
    (videoId && mine.find((v) => v.videoId === videoId || v.id === videoId)) ||
  mine.find((v) => (projectRef ? readProjectRef(v) === projectRef : true)) ||
    mine[0];
  if (!video) return null;

  const pr = readProjectRef(video);
  if (projectRef && projectRef !== pr) return null;

  return {
    mfCode,
    taskId: brief.id,
    videoId: video.videoId,
    pipelineId: video.id,
    projectRef: pr,
    status: video.status,
    brief,
    video,
  };
}

function memoryOs(osNum: number): ProcessOs {
  return `OS ${String(osNum).padStart(2, '0')}` as ProcessOs;
}

export async function recordPipelineStep(
  ctx: SystemPipelineCtx,
  osNum: number,
  eventType: string,
  stage: string,
  detail: string,
): Promise<void> {
  const href = pipelineOsHref(osNum, ctx);
  await writeUprmEvent(ctx.mfCode, 'contributor', eventType, `${ctx.projectRef}|${ctx.taskId}|${ctx.videoId}`);
  const snap: ProcessSaveInput = {
    os: memoryOs(osNum),
    stage,
    title: `${ctx.projectRef} · ${ctx.taskId}`,
    desc: detail,
    videoId: ctx.videoId,
    taskId: ctx.taskId,
    projectRef: ctx.projectRef,
    taskName: ctx.brief.taskName,
    contributorCode: ctx.mfCode,
    href,
  };
  saveProcessSnapshot(snap);
}

/** Contributor accepts an admin-deployed task → pipeline Accepted + capture unlocked. */
export async function acceptContributorTask(mfCode: string, taskRef: string): Promise<SystemPipelineCtx> {
  const briefs = await getTaskBriefs();
  const brief = findBriefByRef(briefs, taskRef);
  if (!brief) throw new Error(`Unknown system task ${taskRef}. Tasks deploy from Main-system admin / OS 04.`);

  const memory = await loadOnboardingMemory(mfCode, 'contributor');
  if (!memory?.complete) throw new Error('Complete contributor onboarding so memory can match tasks.');

  let contribs = await getContributorTags(mfCode);
  const contrib = contribs.find((c) => c.contributorCode === mfCode) || contribs[0];
  if (!contrib) {
    throw new Error('Profile not in OS 04 matching pool. Finish MICA onboarding and refresh UPRM.');
  }

  const match = runMatching(brief, [contrib]);
  if (!match.eligible.some((e) => e.contributorCode === contrib.contributorCode)) {
    throw new Error('This task is not matched to your profile (skill, mount, location, or level).');
  }

  const actor = { role: 'contributor' as const, id: mfCode };
  const existing = (await getPipeline(brief.id)).filter((v) => v.contributorCode === mfCode);
  let video = existing[0];

  if (!video) {
    video = await createContributorPipelineVideo(brief, contrib, 'Matched');
  }

  if (['Requested', 'Briefed', 'Matched'].includes(video.status)) {
    video = await updatePipelineVideo(video.id, 'Accepted', actor);
  } else if (stageIndex(video.status) < stageIndex('Accepted')) {
    throw new Error(`Task ${video.videoId} is not ready to accept (${video.status}).`);
  }

  video = await patchPipelineVideo(video.id, {
    metadataJson: {
      projectRef: readProjectRef(video),
      acceptedAt: new Date().toISOString(),
      acceptInstruction: OS_INSTRUCTIONS[5],
    },
  });

  const ctx: SystemPipelineCtx = {
    mfCode,
    taskId: brief.id,
    videoId: video.videoId,
    pipelineId: video.id,
    projectRef: readProjectRef(video),
    status: video.status,
    brief,
    video,
  };

  await recordPipelineStep(
    ctx,
    4,
    'task accepted',
    'Accepted',
    `Capture studio unlocked. Project ${ctx.projectRef}. ${OS_INSTRUCTIONS[5]}`,
  );

  return ctx;
}

export async function markCaptureUploaded(mfCode: string, taskId: string, videoId: string): Promise<SystemPipelineCtx | null> {
  const sp = new URLSearchParams({ task: taskId, video: videoId, user: mfCode });
  const ctx = await resolveSystemPipeline(sp, mfCode);
  if (!ctx) return null;
  const actor = { role: 'contributor' as const, id: mfCode };
  let video = ctx.video;
  if (stageIndex(video.status) < stageIndex('Capturing') && video.status === 'Accepted') {
    video = await updatePipelineVideo(video.id, 'Capturing', actor);
  }
  if (stageIndex(video.status) < stageIndex('Uploaded')) {
    video = await updatePipelineVideo(video.id, 'Uploaded', actor);
  }
  const next: SystemPipelineCtx = { ...ctx, video, status: video.status };
  await patchPipelineVideo(video.id, {
    metadataJson: {
      qaInstruction: OS_INSTRUCTIONS[6],
      captureCompletedAt: new Date().toISOString(),
    },
  });
  await recordPipelineStep(
    next,
    5,
    'capture uploaded',
    'Uploaded',
    `Sent to QA. ${OS_INSTRUCTIONS[6]}`,
  );
  return next;
}

export async function markReadyForQa(mfCode: string, taskId: string, videoId: string): Promise<void> {
  const sp = new URLSearchParams({ task: taskId, video: videoId, user: mfCode });
  const ctx = await resolveSystemPipeline(sp, mfCode);
  if (!ctx) return;
  await recordPipelineStep(ctx, 6, 'qa opened', 'QA', OS_INSTRUCTIONS[6]);
}

export function taskAcceptedInDashboard(
  tasks: { id: string; displayId: string; status: string }[],
  taskRef: string,
): boolean {
  const brief = tasks.find((t) => t.id === taskRef || t.displayId === taskRef);
  if (!brief) return false;
  return !['Requested', 'Briefed', 'Matched'].includes(brief.status);
}