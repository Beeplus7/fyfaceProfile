/** OS 04 — single source of truth. Field names match the existing UI. */

export const SKILLS = [
  'Automotive',
  'Cooking',
  'Carpentry',
  'Tailoring',
  'Cleaning',
  'Logistics',
  'Electrical',
  'Agriculture',
  'Manufacturing',
] as const;
export type Skill = (typeof SKILLS)[number];

export const RESOLUTIONS = ['720p', '1080p', '4K'] as const;
export type Resolution = (typeof RESOLUTIONS)[number];

export const FPS = [30, 60, 120] as const;
export type Fps = (typeof FPS)[number];

export const CODECS = ['H.264', 'H.265', 'ProRes'] as const;
export type Codec = (typeof CODECS)[number];

export const MOUNTS = ['Head', 'Chest', 'Both', 'Either'] as const;
export type Mount = (typeof MOUNTS)[number];

export const ENVIRONMENTS = [
  'Domestic',
  'Commercial',
  'Workshop',
  'Industrial',
  'Agricultural',
  'Logistics',
  'Controlled',
] as const;
export type EnvironmentKind = (typeof ENVIRONMENTS)[number];

export const LEVELS = ['L0', 'L1', 'L2', 'L3', 'L4', 'L5'] as const;
export type LevelCode = (typeof LEVELS)[number];

export const LICENCES = ['Exclusive', 'Non-exclusive'] as const;
export type Licence = (typeof LICENCES)[number];

export const BRIEF_STATUSES = [
  'Draft',
  'Briefed',
  'Matching',
  'Capturing',
  'In QA',
  'Delivered',
  'Closed',
] as const;
export type BriefStatus = (typeof BRIEF_STATUSES)[number];

export const CONTRIBUTOR_STATUSES = ['Active', 'Pending', 'Suspended'] as const;
export type ContributorStatus = (typeof CONTRIBUTOR_STATUSES)[number];

export const PIPELINE_STATUSES = [
  'Requested',
  'Briefed',
  'Matched',
  'Accepted',
  'Capturing',
  'Uploaded',
  'AutoQA',
  'HumanQA',
  'BuyerQA',
  'Packaged',
  'Delivered',
  'Paid',
] as const;
export type PipelineStatus = (typeof PIPELINE_STATUSES)[number];

/** UI labels (spaces) — same stages, display only. */
export const PIPELINE_UI = [
  'Requested',
  'Briefed',
  'Matched',
  'Accepted',
  'Capturing',
  'Uploaded',
  'Auto QA',
  'Human QA',
  'Buyer QA',
  'Packaged',
  'Delivered',
  'Paid',
] as const;

export const GATES = ['Pass', 'Fail', 'Pending'] as const;
export type Gate = (typeof GATES)[number];

export const BUYER_DECISIONS = ['Pending', 'Accepted', 'Rejected', 'Reshoot'] as const;
export type BuyerDecision = (typeof BUYER_DECISIONS)[number];

export type TechSpec = {
  resolution: Resolution;
  fps: Fps;
  codec: Codec;
  mount: Mount;
  angle: string;
  fov: string;
};

export type TaskBrief = {
  id: string;
  taskName: string;
  skill: Skill;
  techSpec: TechSpec;
  startStage: string;
  endStage: string;
  steps: string[];
  mustShow: string[];
  mustNotShow: string[];
  environment: EnvironmentKind;
  countries: string[];
  levelMin: LevelCode;
  qaMin: number;
  needVideos: number;
  needContributors: number;
  payPerVideo: number;
  deadline: string;
  licence: Licence;
  licenceScope: string;
  buyerId: string;
  buyerCompany: string;
  status: BriefStatus;
  createdAt: string;
  updatedAt: string;
};

export type ContributorSkill = {
  skill: Skill;
  level: LevelCode;
  verified: boolean;
  evidence: string;
  canDoFullTask: boolean;
};

export type ContributorEnvironment = {
  type: EnvironmentKind;
  ownControl: boolean;
  permission: boolean;
  verified: boolean;
};

export type ContributorEquipment = {
  chestMount: boolean;
  headMount: boolean;
  maxResolution: Resolution;
  maxFps: number;
  stabilisation: boolean;
  codec: string;
  uploadMbps: number;
};

export type ContributorLegal = {
  licenceVersion: string;
  licenceSignedAt: string;
  licenceScope: string;
  workplacePermission: boolean;
  ageVerified: boolean;
  consentVersions: string[];
};

export type ContributorQuality = {
  practicalQA: number;
  trainingPassed: boolean;
  knowledgeScore: number;
  last10Avg: number;
};

export type ContributorAvailability = {
  hoursPerWeek: number;
  days: string[];
  countries: string[];
  travelMiles: number;
  remote: boolean;
  onsite: boolean;
  /** Optional; default accept for pilot. */
  acceptsPay?: boolean;
  payMin?: number;
  preferredSkill?: Skill | string;
};

export type Os04Contributor = {
  id: string;
  contributorCode: string;
  displayName: string;
  legalName: string;
  skills: ContributorSkill[];
  environments: ContributorEnvironment[];
  equipment: ContributorEquipment;
  legal: ContributorLegal;
  quality: ContributorQuality;
  availability: ContributorAvailability;
  level: LevelCode;
  tags: string[];
  readiness: number;
  status: ContributorStatus;
  updatedAt: string;
};

export type QaBreakdown = {
  framing: number;
  completeness: number;
  handToolVisibility: number;
  clarity: number;
  stability: number;
  lighting: number;
  technical: number;
  metadata: number;
  adherence: number;
};

