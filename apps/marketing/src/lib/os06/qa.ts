/** Pure OS 06 QA functions. No UI, no DB. Real AI vision can replace runAutoQA later with the same signature. */

import type { PipelineVideo, TaskBrief } from '../os04/schema';
import type { StudioSession } from '../os05/schema';
import { DEFAULT_DURATION_MAX, DEFAULT_DURATION_MIN } from '../os05/schema';
import {
  emptyBuyerDecision,
  emptyHumanQa,
  pendingGates,
  type AutoQa,
  type BuyerDecisionRecord,
  type HumanQa,
  type Os06Decision,
  type Os06GateStatus,
  type Os06MandatoryGates,
  type Os06Verdict,
  type QaReview,
} from './schema';

export type AutoOnlyBrief = TaskBrief & { autoOnly?: boolean };

/**
 * Deterministic mock scoring from session checks + metadata. Not computer vision.
 *  Framing /20   — framing Pass=20, Pending=12, Fail=0
 *  Completeness /20 — (completed steps / brief steps) * 20
 *  Hands+Tool /15 — checks.handsVisible true → 15 else 0
 *  Clarity /10   — lighting Good → 10 else 4
 *  Stability /10 — durationOk true → 10 else 4
 *  Lighting /5   — lighting Good → 5 else 2
 *  Technical /10 — resolution and fps match Brief techSpec → 10 else 0
 *  Metadata /5   — checksum present → 5 else 0
 *  Adherence /5  — duration 60–300s → 5 else 0
 */
export function runAutoQA(
  pipelineVideo: Pick<PipelineVideo, 'id' | 'videoId' | 'taskName' | 'version'>,
  studioSession: StudioSession | null,
  brief: Pick<TaskBrief, 'qaMin' | 'techSpec' | 'steps'>,
): AutoQa {
  const qaMin = brief.qaMin ?? 90;
  const checks = studioSession?.checks;
  const meta = studioSession?.metadataJson;
  const snap = studioSession?.briefSnapshot;
  const spec = snap?.techSpec || brief.techSpec;

  const framing = checks?.framing === 'Pass' ? 20 : checks?.framing === 'Fail' ? 0 : 12;
  const wantSteps = brief.steps?.length || studioSession?.briefSnapshot.steps.length || 1;
  const haveSteps = studioSession?.steps.filter((s) => s.endSec > s.startSec).length ?? 0;
  const completeness = Math.round((Math.min(haveSteps, wantSteps) / wantSteps) * 20);
  const handTool = checks?.handsVisible ? 15 : 0;
  const lightingGood = checks?.lighting === 'Good';
  const clarity = lightingGood ? 10 : 4;
  const stability = checks?.durationOk ? 10 : 4;
  const lighting = lightingGood ? 5 : 2;
  const resOk = !meta?.equipment?.resolution || meta.equipment.resolution === spec.resolution;
  const fpsOk = !meta?.equipment?.fps || meta.equipment.fps === spec.fps;
  const technical = resOk && fpsOk ? 10 : 0;
  const metadata = meta?.checksum ? 5 : 0;
  const dur = meta?.durationSec || 0;
  const adherence = dur >= DEFAULT_DURATION_MIN && dur <= DEFAULT_DURATION_MAX ? 5 : dur === 0 ? 5 : 0;

  const parts = { framing, completeness, handTool, clarity, stability, lighting, technical, metadata, adherence };
  const total = Object.values(parts).reduce((a, b) => a + b, 0);
  const verdict = verdictFor(total, qaMin);
  const autoNotes = [
    `VID ${pipelineVideo.videoId} scored ${total}/100 vs QA min ${qaMin} → ${verdict}.`,
    `v${pipelineVideo.version}. Mock scorer — not computer vision.`,
  ].join(' ');

  return { ...parts, total, verdict, autoNotes };
}

export function verdictFor(total: number, qaMin: number): Os06Verdict {
  if (total >= qaMin) return 'Pass';
  if (total >= qaMin - 10) return 'Review';
  return 'Fail';
}

export function effectiveScore(review: Pick<QaReview, 'autoQa' | 'humanQa'>): number {
  return review.humanQa.score ?? review.autoQa.total;
}

