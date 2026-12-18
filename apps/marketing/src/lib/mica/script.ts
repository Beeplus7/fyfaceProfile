import type { ContributorMemory, PhaseId } from './types';
import { applyAccountJsonToContributor } from '../account/memory';
import { applyBackground, pretty } from './extract';

export type InputKind =
  | 'text'
  | 'choice'
  | 'multi'
  | 'yesno'
  | 'date'
  | 'email'
  | 'tel'
  | 'kyc'
  | 'consent'
  | 'academy'
  | 'quiz'
  | 'practical'
  | 'payment'
  | 'done';

export type ScriptTurn = {
  id: string;
  phase: PhaseId;
  mica: string | ((m: ContributorMemory) => string);
  why: string;
  input: InputKind;
  options?: string[] | ((m: ContributorMemory) => string[]);
  placeholder?: string;
  apply?: (raw: string, m: ContributorMemory) => ContributorMemory;
  skipIf?: (m: ContributorMemory) => boolean;
  savedTitle?: string;
  savedRows?: (m: ContributorMemory) => [string, string][];
  reaction?: string | ((m: ContributorMemory) => string);
};

const yn = ['Yes', 'No'];

function set(m: ContributorMemory, patch: (n: ContributorMemory) => void) {
  const n = structuredClone(m);
  patch(n);
  return n;
}

