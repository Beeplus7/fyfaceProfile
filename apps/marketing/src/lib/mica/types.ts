export type Verification = 'unverified' | 'self_reported' | 'provider' | 'admin';

export type ContributorLevel = 0 | 1 | 2 | 3 | 4 | 5;

export type PhaseId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export type SkillCategory =
  | 'Automotive'
  | 'Cooking'
  | 'Carpentry'
  | 'Tailoring'
  | 'Cleaning'
  | 'Logistics'
  | 'Electrical'
  | 'Agriculture'
  | 'Manufacturing';

export type ChatRole = 'mica' | 'user' | 'system';

export type ChatMessage = {
  id: string;
  role: ChatRole;
  text: string;
  at: string;
  reaction?: string;
  saved?: SavedSlice;
};

export type SavedSlice = {
  title: string;
  rows: { k: string; v: string; note?: string }[];
};

export type IdentityMemory = {
  firstName?: string;
  surname?: string;
  displayName?: string;
  dob?: string;
  adult?: boolean;
  photo?: string;
  email?: string;
  emailVerified?: boolean;
  mobile?: string;
  mobileVerified?: boolean;
  country?: string;
  city?: string;
  language?: string;
  kycProvider?: string;
  kycStatus?: 'not_started' | 'in_progress' | 'passed' | 'failed';
  kycRef?: string;
  kycAt?: string;
  kycExpiry?: string;
  idType?: string;
  address?: string;
  workEligible?: boolean;
};

export type SkillMemory = {
  profession?: string;
  industry?: string;
  primary?: string;
  additional: string[];
  years?: number;
  employment?: string;
  qualifications?: string;
  tradeCerts?: string[];
  apprenticeship?: string;
  tools: string[];
  activities: string[];
  completeTask?: boolean;
  repeatConditions?: boolean;
  followInstructions?: boolean;
  explainStages?: boolean;
  evidence?: boolean;
  learnProtocols?: boolean;
  notAuthorised?: string;
  categories: SkillCategory[];
  verification: Record<string, Verification>;
};

export type EnvironmentMemory = {
  recordWhere?: string;
  envType?: string;
  ownControl?: boolean;
  permission?: boolean;
  employerPermits?: boolean;
  otherPeople?: boolean;
  avoidConfidential?: boolean;
  illuminated?: boolean;
  wearableSafe?: boolean;
  toolsAvailable?: string;
  otherEnvs?: boolean;
  repeatAssignments?: boolean;
  controlInterruptions?: boolean;
  supervisorOk?: boolean;
  restrictions?: string;
  excluded?: string[];
};

export type EquipmentMemory = {
  smartphone?: boolean;
  phoneModel?: string;
  os?: string;
  actionCamera?: boolean;
  cameraModel?: string;
  headMount?: boolean;
  chestMount?: boolean;
  resolutions?: string;
  frameRates?: string;
  stabilisation?: string;
  formats?: string;
  storage?: string;
  recordTime?: string;
  power?: string;
  lighting?: string;
  computer?: boolean;
  internet?: boolean;
  uploadSpeed?: string;
  largeFiles?: boolean;
  offlineThenUpload?: boolean;
  sensors?: boolean;
  needMyfaceGear?: boolean;
  acceptMyfaceGear?: boolean;
  auto: Record<string, string | boolean | number>;
};

export type ConsentItem = {
  id: string;
  label: string;
  accepted: boolean;
  version: string;
  at?: string;
  scope: string;
};

export type ConsentMemory = {
  items: ConsentItem[];
};

export type QualityMemory = {
  modules: Record<string, { done: boolean; score?: number; at?: string }>;
  knowledge: { answered: number; correct: number; at?: string };
  practical: {
    fileName?: string;
    durationSec?: number;
    scores: Record<string, number>;
    total?: number;
    gates: Record<string, 'pass' | 'fail' | 'review'>;
    status?: 'pending' | 'pass' | 'fail' | 'review';
  };
  submissions: { at: string; score: number; status: string }[];
};

export type PaymentMemory = {
  beneficiary?: string;
  country?: string;
  currency?: string;
  method?: string;
  providerRef?: string;
  taxResidency?: string;
  termsAccepted?: boolean;
  status?: 'not_started' | 'connected' | 'needs_info';
  /** Last 4 digits only — never a full account number, IBAN, or bank password. */
  last4?: string;
  bankName?: string;
  notifyEmail?: boolean;
  notifySms?: boolean;
  hideBuyer?: boolean;
  compactNav?: boolean;
  uiLanguage?: 'en' | 'yo' | 'sw' | 'pcm';
};

export type TodoItem = {
  id: string;
  title: string;
  reason: string;
  priority: 'now' | 'soon' | 'later';
  system: string;
  deadline?: string;
  done?: boolean;
  /** Which example buyer task this gap unlocks — not only which step it completes. */
  unlocks?: string;
};