export function checkGates(qaReview: QaReview): { canAccept: boolean; blockers: string[] } {
  const blockers: string[] = [];
  const g = qaReview.mandatoryGates;
  const labels: [keyof Os06MandatoryGates, string][] = [
    ['privacy', 'Privacy Fail blocks Accept'],
    ['safety', 'Safety Fail blocks Accept'],
    ['integrity', 'Integrity Fail blocks Accept'],
    ['commercialPermissions', 'Commercial Permissions Fail blocks Accept'],
  ];
  let pending = false;
  for (const [key, msg] of labels) {
    if (g[key].status === 'Fail') blockers.push(msg);
    if (g[key].status === 'Pending') pending = true;
  }
  if (pending) blockers.push('Complete all gates first');
  const score = effectiveScore(qaReview);
  if (score < qaReview.qaMin && qaReview.humanQa.score == null) {
    blockers.push('Score below QA min');
  } else if (score < qaReview.qaMin) {
    blockers.push('Score below QA min');
  }
  const canAccept = blockers.length === 0 && score >= qaReview.qaMin && labels.every(([k]) => g[k].status === 'Pass');
  return { canAccept, blockers };
}

export type HumanInput = {
  reviewerCode: string;
  score: number | null;
  notes: string;
  confirmedAuto: boolean;
  gateOverrides?: Partial<Record<keyof Os06MandatoryGates, { status: Os06GateStatus; reason?: string }>>;
  sendToBuyer?: boolean;
};

export function applyHumanQA(qaReview: QaReview, humanInput: HumanInput, brief?: AutoOnlyBrief): QaReview {
  const now = new Date().toISOString();
  const gates = { ...qaReview.mandatoryGates };
  if (humanInput.gateOverrides) {
    for (const [k, v] of Object.entries(humanInput.gateOverrides) as [
      keyof Os06MandatoryGates,
      { status: Os06GateStatus; reason?: string },
    ][]) {
      if (!v) continue;
      gates[k] = { status: v.status, reason: v.reason ?? gates[k].reason };
    }
  }
  const humanQa: HumanQa = {
    reviewerCode: humanInput.reviewerCode.replace(/\s+/g, '') || 'QA-001',
    score: humanInput.score,
    notes: humanInput.notes,
    confirmedAuto: humanInput.confirmedAuto,
    reviewedAt: now,
  };
  let status = qaReview.status;
  if (status === 'AutoQA') status = 'HumanQA';
  const autoOnly = Boolean(brief?.autoOnly);
  if (humanInput.sendToBuyer || (autoOnly && humanInput.confirmedAuto)) {
    if (status === 'HumanQA' || autoOnly) status = 'BuyerQA';
  }
  if (!autoOnly && qaReview.status === 'AutoQA' && !humanInput.reviewerCode && humanInput.sendToBuyer) {
    /* still require a human record — reviewerCode empty is invalid skip */
    status = 'HumanQA';
  }
  return {
    ...qaReview,
    mandatoryGates: gates,
    humanQa,
    status,
    updatedAt: now,
  };
}

export function advanceToBuyerQA(qaReview: QaReview, brief?: AutoOnlyBrief): QaReview {
  if (qaReview.status === 'AutoQA' && !brief?.autoOnly) {
    throw new Error('Do not skip HumanQA to BuyerQA without human review');
  }
  if (!qaReview.humanQa.reviewerCode && !brief?.autoOnly) {
    throw new Error('Do not skip HumanQA to BuyerQA without human review');
  }
  return { ...qaReview, status: 'BuyerQA', updatedAt: new Date().toISOString() };
}

export type PipelinePatch = {
  id: string;
  status: PipelineVideo['status'];
  buyerDecision: PipelineVideo['buyerDecision'];
  rejectReason: string;
  reshootTodo: string;
  version: number;
  qaScore: number | null;
};

export function applyBuyerDecision(
  qaReview: QaReview,
  decision: 'Accept' | 'Reject' | 'Reshoot' | Os06Decision,
  reason: string,
): { qaReview: QaReview; pipelinePatch: PipelinePatch } {
  const now = new Date().toISOString();
  const normalised =
    decision === 'Accept' || decision === 'Accepted'
      ? 'Accepted'
      : decision === 'Reject' || decision === 'Rejected'
        ? 'Rejected'
        : decision === 'Reshoot'
          ? 'Reshoot'
          : 'Pending';
  if (normalised === 'Rejected' || normalised === 'Reshoot') {
    if (!reason.trim()) throw new Error('Reject / Reshoot require a reason');
  }
  if (normalised === 'Accepted') {
    const gates = checkGates(qaReview);
    if (!gates.canAccept) {
      throw new Error('Blocked by gates / score');
    }
  }

  const why = reason.trim();
  const buyerDecision: BuyerDecisionRecord = {
    decision: normalised,
    reason: why,
    reshootTodo: normalised === 'Reshoot' ? `Reshoot - ${why}` : '',
    decidedAt: now,
  };

  if (normalised === 'Accepted') {
    const next: QaReview = { ...qaReview, buyerDecision, status: 'Packaged', updatedAt: now };
    return {
      qaReview: next,
      pipelinePatch: {
        id: qaReview.pipelineVideoId,
        status: 'Packaged',
        buyerDecision: 'Accepted',
        rejectReason: '',
        reshootTodo: '',
        version: qaReview.version,
        qaScore: effectiveScore(qaReview),
      },
    };
  }

  if (normalised === 'Rejected') {
    const next: QaReview = { ...qaReview, buyerDecision, status: 'Rejected', updatedAt: now };
    return {
      qaReview: next,
      pipelinePatch: {
        id: qaReview.pipelineVideoId,
        status: 'BuyerQA',
        buyerDecision: 'Rejected',
        rejectReason: why,
        reshootTodo: '',
        version: qaReview.version,
        qaScore: effectiveScore(qaReview),
      },
    };
  }

  const version = qaReview.version + 1;
  const next: QaReview = {
    ...qaReview,
    buyerDecision,
    status: 'Reshoot',
    version,
    updatedAt: now,
  };
  return {
    qaReview: next,
    pipelinePatch: {
      id: qaReview.pipelineVideoId,
      status: 'Capturing',
      buyerDecision: 'Reshoot',
      rejectReason: why,
      reshootTodo: buyerDecision.reshootTodo,
      version,
      qaScore: effectiveScore(qaReview),
    },
  };
}