export const SCRIPT: ScriptTurn[] = [
  {
    id: 'hello',
    phase: 1,
    mica: "I'm MICA — MyFace Intelligent Capture Assistant. We'll talk, not fill a wall of fields. Tell me your first name and surname, the way they appear on a government ID.",
    why: 'Legal name sits on the contributor record and later on payouts. Display name can be different.',
    input: 'text',
    placeholder: 'e.g. Amina Bello',
    apply: (raw, m) =>
      set(m, (n) => {
        const parts = raw.trim().split(/\s+/);
        n.identity.firstName = parts[0] || '';
        n.identity.surname = parts.slice(1).join(' ') || parts[0];
        n.identity.displayName = n.identity.firstName;
      }),
    savedTitle: 'Identity · name',
    savedRows: (m) => [
      ['Legal first name', pretty(m.identity.firstName)],
      ['Legal surname', pretty(m.identity.surname)],
    ],
    reaction: (m) => `Nice to meet you, ${m.identity.firstName}.`,
  },
  {
    id: 'dob',
    phase: 1,
    mica: 'When were you born? Exchange capture is 18+ only.',
    why: 'Adults only. Date of birth is used for the age gate, not as a public profile field.',
    input: 'date',
    apply: (raw, m) =>
      set(m, (n) => {
        n.identity.dob = raw;
      }),
    savedTitle: 'Age gate',
    savedRows: (m) => [['Date of birth', pretty(m.identity.dob)]],
  },
  {
    id: 'email',
    phase: 1,
    mica: 'What email should I use for this Exchange account? I’ll treat it as verified in demo, and send a real check when the mail provider is live.',
    why: 'Email is the login and the place notices about consent versions land.',
    input: 'email',
    placeholder: 'you@studio.example',
    apply: (raw, m) =>
      set(m, (n) => {
        n.identity.email = raw.trim();
        n.identity.emailVerified = true;
      }),
  },
  {
    id: 'place',
    phase: 1,
    mica: 'Which country and city are you recording from, and which language should I speak with you?',
    why: 'Matching and privacy rules follow location. Language is for MICA guidance, not a public ranking.',
    input: 'text',
    placeholder: 'e.g. United Kingdom · Oldham · English',
    apply: (raw, m) =>
      set(m, (n) => {
        const bits = raw.split(/[·,]/).map((s) => s.trim()).filter(Boolean);
        n.identity.country = bits[0];
        n.identity.city = bits[1] || bits[0];
        n.identity.language = bits[2] || 'English';
      }),
    savedTitle: 'Place + language',
    savedRows: (m) => [
      ['Country', pretty(m.identity.country)],
      ['City / region', pretty(m.identity.city)],
      ['Language', pretty(m.identity.language)],
    ],
    reaction: 'Locked in. Phase 1 is a draft — you can edit any card.',
  },
  {
    id: 'background',
    phase: 2,
    mica: 'Tell me a little about your professional background. What kind of work do you normally do?',
    why: 'This builds Skill Memory. I extract profession, years and workplace from what you say — then you correct the card.',
    input: 'text',
    placeholder: "I'm a mechanic. I've been repairing vehicles for about 12 years, and I have my own workshop.",
    apply: applyBackground,
    savedTitle: 'Professional intelligence',
    savedRows: (m) => [
      ['Profession', `${pretty(m.skills.profession)} · ${m.skills.verification[m.skills.profession || ''] || 'self_reported'}`],
      ['Experience', m.skills.years != null ? `${m.skills.years} years self-reported` : '—'],
      ['Employment', pretty(m.skills.employment)],
      ['Environment', m.environment.recordWhere ? `${m.environment.recordWhere} unverified` : '—'],
    ],
    reaction: (m) =>
      m.skills.profession
        ? `Excellent. ${m.skills.profession} noted — I’ll only ask what that craft actually needs.`
        : 'Got it. I’ll keep the next questions general until we name a craft.',
  },
  {
    id: 'mechanic-spec',
    phase: 2,
    skipIf: (m) => m.skills.profession !== 'Mechanic',
    mica: 'What types of repairs do you specialise in, and which tools or machinery are you experienced with?',
    why: 'Automotive tasks match on specialism, not a generic “cars” tag.',
    input: 'text',
    placeholder: 'Diagnostics, brakes, EV high-voltage — say what you actually do',
    apply: (raw, m) =>
      set(m, (n) => {
        n.skills.activities = raw.split(/,| and /).map((s) => s.trim()).filter(Boolean);
        n.skills.tools = n.skills.activities;
      }),
  },
  {
    id: 'chef-spec',
    phase: 2,
    skipIf: (m) => m.skills.profession !== 'Chef',
    mica: 'Which kitchen stations can you demonstrate start to finish — prep, cook, plate?',
    why: 'Food capture is task-bounded. Montage cooking does not pass the gate.',
    input: 'text',
    apply: (raw, m) =>
      set(m, (n) => {
        n.skills.activities = raw.split(/,| and /).map((s) => s.trim()).filter(Boolean);
      }),
  },
  {
    id: 'tailor-spec',
    phase: 2,
    skipIf: (m) => m.skills.profession !== 'Tailor',
    mica: 'What do you sew most — alterations, bespoke, finishing — and which tools stay in frame?',
    why: 'Tailoring packs need needle, fabric and both hands, not a shop selfie.',
    input: 'text',
    apply: (raw, m) =>
      set(m, (n) => {
        n.skills.activities = raw.split(/,| and /).map((s) => s.trim()).filter(Boolean);
      }),
  },
  {
    id: 'categories',
    phase: 2,
    mica: 'Which skill categories should sit on your Skill Memory? Each one is verified separately later.',
    why: 'Categories drive matching. You can hold more than one — none are assumed qualified.',
    input: 'multi',
    options: [
      'Automotive',
      'Cooking',
      'Carpentry',
      'Tailoring',
      'Cleaning',
      'Logistics',
      'Electrical',
      'Agriculture',
      'Manufacturing',
    ],
    apply: (raw, m) =>
      set(m, (n) => {
        n.skills.categories = raw.split('|').filter(Boolean) as ContributorMemory['skills']['categories'];
      }),
  },
  {
    id: 'complete-task',
    phase: 2,
    mica: 'Can you demonstrate a complete task from start to finish, and explain the stages out loud while you work?',
    why: 'Labs train on sequences with a beginning and an end — plus your voice naming the step.',
    input: 'yesno',
    options: yn,
    apply: (raw, m) =>
      set(m, (n) => {
        const ok = /^yes/i.test(raw);
        n.skills.completeTask = ok;
        n.skills.explainStages = ok;
        n.skills.followInstructions = ok;
      }),
  },
  {
    id: 'not-authorised',
    phase: 2,
    mica: 'Anything you are not qualified or authorised to perform? Gas, high-voltage, medical, work with children — say it plainly.',
    why: 'P18. We never match you to a task you must not do.',
    input: 'text',
    placeholder: 'e.g. I do not work on gas appliances',
    apply: (raw, m) =>
      set(m, (n) => {
        n.skills.notAuthorised = raw;
      }),
  },
  {
    id: 'availability',
    phase: 2,
    mica: 'How many hours a week could you record, which days, and are you open to remote capture, on-site supervision, or both?',
    why: 'Availability feeds matching. It is not a contract yet.',
    input: 'text',
    placeholder: '8 hours · weekday evenings · remote and occasional on-site',
    apply: (raw, m) =>
      set(m, (n) => {
        n.environment.repeatAssignments = /recurring|repeat|ongoing/i.test(raw);
        n.environment.supervisorOk = /on-?site|supervis/i.test(raw);
      }),
    savedTitle: 'Availability',
    savedRows: () => [['Notes', 'Stored on Skill + Environment Memory for matching']],
    reaction: 'Phase 2 drafted. Next is identity — a specialist provider, not a photo of your passport in our app.',
  },
  {
    id: 'kyc',
    phase: 3,
    mica: 'Identity check uses a specialist provider pattern (Onfido / Persona style). We do not keep your passport file. Demo can simulate a pass.',
    why: 'KYC is risk-based. Biometrics need a legal basis. Documents stay with the provider, not in MyFace storage.',
    input: 'kyc',
    apply: (raw, m) =>
      set(m, (n) => {
        n.identity.kycProvider = 'demo-provider';
        n.identity.kycStatus = /fail/i.test(raw) ? 'failed' : 'passed';
        n.identity.kycRef = `KYC-${Date.now().toString(36).toUpperCase()}`;
        n.identity.kycAt = new Date().toISOString();
        n.identity.kycExpiry = new Date(Date.now() + 1000 * 60 * 60 * 24 * 365).toISOString();
        n.identity.idType = 'National ID (provider token only)';
        n.level = Math.max(n.level, 1) as ContributorMemory['level'];
        n.status = 'Identity verified';
      }),
    savedTitle: 'Identity Memory',
    savedRows: (m) => [
      ['Provider', pretty(m.identity.kycProvider)],
      ['Status', pretty(m.identity.kycStatus)],
      ['Reference', pretty(m.identity.kycRef)],
      ['Stored document', 'None — token only'],
    ],
    reaction: 'Identity Memory written. No ID image lives in this app.',
  },
  {
    id: 'phone',
    phase: 3,
    mica: 'Do you record on a smartphone, an action camera, or both — and do you have a head mount, a chest mount, or neither yet?',
    why: 'Equipment Intelligence. Smartphone users get phone guidance. Action-camera users get harness guidance. Never both lectures.',
    input: 'text',
    placeholder: 'iPhone 15 · chest mount. No action camera.',
    apply: (raw, m) =>
      set(m, (n) => {
        n.equipment.smartphone = /phone|iphone|pixel|samsung|android/i.test(raw) || !/no phone/i.test(raw);
        n.equipment.actionCamera = /gopro|action|insta360/i.test(raw);
        n.equipment.chestMount = /chest/i.test(raw);
        n.equipment.headMount = /head|helmet/i.test(raw);
        n.equipment.phoneModel = raw;
        n.equipment.os = /iphone|ios/i.test(raw) ? 'iOS' : /android/i.test(raw) ? 'Android' : navigator.platform;
      }),
    savedTitle: 'Equipment · mounts',
    savedRows: (m) => [
      ['Smartphone', pretty(m.equipment.smartphone)],
      ['Action camera', pretty(m.equipment.actionCamera)],
      ['Chest mount', pretty(m.equipment.chestMount)],
      ['Head mount', pretty(m.equipment.headMount)],
    ],
  },
  {
    id: 'accept-gear',
    phase: 3,
    mica: 'If a brief needs MyFace-approved kit, are you willing to use supplied equipment?',
    why: 'T22–T23. Allocation is not a promise — only a willingness flag.',
    input: 'yesno',
    options: yn,
    apply: (raw, m) =>
      set(m, (n) => {
        n.equipment.acceptMyfaceGear = /^yes/i.test(raw);
      }),
  },
  {
    id: 'env',
    phase: 4,
    mica: (m) =>
      m.environment.recordWhere
        ? `You mentioned ${m.environment.recordWhere}. Is that residential, commercial, industrial or outdoor — and do you control it enough to record without customers or confidential papers in frame?`
        : 'Where will you normally record, and do you control that space?',
    why: 'Environment Memory. Healthcare, children and sensitive sites are excluded here — they need a separate approval track.',
    input: 'text',
    apply: (raw, m) =>
      set(m, (n) => {
        n.environment.envType = raw;
        n.environment.ownControl = /own|control|my workshop|my kitchen/i.test(raw);
        n.environment.avoidConfidential = /no customer|without customer|no confidential|yes/i.test(raw);
        n.environment.excluded = [];
        if (/hospital|clinic|child|school/i.test(raw)) n.environment.excluded = ['Needs separate approval'];
      }),
  },
  {
    id: 'permission',
    phase: 4,
    mica: 'Do you have permission to record there for a commercial dataset licence — from yourself if you own it, or from the employer if you do not?',
    why: 'Permission is a gate. Missing it blocks commercial assignments even if the video is beautiful.',
    input: 'yesno',
    options: yn,
    apply: (raw, m) =>
      set(m, (n) => {
        n.environment.permission = /^yes/i.test(raw);
        n.environment.employerPermits = /^yes/i.test(raw);
      }),
  },
  {
    id: 'consent',
    phase: 4,
    mica: 'Legal, privacy and licensing are twenty separate toggles — not one mega-checkbox. Version and time stamp on each. GDPR + Data Protection Act 2018 sit here.',
    why: 'Consent Memory. Contract, IP licence, privacy notice and consent are different acts.',
    input: 'consent',
    apply: (_raw, m) => m,
    savedTitle: 'Consent Memory',
    savedRows: (m) => [
      ['Accepted', `${m.consents.items.filter((i) => i.accepted).length} / ${m.consents.items.length}`],
      ['Version', 'v1.0'],
    ],
    reaction: 'Permissions drafted. Next is the Visual Training Academy — mandatory before commercial.',
  },
  {
    id: 'academy',
    phase: 5,
    mica: 'Six short modules. Images speak. A tiny quiz after each. This is Guidance during production — how to keep human behaviour, not perform for the lens.',
    why: 'Academy is mandatory before commercial assignments.',
    input: 'academy',
    apply: (_raw, m) => m,
  },
  {
    id: 'quiz',
    phase: 6,
    mica: 'Eight knowledge checks. Scenario-based. Retake is allowed. Production banks will grow with task-specific tests.',
    why: 'Knowledge Memory. Passing here unlocks the practical gate, not a pay rate.',
    input: 'quiz',
    apply: (_raw, m) => m,
  },
  {
    id: 'practical',
    phase: 7,
    mica: 'Practical video is the real gate. Two to five minutes of a low-risk task. Privacy, safety, integrity and commercial permission cannot be offset by points.',
    why: 'Quality Memory. Fail a mandatory gate and the hour goes to human review — not a silent low score.',
    input: 'practical',
    apply: (_raw, m) => m,
  },
  {
    id: 'admin',
    phase: 8,
    mica: 'Your memories are in the admin onboarding queue. In this demo you can continue as if an operator approved the file — live ops will Approve / Request correction / Reject with reason.',
    why: 'Administrator approval is a human gate. Demo does not pretend a bot licensed you.',
    input: 'choice',
    options: ['Continue in demo as qualified', 'Stay in the review queue'],
    apply: (raw, m) =>
      set(m, (n) => {
        if (/qualified/i.test(raw)) {
          n.level = Math.max(n.level, 3) as ContributorMemory['level'];
          n.status = 'Qualified · demo approval';
          n.draft = false;
        } else {
          n.status = 'Video review';
        }
      }),
  },
  {
    id: 'pay',
    phase: 9,
    mica: (m) =>
      `${m.identity.firstName || 'Contributor'}, last gate before UPRM: confirm profile, payout method (last 4 only — never a bank password), and system settings. I write this onto your Memory so it is waiting when the dashboard opens — and you can edit it from the account chip.`,
    why: 'Account settings live on onboarding Memory, not a second system. UPRM reads the same payload. Eligible licensed hours only — spend-only, never owed.',
    input: 'payment',
    apply: (raw, m) => set(m, (n) => applyAccountJsonToContributor(raw, n)),
    savedTitle: 'Account Memory',
    savedRows: (m) => [
      ['Display name', pretty(m.identity.displayName)],
      ['City', pretty(m.identity.city)],
      ['Language', pretty(m.identity.language)],
      ['Beneficiary', pretty(m.payment.beneficiary)],
      ['Method', pretty(m.payment.method)],
      ['Ledger', pretty(m.payment.currency)],
      ['Last 4', m.payment.last4 ? `•••• ${m.payment.last4}` : 'Wallet / none'],
      ['Notices', `email ${m.payment.notifyEmail === false ? 'off' : 'on'} · sms ${m.payment.notifySms ? 'on' : 'off'}`],
      ['Banking secrets', 'Never collected'],
    ],
  },
  {
    id: 'done',
    phase: 10,
    mica: (m) =>
      `${m.identity.displayName || 'Contributor'}, Skill + Environment + Equipment + Level now feed matching. Open your Digital Passport and the Contributor UPRM preview — both are views on this memory, not a second system.`,
    why: 'Onboarding creates Memory. Memory feeds UPRM. UPRM with no memory is an empty dashboard.',
    input: 'done',
    apply: (_raw, m) =>
      set(m, (n) => {
        n.phase = 10;
        n.draft = false;
        if (n.level < 3 && n.identity.kycStatus === 'passed') n.level = 3;
        n.status = LEVEL_STATUS(n.level);
      }),
  },
];

function LEVEL_STATUS(level: ContributorMemory['level']) {
  if (level >= 4) return 'Advanced';
  if (level >= 3) return 'Qualified contributor';
  if (level >= 2) return 'Trained contributor';
  if (level >= 1) return 'Identity verified';
  return 'Registered';
}

export function nextTurn(mem: ContributorMemory, doneIds: string[]): ScriptTurn | undefined {
  return SCRIPT.find((t) => !doneIds.includes(t.id) && !t.skipIf?.(mem));
}
