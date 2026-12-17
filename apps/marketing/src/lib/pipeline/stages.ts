/** Journey map stages — shared by Timeline Pad + API timeline builder. */

export const PIPELINE_STAGE_DEFS = [
  { key: 'posted', name: 'Admin Posted', code: 'Pipeline', os: '04' },
  { key: 'matched', name: 'UPRM Matched', code: 'UPRM', os: '04' },
  { key: 'accepted', name: 'Accepted', code: 'You', os: '04' },
  { key: 'capture', name: 'Capture', code: 'OS05', os: '05' },
  { key: 'qa', name: 'QA', code: 'OS06', os: '06' },
  { key: 'packaging', name: 'Packaging', code: 'OS07', os: '07' },
  { key: 'delivery', name: 'Delivery', code: 'OS08', os: '08' },
  { key: 'payments', name: 'Payments Eligible', code: 'OS09', os: '09' },
  { key: 'legal', name: 'Legal Proof', code: 'OS10', os: '10' },
] as const;

export type PipelineStatus =
  | 'posted'
  | 'matched'
  | 'accepted'
  | 'capture_in_progress'
  | 'capture_paused'
  | 'capture_done'
  | 'qa_in_progress'
  | 'qa_done'
  | 'packaging'
  | 'packaged'
  | 'delivered'
  | 'payments_eligible'
  | 'legal_proof'
  | 'rejected'
  | 'expired';

const STATUS_ORDER: PipelineStatus[] = [
  'posted',
  'matched',
  'accepted',
  'capture_in_progress',
  'capture_paused',
  'capture_done',
  'qa_in_progress',
  'qa_done',
  'packaging',
  'packaged',
  'delivered',
  'payments_eligible',
  'legal_proof',
];

export function statusRank(s: PipelineStatus): number {
  const i = STATUS_ORDER.indexOf(s);
  return i < 0 ? 0 : i;
}

export function stageIndexForStatus(status: PipelineStatus): number {
  if (status === 'posted') return 0;
  if (status === 'matched') return 1;
  if (status === 'accepted') return 2;
  if (status === 'capture_in_progress' || status === 'capture_paused') return 3;
  if (status === 'capture_done') return 4;
  if (status === 'qa_in_progress') return 4;
  if (status === 'qa_done') return 5;
  if (status === 'packaging') return 5;
  if (status === 'packaged') return 6;
  if (status === 'delivered') return 7;
  if (status === 'payments_eligible') return 8;
  if (status === 'legal_proof') return 9;
  return 2;
}

export const HANDOFF_TARGETS: Record<string, PipelineStatus> = {
  capture_done: 'capture_done',
  qa_start: 'qa_in_progress',
  qa_done: 'qa_done',
  packaging: 'packaging',
  packaged: 'packaged',
  delivered: 'delivered',
  payments_eligible: 'payments_eligible',
  legal_proof: 'legal_proof',
};

export const REQUIRED_BEFORE_HANDOFF: Record<string, PipelineStatus[]> = {
  capture_done: ['accepted', 'capture_in_progress', 'capture_paused'],
  qa_done: ['capture_done', 'qa_in_progress'],
  packaged: ['qa_done', 'packaging'],
  delivered: ['packaged'],
  payments_eligible: ['delivered'],
  legal_proof: ['payments_eligible'],
};

export function gateForOs(status: PipelineStatus, os: string): { allowed: boolean; reason: string } {
  const osNum = os.replace(/\D/g, '');
  const min: Record<string, PipelineStatus> = {
    '05': 'accepted',
    '06': 'capture_done',
    '07': 'qa_done',
    '08': 'packaged',
    '09': 'delivered',
    '10': 'delivered',
  };
  const need = min[osNum];
  if (!need) return { allowed: true, reason: '' };
  if (statusRank(status) < statusRank(need)) {
    return {
      allowed: false,
      reason: `Pipeline is ${status}. Complete the prior step before opening OS ${osNum}.`,
    };
  }
  if (['rejected', 'expired'].includes(status)) {
    return { allowed: false, reason: `This pipeline is ${status}.` };
  }
  return { allowed: true, reason: '' };
}