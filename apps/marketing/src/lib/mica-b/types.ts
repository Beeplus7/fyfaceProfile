import type { ChatMessage, SkillCategory } from '../mica/types';

export type { SkillCategory };

export type BuyerLevel = 0 | 1 | 2 | 3 | 4 | 5;
export type BuyerPhaseId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
export type BuyerType = 'foundation' | 'robotics' | 'enterprise' | 'research';

export const BUYER_YELLOW = '#FFE600';
export const BUYER_PILOT = '#FF8A00';

export const BUYER_TYPE_LABEL: Record<BuyerType, string> = {
  foundation: 'Foundation Model Lab',
  robotics: 'Robotics / Humanoid',
  enterprise: 'Enterprise / Industrial / Automotive',
  research: 'Research / University / Startup',
};

export const LEVEL_LABEL_B: Record<BuyerLevel, string> = {
  0: 'B0 Registered',
  1: 'B1 Verified',
  2: 'B2 Pilot Buyer',
  3: 'B3 Qualified Buyer',
  4: 'B4 Strategic Buyer',
  5: 'B5 Enterprise Partner',
};

export const GATEWAY = ['Registration', 'Verification', 'Specification', 'Pilot', 'Production'] as const;
export type GatewayStage = (typeof GATEWAY)[number];

export function gatewayFor(phase: BuyerPhaseId): GatewayStage {
  if (phase <= 1) return 'Registration';
  if (phase <= 2) return 'Verification';
  if (phase <= 6) return 'Specification';
  if (phase <= 8) return 'Pilot';
  return 'Production';
}

export const BUYER_PHASES: { id: BuyerPhaseId; t: string; mins: string }[] = [
  { id: 1, t: 'Company + verification', mins: '6 min' },
  { id: 2, t: 'Use case + compliance', mins: '8 min' },
  { id: 3, t: 'Technical specification', mins: '7 min' },
  { id: 4, t: 'First request builder', mins: '8 min' },
  { id: 5, t: 'Legal + licensing', mins: '5 min' },
  { id: 6, t: 'QA + delivery', mins: '4 min' },
  { id: 7, t: 'Budget + payment', mins: '4 min' },
  { id: 8, t: 'Pilot — 10 videos, 7 days', mins: 'fixed' },
  { id: 9, t: 'Approval + full access', mins: 'queue' },
  { id: 10, t: 'Production + Buyer UPRM', mins: 'live' },
];

export type LegalItem = {
  id: string;
  label: string;
  accepted: boolean;
  version: string;
  at?: string;
  scope: string;
};

export type CompanyMemory = {
  legalName?: string;
  registrationNumber?: string;
  country?: string;
  vat?: string;
  website?: string;
  contactName?: string;
  role?: string;
  email?: string;
  emailVerified?: boolean;
  phone?: string;
  phoneVerified?: boolean;
  spendApprover?: string;
  qaApprover?: string;
  language?: string;
  timezone?: string;
  type?: BuyerType;
  kycProvider?: string;
  kycStatus?: 'not_started' | 'in_progress' | 'passed' | 'failed';
  kycRef?: string;
  kycAt?: string;
};

export type SpecMemory = {
  resolution?: string;
  frameRate?: string;
  codec?: string;
  mount?: string;
  angle?: string;
  fov?: string;
  minDuration?: string;
  maxDuration?: string;
  bitrate?: string;
  format?: string;
  stabilisation?: boolean;
  colourStandard?: string;
  audio?: string;
  sensorSync?: string;
  metadata?: string;
  edited?: string;
  hardReject?: string;
  sampleFirst?: boolean;
};

export type TaskMemory = {
  name?: string;
  category?: SkillCategory;
  startStage?: string;
  endStage?: string;
  steps?: string;
  tools?: string;
  mustSee?: string;
  mustNotSee?: string;
  environment?: string;
  countries?: string;
  videoCount?: string;
  contributorCount?: string;
  repeats?: string;
  minLevel?: string;
  minQa?: string;
  collection?: string;
  deadline?: string;
  example?: string;
};

export type DemandMemory = {
  model?: string;
  problem?: string;
  purpose?: string;
  modelType?: string;
  tasks?: string;
  usedEgo?: boolean;
  priorDatasets?: string;
  videoKind?: string;
  sensors?: string;
  audio?: string;
  identifiablePeople?: string;
  regime?: string;
  dpa?: boolean;
  nda?: boolean;
  cannotAccept?: string;
  uselessIf?: string;
  perfectIf?: string;
  priorAudit?: string;
  roboticsNotes?: string;
  enterpriseNotes?: string;
  researchNotes?: string;
  foundationNotes?: string;
  spec: SpecMemory;
  request: TaskMemory;
};

export type LegalMemory = {
  items: LegalItem[];
  licence?: string;
  exclusiveUntil?: string;
  exclusiveTerritory?: string;
  exclusiveTasks?: string;
  resell?: boolean;
  trainCommercial?: boolean;
  trainFoundation?: boolean;
};