export type ContributorMemory = {
  id: string;
  code: string;
  createdAt: string;
  updatedAt: string;
  phase: PhaseId;
  level: ContributorLevel;
  status: string;
  source: 'supabase' | 'local';
  identity: IdentityMemory;
  skills: SkillMemory;
  environment: EnvironmentMemory;
  equipment: EquipmentMemory;
  consents: ConsentMemory;
  quality: QualityMemory;
  payment: PaymentMemory;
  conversation: ChatMessage[];
  todos: TodoItem[];
  /** Regenerated from the five memories on every save — buyer-filter profile, not a sixth memory. */
  buyerTags: { id: string; group: string; label: string; filter: string }[];
  draft: boolean;
};

export const PHASES: { id: PhaseId; t: string; mins: string }[] = [
  { id: 1, t: 'Quick registration', mins: '3 min' },
  { id: 2, t: 'Skills + availability', mins: '6 min' },
  { id: 3, t: 'Identity + equipment', mins: '8 min' },
  { id: 4, t: 'Environment + permissions', mins: '5 min' },
  { id: 5, t: 'MICA Visual Academy', mins: '12 min' },
  { id: 6, t: 'Knowledge assessment', mins: '6 min' },
  { id: 7, t: 'Practical video gate', mins: '15 min' },
  { id: 8, t: 'Administrator approval', mins: 'queue' },
  { id: 9, t: 'Account + payout', mins: '6 min' },
  { id: 10, t: 'Eligible assignments', mins: 'live' },
];

export const CONSENT_BANK: { id: string; label: string; scope: string }[] = [
  { id: 'C01', label: 'I have read the contributor agreement', scope: 'contract' },
  { id: 'C02', label: 'I have read the privacy notice', scope: 'privacy' },
  { id: 'C03', label: 'I understand recordings may train Physical AI', scope: 'purpose' },
  { id: 'C04', label: 'I understand commercial licensing is separate from upload', scope: 'licence' },
  { id: 'C05', label: 'I have the rights to supply the recordings I submit', scope: 'ip' },
  { id: 'C06', label: 'I have permission to record at the workplace I named', scope: 'location' },
  { id: 'C07', label: 'I can obtain permission from identifiable people who appear', scope: 'participants' },
  { id: 'C08', label: 'I will not record children or unauthorised people', scope: 'safeguarding' },
  { id: 'C09', label: 'I will avoid passwords, documents and confidential screens', scope: 'confidential' },
  { id: 'C10', label: 'I will avoid customer personal information', scope: 'confidential' },
  { id: 'C11', label: 'I understand third-party IP must not be in frame without rights', scope: 'ip' },
  { id: 'C12', label: 'I understand safety comes before the take', scope: 'safety' },
  { id: 'C13', label: 'I understand hours can be accepted or rejected at the quality gate', scope: 'qa' },
  { id: 'C14', label: 'I understand payout is only for eligible licensed hours', scope: 'pay' },
  { id: 'C15', label: 'I understand resubmission and appeal routes', scope: 'qa' },
  { id: 'C16', label: 'I understand retention and deletion duties', scope: 'privacy' },
  { id: 'C17', label: 'I understand my data-protection rights', scope: 'privacy' },
  { id: 'C18', label: 'I understand licence scope is set per sale, not assumed', scope: 'licence' },
  { id: 'C19', label: 'I understand exclusivity is not the default', scope: 'licence' },
  { id: 'C20', label: 'I will report accidental or unauthorised recording', scope: 'incident' },
];

export const LEVEL_LABEL: Record<ContributorLevel, string> = {
  0: 'L0 Registered',
  1: 'L1 Identity verified',
  2: 'L2 Trained contributor',
  3: 'L3 Qualified contributor',
  4: 'L4 Advanced',
  5: 'L5 Elite specialist',
};

export function emptySkills(): SkillMemory {
  return { additional: [], tradeCerts: [], tools: [], activities: [], categories: [], verification: {} };
}

export function emptyQuality(): QualityMemory {
  return {
    modules: {},
    knowledge: { answered: 0, correct: 0 },
    practical: { scores: {}, gates: {} },
    submissions: [],
  };
}

export function emptyMemory(partial?: Partial<ContributorMemory>): ContributorMemory {
  const now = new Date().toISOString();
  return {
    id: partial?.id || crypto.randomUUID(),
    code: partial?.code || `MF-${String(Math.floor(100000 + Math.random() * 900000))}`,
    createdAt: partial?.createdAt || now,
    updatedAt: now,
    phase: 1,
    level: 0,
    status: 'Registered',
    source: 'local',
    identity: {},
    skills: emptySkills(),
    environment: {},
    equipment: { auto: {} },
    consents: {
      items: CONSENT_BANK.map((c) => ({
        ...c,
        accepted: false,
        version: 'v1.0',
      })),
    },
    quality: emptyQuality(),
    payment: { status: 'not_started' },
    conversation: [],
    todos: [],
    buyerTags: [],
    draft: true,
    ...partial,
  };
}