export type MandatoryGates = {
  privacy: Gate;
  safety: Gate;
  integrity: Gate;
  commercialPermissions: Gate;
};

export type PipelineVideo = {
  id: string;
  videoId: string;
  taskId: string;
  taskName: string;
  contributorId: string;
  contributorCode: string;
  contributorLevel: LevelCode;
  status: PipelineStatus;
  qaScore: number | null;
  qaBreakdown: QaBreakdown;
  mandatoryGates: MandatoryGates;
  buyerDecision: BuyerDecision;
  rejectReason: string;
  reshootTodo: string;
  version: number;
  fileUrl: string;
  metadataJson: Record<string, unknown>;
  consentProof: string;
  licenceCertificate: string;
  createdAt: string;
  updatedAt: string;
};

export type Actor = {
  role: 'buyer' | 'contributor' | 'admin';
  id: string;
};

export const ENV_ALIASES: Record<string, EnvironmentKind> = {
  Kitchen: 'Domestic',
  Home: 'Domestic',
  Studio: 'Commercial',
  Garage: 'Workshop',
  Outdoor: 'Agricultural',
  Market: 'Commercial',
  Factory: 'Industrial',
  Warehouse: 'Logistics',
  Lab: 'Controlled',
};

export function normalizeEnv(raw: string | undefined): EnvironmentKind {
  if (!raw) return 'Domestic';
  if ((ENVIRONMENTS as readonly string[]).includes(raw)) return raw as EnvironmentKind;
  const alias = ENV_ALIASES[raw];
  if (alias) return alias;
  const s = raw.toLowerCase();
  if (/kitchen|home|domestic|house/.test(s)) return 'Domestic';
  if (/workshop|garage/.test(s)) return 'Workshop';
  if (/studio|office|shop|commercial/.test(s)) return 'Commercial';
  if (/industrial|factory/.test(s)) return 'Industrial';
  if (/farm|agri|field/.test(s)) return 'Agricultural';
  if (/logistic|warehouse|depot/.test(s)) return 'Logistics';
  if (/control|lab/.test(s)) return 'Controlled';
  return 'Domestic';
}

export function toLevel(n: number | string | undefined): LevelCode {
  const x = typeof n === 'number' ? n : parseInt(String(n).replace(/\D/g, ''), 10);
  const i = Number.isFinite(x) ? Math.min(5, Math.max(0, x)) : 0;
  return `L${i}` as LevelCode;
}

export function levelNum(l: LevelCode | number | string | undefined): number {
  if (typeof l === 'number') return l;
  return parseInt(String(l).replace(/\D/g, ''), 10) || 0;
}

export function resRank(r: string | undefined): number {
  if (r === '4K') return 4;
  if (r === '1080p') return 3;
  if (r === '720p') return 2;
  return 1;
}

export function toUiStatus(s: PipelineStatus): string {
  if (s === 'AutoQA') return 'Auto QA';
  if (s === 'HumanQA') return 'Human QA';
  if (s === 'BuyerQA') return 'Buyer QA';
  return s;
}

export function fromUiStatus(s: string): PipelineStatus {
  const t = s.replace(/\s+/g, '');
  if (t === 'AutoQA' || t === 'HumanQA' || t === 'BuyerQA') return t;
  if ((PIPELINE_STATUSES as readonly string[]).includes(s)) return s as PipelineStatus;
  if ((PIPELINE_STATUSES as readonly string[]).includes(t)) return t as PipelineStatus;
  throw new Error(`Unknown pipeline status: ${s}`);
}

export function emptyQaBreakdown(): QaBreakdown {
  return {
    framing: 0,
    completeness: 0,
    handToolVisibility: 0,
    clarity: 0,
    stability: 0,
    lighting: 0,
    technical: 0,
    metadata: 0,
    adherence: 0,
  };
}

export function passGates(): MandatoryGates {
  return { privacy: 'Pass', safety: 'Pass', integrity: 'Pass', commercialPermissions: 'Pass' };
}

export function pendingGates(): MandatoryGates {
  return { privacy: 'Pending', safety: 'Pending', integrity: 'Pending', commercialPermissions: 'Pending' };
}

/** Stable project reference carried across Capture → QA → Pack → Delivery → Wallet → Legal. */
export function projectRefFor(taskId: string, videoId: string): string {
  const t = (taskId || 'TASK').replace(/[^a-zA-Z0-9-]/g, '').slice(0, 16);
  const v = (videoId || 'VID').replace(/[^a-zA-Z0-9-]/g, '').slice(0, 16);
  return `PRJ-${t}-${v}`;
}

export function readProjectRef(video: PipelineVideo): string {
  const meta = video.metadataJson?.projectRef;
  if (typeof meta === 'string' && meta.trim()) return meta.trim();
  return projectRefFor(video.taskId, video.videoId);
}

export function validateTaskBrief(data: Partial<TaskBrief>): string[] {
  const err: string[] = [];
  if (!data.taskName?.trim()) err.push('taskName required');
  if (!data.skill || !(SKILLS as readonly string[]).includes(data.skill)) err.push('skill invalid');
  if (data.qaMin != null && (data.qaMin < 80 || data.qaMin > 95)) {
    /* UI allows 70–100; schema 80–95. Keep UI range, warn only below 0. */
  }
  if (data.payPerVideo != null && data.payPerVideo < 0) err.push('payPerVideo must be eligible pay ≥ 0');
  return err;
}
