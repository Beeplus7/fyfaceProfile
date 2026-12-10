/** Freeze the OS 04 Brief at Accept time. Session never reads the live Brief again. */

import type { Os04Contributor, PipelineVideo, TaskBrief } from '../os04/schema';
import { emptyChecks, emptyMetadata, type BriefSnapshot, type StudioSession, type StudioStep } from './schema';

export function freezeBrief(brief: TaskBrief): BriefSnapshot {
  return {
    taskName: brief.taskName,
    skill: brief.skill,
    techSpec: { ...brief.techSpec },
    startStage: brief.startStage,
    endStage: brief.endStage,
    steps: [...brief.steps],
    mustShow: [...brief.mustShow],
    mustNotShow: [...brief.mustNotShow],
    environment: brief.environment,
    payPerVideo: brief.payPerVideo,
    deadline: brief.deadline,
    licence: brief.licence,
  };
}

export function stepsFromSnapshot(snap: BriefSnapshot, durationSec = 180): StudioStep[] {
  const n = Math.max(1, snap.steps.length);
  const slice = durationSec / n;
  return snap.steps.map((title, i) => ({
    stepNo: i + 1,
    title,
    startSec: Math.round(i * slice),
    endSec: Math.round((i + 1) * slice),
    note: '',
  }));
}

export function loadStudioSession(
  brief: TaskBrief,
  contributor: Pick<Os04Contributor, 'id' | 'contributorCode'>,
  pipelineVideo?: PipelineVideo | null,
): StudioSession {
  const now = new Date().toISOString();
  const snap = freezeBrief(brief);
  const reshoot = Boolean(pipelineVideo?.reshootTodo);
  const version = reshoot ? (pipelineVideo?.version || 1) + 1 : pipelineVideo?.version || 1;
  return {
    id: crypto.randomUUID(),
    taskId: brief.id,
    pipelineVideoId: pipelineVideo?.id || '',
    contributorId: contributor.id,
    contributorCode: contributor.contributorCode,
    briefSnapshot: snap,
    originalFileUrl: '',
    editedFileUrl: '',
    originalChecksum: '',
    editedChecksum: '',
    version,
    steps: stepsFromSnapshot(snap),
    checks: emptyChecks(),
    metadataJson: emptyMetadata({
      taskId: brief.id,
      contributorCode: contributor.contributorCode,
      equipment: {
        mount: snap.techSpec.mount,
        resolution: snap.techSpec.resolution,
        fps: snap.techSpec.fps,
        codec: snap.techSpec.codec,
      },
      environment: snap.environment,
      codec: snap.techSpec.codec,
    }),
    uploadProgress: 0,
    uploadStatus: 'NotStarted',
    status: 'Capturing',
    reshootTodo: pipelineVideo?.reshootTodo || '',
    createdAt: now,
    updatedAt: now,
  };
}