export type QaDeliveryMemory = {
  reviewer?: string;
  samplePct?: string;
  weighting?: string;
  threshold?: string;
  reshoot?: string;
  reviewDays?: string;
  delivery?: string;
  deliveryFormat?: string;
  packProofs?: boolean;
  tracker?: boolean;
};

export type CommercialMemory = {
  pilotBudget?: string;
  productionBudget?: string;
  pricing?: string;
  payWhen?: string;
  method?: string;
  invoiceApprover?: string;
  maxMonthly?: string;
  po?: string;
  status?: 'not_started' | 'connected' | 'needs_info';
  spendDemo?: string;
  acceptancePct?: number;
  last4?: string;
  bankName?: string;
  currency?: string;
  notifyEmail?: boolean;
  notifySms?: boolean;
  hideBuyer?: boolean;
  compactNav?: boolean;
  uiLanguage?: 'en' | 'yo' | 'sw' | 'pcm';
};

export type PilotMemory = {
  status?: 'not_started' | 'in_progress' | 'passed' | 'failed';
  videos?: number;
  days?: number;
  startedAt?: string;
  result?: string;
};

export type TodoItemB = {
  id: string;
  title: string;
  reason: string;
  priority: 'now' | 'soon' | 'later';
  system: string;
  unlocks?: string;
};

export type SpecFilter = {
  id: string;
  label: string;
  group: 'resolution' | 'fps' | 'codec' | 'mount' | 'angle';
};

export type BuyerMemory = {
  id: string;
  code: string;
  createdAt: string;
  updatedAt: string;
  phase: BuyerPhaseId;
  level: BuyerLevel;
  status: string;
  source: 'supabase' | 'local';
  company: CompanyMemory;
  demand: DemandMemory;
  legal: LegalMemory;
  qa: QaDeliveryMemory;
  commercial: CommercialMemory;
  pilot: PilotMemory;
  conversation: ChatMessage[];
  todos: TodoItemB[];
  specFilters: SpecFilter[];
  draft: boolean;
};

export const LEGAL_BANK: { id: string; label: string; scope: string }[] = [
  { id: 'L01', label: 'I have read the MyFace Buyer Agreement', scope: 'contract' },
  { id: 'L02', label: 'I have read the Privacy Notice and DPA', scope: 'privacy' },
  { id: 'L03', label: 'I understand commercial licence scope is set per sale, not assumed', scope: 'licence' },
  { id: 'L04', label: 'I have chosen Exclusive or Non-exclusive (recorded on Legal Memory)', scope: 'licence' },
  { id: 'L05', label: 'If exclusive: duration, territory and tasks are specified — or I confirm non-exclusive', scope: 'exclusivity' },
  { id: 'L06', label: 'I understand resale / sub-licence is only if the licence says so', scope: 'licence' },
  { id: 'L07', label: 'I may use licensed hours to train a commercial model only within licence scope', scope: 'use' },
  { id: 'L08', label: 'Foundation-model training that others use needs an explicit grant', scope: 'use' },
  { id: 'L09', label: 'I need proof of consent per video: version + timestamp + contributor ID', scope: 'consent-proof' },
  { id: 'L10', label: 'I need workplace permission proof where the brief requires it', scope: 'location' },
  { id: 'L11', label: 'I understand deletion / takedown process', scope: 'privacy' },
  { id: 'L12', label: 'I understand retention policy', scope: 'privacy' },
  { id: 'L13', label: 'I understand rejection / replacement policy', scope: 'qa' },
  { id: 'L14', label: 'I accept that rejected videos are not paid', scope: 'pay' },
  { id: 'L15', label: 'I accept NDA / confidentiality: buyer never sees contributor name, face or personal data — anonymised ID + Level + QA only', scope: 'confidentiality' },
  { id: 'L16', label: 'I agree to report misuse or leak', scope: 'incident' },
];

export function emptyDemand(): DemandMemory {
  return { spec: {}, request: {} };
}

export function emptyBuyer(partial?: Partial<BuyerMemory>): BuyerMemory {
  const now = new Date().toISOString();
  return {
    id: partial?.id || crypto.randomUUID(),
    code: partial?.code || `MB-${String(Math.floor(100000 + Math.random() * 900000))}`,
    createdAt: partial?.createdAt || now,
    updatedAt: now,
    phase: 1,
    level: 0,
    status: 'Registered',
    source: 'local',
    company: {},
    demand: emptyDemand(),
    legal: {
      items: LEGAL_BANK.map((c) => ({ ...c, accepted: false, version: 'v1.0' })),
    },
    qa: {},
    commercial: { status: 'not_started' },
    pilot: { status: 'not_started', videos: 10, days: 7 },
    conversation: [],
    todos: [],
    specFilters: [],
    draft: true,
    ...partial,
  };
}