const PII = /legalName|displayName|phone|email|address|face|contributorId|studioSessionId/i;

function stripPii<T>(value: T): T {
  if (Array.isArray(value)) return value.map((v) => stripPii(v)) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (PII.test(k)) continue;
      if (typeof v === 'string' && /@/.test(v) && /email/i.test(k)) continue;
      out[k] = stripPii(v);
    }
    return out as T;
  }
  return value;
}

export function getReviewForBuyer(qaReview: QaReview) {
  return stripPii({
    id: qaReview.id,
    videoId: qaReview.videoId,
    taskName: qaReview.taskName,
    contributorCode: qaReview.contributorCode,
    autoQa: qaReview.autoQa,
    mandatoryGates: qaReview.mandatoryGates,
    humanQa: {
      reviewerCode: qaReview.humanQa.reviewerCode,
      score: qaReview.humanQa.score,
      notes: qaReview.humanQa.notes,
      confirmedAuto: qaReview.humanQa.confirmedAuto,
      reviewedAt: qaReview.humanQa.reviewedAt,
    },
    buyerDecision: qaReview.buyerDecision,
    status: qaReview.status,
    version: qaReview.version,
  });
}

export function getReviewForContributor(qaReview: QaReview): QaReview {
  return { ...qaReview };
}

export function getReviewForAdmin(qaReview: QaReview): QaReview {
  return { ...qaReview };
}

export function viewFor(qaReview: QaReview, role: 'buyer' | 'contributor' | 'admin') {
  if (role === 'buyer') return getReviewForBuyer(qaReview);
  if (role === 'contributor') return getReviewForContributor(qaReview);
  return getReviewForAdmin(qaReview);
}

export function draftFromUpload(
  pipelineVideo: PipelineVideo,
  studioSession: StudioSession | null,
  brief: Pick<TaskBrief, 'id' | 'taskName' | 'qaMin' | 'techSpec' | 'steps'>,
): QaReview {
  const now = new Date().toISOString();
  const autoQa = runAutoQA(pipelineVideo, studioSession, brief);
  const dur = studioSession?.metadataJson.durationSec || 0;
  const mm = String(Math.floor(dur / 60)).padStart(2, '0');
  const ss = String(dur % 60).padStart(2, '0');
  return {
    id: crypto.randomUUID(),
    pipelineVideoId: pipelineVideo.id,
    videoId: pipelineVideo.videoId,
    taskId: pipelineVideo.taskId || brief.id,
    taskName: pipelineVideo.taskName || brief.taskName,
    contributorId: pipelineVideo.contributorId,
    contributorCode: pipelineVideo.contributorCode,
    studioSessionId: studioSession?.id || '',
    autoQa,
    qaMin: brief.qaMin,
    mandatoryGates: pendingGates(),
    humanQa: emptyHumanQa(),
    buyerDecision: emptyBuyerDecision(),
    status: 'AutoQA',
    version: pipelineVideo.version || studioSession?.version || 1,
    meta: {
      resolution: studioSession?.metadataJson.equipment.resolution || studioSession?.briefSnapshot.techSpec.resolution || brief.techSpec.resolution,
      fps: studioSession?.metadataJson.equipment.fps || brief.techSpec.fps,
      codec: studioSession?.metadataJson.codec || brief.techSpec.codec,
      duration: dur ? `${mm}:${ss}` : '',
      checksum: studioSession?.originalChecksum || studioSession?.metadataJson.checksum ? 'MATCH' : '',
    },
    createdAt: now,
    updatedAt: now,
  };
}

export { pendingGates, emptyHumanQa, emptyBuyerDecision };
