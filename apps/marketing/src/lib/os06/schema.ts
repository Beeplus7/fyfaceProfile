/** OS 06 — QA + Validation. Pipeline types from OS 04. Session types from OS 05. */

import type { Actor } from '../os04/schema';

export type { Actor };

export const OS06_STATUSES = ['AutoQA', 'HumanQA', 'BuyerQA', 'Packaged', 'Rejected', 'Reshoot'] as const;
export type Os06Status = (typeof OS06_STATUSES)[number];

export const OS06_VERDICTS = ['Pass', 'Review', 'Fail'] as const;
export type Os06Verdict = (typeof OS06_VERDICTS)[number];

export const OS06_GATE_STATUSES = ['Pass', 'Fail', 'Pending'] as const;
export type Os06GateStatus = (typeof OS06_GATE_STATUSES)[number];

export const OS06_DECISIONS = ['Pending', 'Accepted', 'Rejected', 'Reshoot'] as const;
export type Os06Decision = (typeof OS06_DECISIONS)[number];

export type Os06Gate = { status: Os06GateStatus; reason: string };

export type Os06MandatoryGates = {
  privacy: Os06Gate;
  safety: Os06Gate;
  integrity: Os06Gate;
  commercialPermissions: Os06Gate;
};

export type AutoQa = {
  framing: number;
  completeness: number;
  handTool: number;
  clarity: number;
  stability: number;
  lighting: number;
  technical: number;
  metadata: number;
  adherence: number;
  total: number;
  verdict: Os06Verdict;
  autoNotes: string;
};

export type HumanQa = {
  reviewerCode: string;
  score: number | null;
  notes: string;
  confirmedAuto: boolean;
  reviewedAt: string;
};

export type BuyerDecisionRecord = {
  decision: Os06Decision;
  reason: string;
  reshootTodo: string;
  decidedAt: string;
};

export type QaDisplayMeta = {
  resolution: string;
  fps: number;
  codec: string;
  duration: string;
  checksum: string;
};

export type QaReview = {
  id: string;
  pipelineVideoId: string;
  videoId: string;
  taskId: string;
  taskName: string;
  contributorId: string;
  contributorCode: string;
  studioSessionId: string;
  autoQa: AutoQa;
  qaMin: number;
  mandatoryGates: Os06MandatoryGates;
  humanQa: HumanQa;
  buyerDecision: BuyerDecisionRecord;
  status: Os06Status;
  version: number;
  meta: QaDisplayMeta;
  createdAt: string;
  updatedAt: string;
};

export const AUTOQA_PARTS = [
  { key: 'framing', max: 20 },
  { key: 'completeness', max: 20 },
  { key: 'handTool', max: 15 },
  { key: 'clarity', max: 10 },
  { key: 'stability', max: 10 },
  { key: 'lighting', max: 5 },
  { key: 'technical', max: 10 },
  { key: 'metadata', max: 5 },
  { key: 'adherence', max: 5 },
] as const;

export function emptyGate(status: Os06GateStatus = 'Pending', reason = ''): Os06Gate {
  return { status, reason };
}

export function pendingGates(): Os06MandatoryGates {
  return {
    privacy: emptyGate('Pending', 'Awaiting privacy check.'),
    safety: emptyGate('Pending', 'Awaiting safety check.'),
    integrity: emptyGate('Pending', 'Awaiting integrity check.'),
    commercialPermissions: emptyGate('Pending', 'Awaiting permission check.'),
  };
}

export function passGates(): Os06MandatoryGates {
  return {
    privacy: emptyGate('Pass', 'No personal data visible.'),
    safety: emptyGate('Pass', 'No unsafe action observed.'),
    integrity: emptyGate('Pass', 'No staging or duplication found.'),
    commercialPermissions: emptyGate('Pass', 'Location and brand permissions confirmed.'),
  };
}

export function emptyAutoQa(): AutoQa {
  return {
    framing: 0,
    completeness: 0,
    handTool: 0,
    clarity: 0,
    stability: 0,
    lighting: 0,
    technical: 0,
    metadata: 0,
    adherence: 0,
    total: 0,
    verdict: 'Fail',
    autoNotes: '',
  };
}

export function emptyHumanQa(): HumanQa {
  return { reviewerCode: '', score: null, notes: '', confirmedAuto: false, reviewedAt: '' };
}

export function emptyBuyerDecision(): BuyerDecisionRecord {
  return { decision: 'Pending', reason: '', reshootTodo: '', decidedAt: '' };
}

export function emptyMeta(): QaDisplayMeta {
  return { resolution: '', fps: 0, codec: '', duration: '', checksum: '' };
}

export function timeInQa(createdAt: string, now = Date.now()): string {
  const start = Date.parse(createdAt);
  if (!Number.isFinite(start)) return '—';
  const mins = Math.max(0, Math.round((now - start) / 60000));
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}
