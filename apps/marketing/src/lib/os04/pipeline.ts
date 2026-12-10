import {
  type Actor,
  type BuyerDecision,
  type PipelineStatus,
  type PipelineVideo,
  PIPELINE_STATUSES,
} from './schema';

const CHAIN: PipelineStatus[] = [...PIPELINE_STATUSES];

function nextInChain(from: PipelineStatus): PipelineStatus | undefined {
  const i = CHAIN.indexOf(from);
  return i >= 0 ? CHAIN[i + 1] : undefined;
}

export function gatesAllPass(video: PipelineVideo): boolean {
  const g = video.mandatoryGates;
  return (
    g.privacy === 'Pass' &&
    g.safety === 'Pass' &&
    g.integrity === 'Pass' &&
    g.commercialPermissions === 'Pass'
  );
}

export function anyGateFail(video: PipelineVideo): boolean {
  const g = video.mandatoryGates;
  return (
    g.privacy === 'Fail' ||
    g.safety === 'Fail' ||
    g.integrity === 'Fail' ||
    g.commercialPermissions === 'Fail'
  );
}

/**
 * Pure transition. Does not write DB.
 * BuyerQA → Packaged only on Accept with all gates Pass.
 * BuyerQA → Capturing on Reshoot (version +1, original fileUrl kept).
 * Any → HumanQA on admin override with reason.
 */
export function transitionVideo(
  video: PipelineVideo,
  newStatus: PipelineStatus,
  actor: Actor,
  reason?: string,
): PipelineVideo {
  const now = new Date().toISOString();
  const from = video.status;

  if (from === newStatus && actor.role === 'buyer' && newStatus === 'BuyerQA') {
    if (!reason?.trim()) throw new Error('Reject requires a reason');
    return {
      ...video,
      buyerDecision: 'Rejected',
      rejectReason: reason.trim(),
      updatedAt: now,
    };
  }

  if (actor.role === 'admin' && newStatus === 'HumanQA' && from !== newStatus) {
    if (!reason?.trim()) throw new Error('Admin override requires a reason');
    return {
      ...video,
      status: 'HumanQA',
      rejectReason: reason.trim(),
      metadataJson: { ...video.metadataJson, adminOverride: reason.trim(), adminOverrideAt: now, from },
      updatedAt: now,
    };
  }

  const reshoot = from === 'BuyerQA' && newStatus === 'Capturing';
  const accept = from === 'BuyerQA' && newStatus === 'Packaged';
  const forward = nextInChain(from) === newStatus;

  if (!reshoot && !accept && !forward) {
    throw new Error(`INVALID transition ${from} → ${newStatus}`);
  }

  if (accept) {
    if (anyGateFail(video)) {
      throw new Error('Cannot accept: a mandatory gate is Fail. Use Rejected or Human Review — Fail is not a low score.');
    }
    if (!gatesAllPass(video)) {
      throw new Error('Cannot accept: mandatory gates must all be Pass');
    }
    return {
      ...video,
      status: 'Packaged',
      buyerDecision: 'Accepted' as BuyerDecision,
      updatedAt: now,
    };
  }

  if (reshoot) {
    const why = reason?.trim() || video.rejectReason;
    if (!why) throw new Error('Reshoot requires a reason');
    return {
      ...video,
      status: 'Capturing',
      buyerDecision: 'Reshoot',
      rejectReason: why,
      reshootTodo: `Reshoot - ${why}`,
      version: (video.version || 1) + 1,
      updatedAt: now,
    };
  }

  const patch: PipelineVideo = { ...video, status: newStatus, updatedAt: now };
  if (from === 'Matched' && newStatus === 'Accepted') {
    /* contributor accepted the task */
  }
  if (from === 'Accepted' && newStatus === 'Capturing') {
    /* same row — buyer % and contributor UPRM both read this */
  }
  return patch;
}

const PERSONAL = ['legalName', 'displayName', 'name', 'firstName', 'surname', 'address', 'phone', 'email', 'mobile', 'face'];

function sanitiseMeta(meta: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta || {})) {
    if (PERSONAL.some((p) => k.toLowerCase().includes(p.toLowerCase()))) continue;
    if (k === 'fileUrl') continue;
    out[k] = v;
  }
  return out;
}

export type BuyerVideoView = {
  videoId: string;
  taskName: string;
  contributorCode: string;
  contributorLevel: PipelineVideo['contributorLevel'];
  qaScore: number | null;
  qaBreakdown: PipelineVideo['qaBreakdown'];
  status: PipelineStatus;
  metadataJson: Record<string, unknown>;
  consentProof: string;
  licenceCertificate: string;
  buyerDecision: BuyerDecision;
  rejectReason: string;
  version: number;
  id: string;
  taskId: string;
};

export function getVideoForBuyer(video: PipelineVideo): BuyerVideoView {
  return {
    id: video.id,
    videoId: video.videoId,
    taskId: video.taskId,
    taskName: video.taskName,
    contributorCode: video.contributorCode,
    contributorLevel: video.contributorLevel,
    qaScore: video.qaScore,
    qaBreakdown: video.qaBreakdown,
    status: video.status,
    metadataJson: sanitiseMeta(video.metadataJson),
    consentProof: video.consentProof,
    licenceCertificate: video.licenceCertificate,
    buyerDecision: video.buyerDecision,
    rejectReason: video.rejectReason,
    version: video.version,
  };
}

export function getVideoForContributor(video: PipelineVideo): PipelineVideo {
  return { ...video };
}

export function getVideoForAdmin(video: PipelineVideo): PipelineVideo {
  return { ...video };
}

export function viewFor(actor: Actor, video: PipelineVideo) {
  if (actor.role === 'buyer') return getVideoForBuyer(video);
  if (actor.role === 'contributor') return getVideoForContributor(video);
  return getVideoForAdmin(video);
}
