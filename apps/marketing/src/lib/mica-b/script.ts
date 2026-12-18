import type { BuyerMemory, BuyerPhaseId, BuyerType, SkillCategory } from './types';
import { BUYER_TYPE_LABEL } from './types';
import { applyAccountJsonToBuyer } from '../account/memory';
import { pretty } from '../mica/extract';

export type InputKindB =
  | 'text'
  | 'choice'
  | 'multi'
  | 'yesno'
  | 'email'
  | 'tel'
  | 'verify'
  | 'legal'
  | 'pay'
  | 'pilot'
  | 'done';

export type ScriptTurnB = {
  id: string;
  phase: BuyerPhaseId;
  mica: string | ((m: BuyerMemory) => string);
  why: string;
  input: InputKindB;
  options?: string[] | ((m: BuyerMemory) => string[]);
  placeholder?: string;
  apply?: (raw: string, m: BuyerMemory) => BuyerMemory;
  skipIf?: (m: BuyerMemory) => boolean;
  savedTitle?: string;
  savedRows?: (m: BuyerMemory) => [string, string][];
  reaction?: string | ((m: BuyerMemory) => string);
};

const yn = ['Yes', 'No'];
const CATEGORIES: SkillCategory[] = [
  'Automotive',
  'Cooking',
  'Carpentry',
  'Tailoring',
  'Cleaning',
  'Logistics',
  'Electrical',
  'Agriculture',
  'Manufacturing',
];

function set(m: BuyerMemory, patch: (n: BuyerMemory) => void) {
  const n = structuredClone(m);
  patch(n);
  return n;
}

function typeFrom(raw: string): BuyerType {
  if (/foundation/i.test(raw)) return 'foundation';
  if (/robot/i.test(raw)) return 'robotics';
  if (/enterprise|industrial|automotive/i.test(raw)) return 'enterprise';
  return 'research';
}

export const SCRIPT_B: ScriptTurnB[] = [
  {
    id: 'hello',
    phase: 1,
    mica: "I'm MICA — I'll help you specify the exact data your model needs, so we only collect what you can actually use. Tell me — what are you training, and what does it need to see?",
    why: 'Demand Memory starts here. Company name can wait one beat — the useless-data filter is the point.',
    input: 'text',
    placeholder: 'e.g. A manipulation policy. It needs to see hands, gripper and the tote from second 0.',
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.model = raw;
        n.demand.problem = raw;
      }),
    savedTitle: 'Demand · first pass',
    savedRows: (m) => [
      ['Training', pretty(m.demand.model)],
    ],
    reaction: "Good. We'll make that precise. Who are we contracting with?",
  },
  {
    id: 'company',
    phase: 1,
    mica: 'What company are we working with, and who on your side can approve spend and QA? I’ll save them as approvers so nothing gets stuck later.',
    why: 'B01, B10, B11. Approvers live on Company Memory so invoices and QA never wait on a nameless inbox.',
    input: 'text',
    placeholder: 'Northgrid Robotics · spend: Amira Khan (CFO) · QA: Priya Shah',
    apply: (raw, m) =>
      set(m, (n) => {
        n.company.legalName = raw.split(/[·,]/)[0]?.trim() || raw.trim();
        const spend = raw.match(/spend[:\s]+([^·,]+)/i);
        const qa = raw.match(/qa[:\s]+([^·,]+)/i);
        if (spend) n.company.spendApprover = spend[1].trim();
        if (qa) n.company.qaApprover = qa[1].trim();
        if (!n.company.spendApprover && /cfo|finance|director/i.test(raw)) n.company.spendApprover = raw;
      }),
    savedTitle: 'Company · name + approvers',
    savedRows: (m) => [
      ['Legal name', pretty(m.company.legalName)],
      ['Spend approver', pretty(m.company.spendApprover)],
      ['QA approver', pretty(m.company.qaApprover)],
    ],
  },
  {
    id: 'registry',
    phase: 1,
    mica: (m) =>
      `Registration number and country of incorporation for ${m.company.legalName || 'the company'}? VAT / tax ID if you have one.`,
    why: 'B02–B04. Registry identity, not a passport photo. Documents stay with the provider at verification.',
    input: 'text',
    placeholder: '13844021 · United Kingdom · GB123456789',
    apply: (raw, m) =>
      set(m, (n) => {
        n.company.registrationNumber = raw.match(/\d{6,}/)?.[0] || raw.split(/[·,]/)[0]?.trim();
        n.company.country = /nigeria|ng\b/i.test(raw)
          ? 'Nigeria'
          : /united states|usa|us\b/i.test(raw)
            ? 'United States'
            : /uk|united kingdom|england/i.test(raw)
              ? 'United Kingdom'
              : raw;
        const vat = raw.match(/\b([A-Z]{2})?\s?\d{8,12}\b/);
        if (vat && vat[0] !== n.company.registrationNumber) n.company.vat = vat[0];
      }),
    savedTitle: 'Company · registry',
    savedRows: (m) => [
      ['Number', pretty(m.company.registrationNumber)],
      ['Country', pretty(m.company.country)],
      ['VAT / tax', pretty(m.company.vat)],
    ],
  },
  {
    id: 'web',
    phase: 1,
    mica: 'Company website?',
    why: 'B05. Public site is part of the buyer record, not a marketing opt-in.',
    input: 'text',
    placeholder: 'https://',
    apply: (raw, m) =>
      set(m, (n) => {
        n.company.website = raw.trim();
      }),
  },
  {
    id: 'contact',
    phase: 1,
    mica: 'Your full name and job title — the primary contact, not the generic inbox.',
    why: 'B06–B07.',
    input: 'text',
    placeholder: 'Priya Shah · Head of Data',
    apply: (raw, m) =>
      set(m, (n) => {
        const [name, role] = raw.split(/[·,–-]/).map((s) => s.trim());
        n.company.contactName = name || raw.trim();
        n.company.role = role;
      }),
    savedTitle: 'Primary contact',
    savedRows: (m) => [
      ['Name', pretty(m.company.contactName)],
      ['Role', pretty(m.company.role)],
    ],
  },
  {
    id: 'email',
    phase: 1,
    mica: 'Work email? I’ll treat this as the verified channel for briefs and QA.',
    why: 'B08. Work email, not a personal Gmail if you can help it.',
    input: 'email',
    placeholder: 'you@company.com',
    apply: (raw, m) =>
      set(m, (n) => {
        n.company.email = raw.trim();
        n.company.emailVerified = raw.includes('@');
      }),
  },
  {
    id: 'phone',
    phase: 1,
    mica: 'Work phone?',
    why: 'B09.',
    input: 'tel',
    placeholder: '+44 …',
    apply: (raw, m) =>
      set(m, (n) => {
        n.company.phone = raw.trim();
        n.company.phoneVerified = raw.replace(/\D/g, '').length >= 8;
      }),
  },
  {
    id: 'approvers',
    phase: 1,
    mica: (m) =>
      m.company.spendApprover && m.company.qaApprover
        ? `I have spend · ${m.company.spendApprover} and QA · ${m.company.qaApprover}. Confirm, or name the people again.`
        : 'Who is authorised to approve spend, and who is authorised to approve QA? Two names if they are different.',
    why: 'B10–B11. If these are empty, production stalls on invoices and rejects.',
    input: 'text',
    skipIf: (m) => Boolean(m.company.spendApprover && m.company.qaApprover),
    apply: (raw, m) =>
      set(m, (n) => {
        const parts = raw.split(/[·,/]| and /i).map((s) => s.trim()).filter(Boolean);
        n.company.spendApprover = parts[0] || raw;
        n.company.qaApprover = parts[1] || parts[0];
      }),
  },
  {
    id: 'locale',
    phase: 1,
    mica: 'Preferred language and timezone?',
    why: 'B12.',
    input: 'text',
    placeholder: 'English · Europe/London',
    apply: (raw, m) =>
      set(m, (n) => {
        n.company.language = /yoruba|hausa|igbo/i.test(raw) ? raw : 'English';
        n.company.timezone = /lagos|waf/i.test(raw) ? 'Africa/Lagos' : /eastern|new york/i.test(raw) ? 'America/New_York' : 'Europe/London';
        if (/:/.test(raw) || /\//.test(raw)) {
          const bit = raw.split(/[·,]/)[1];
          if (bit) n.company.timezone = bit.trim();
        }
      }),
  },
  {
    id: 'verify',
    phase: 1,
    mica: 'Company verification uses a registry-provider pattern (Companies House / equivalent). We store a token and match result — not your filing bundle.',
    why: 'Mirror of contributor KYC. Identity of the company, not a director’s passport in our app.',
    input: 'verify',
    apply: (raw, m) =>
      set(m, (n) => {
        n.company.kycProvider = 'demo-registry';
        n.company.kycStatus = /fail/i.test(raw) ? 'failed' : 'passed';
        n.company.kycRef = `ORG-${Date.now().toString(36).toUpperCase()}`;
        n.company.kycAt = new Date().toISOString();
        n.level = Math.max(n.level, 1) as BuyerMemory['level'];
        n.status = 'Company verified';
      }),
    savedTitle: 'Company Memory · verification',
    savedRows: (m) => [
      ['Provider', pretty(m.company.kycProvider)],
      ['Status', pretty(m.company.kycStatus)],
      ['Reference', pretty(m.company.kycRef)],
      ['Filings stored', 'None — token only'],
    ],
    reaction: 'Verified. One answer next changes every question after it.',
  },
  {
    id: 'type',
    phase: 1,
    mica: 'What kind of buyer are you? Foundation model lab, robotics / humanoid, enterprise / industrial / automotive, or research / university / startup?',
    why: 'B14. This is Mechanic vs Chef for buyers. Robotics gets embodiment questions. Enterprise gets SOP. University gets academic licence.',
    input: 'choice',
    options: [
      BUYER_TYPE_LABEL.foundation,
      BUYER_TYPE_LABEL.robotics,
      BUYER_TYPE_LABEL.enterprise,
      BUYER_TYPE_LABEL.research,
    ],
    apply: (raw, m) =>
      set(m, (n) => {
        n.company.type = typeFrom(raw);
      }),
    savedTitle: 'Buyer type',
    savedRows: (m) => [['Type', m.company.type ? BUYER_TYPE_LABEL[m.company.type] : '—']],
    reaction: (m) =>
      m.company.type === 'robotics'
        ? 'Robotics path. I’ll ask about embodiment and sensors — not SOP binders.'
        : m.company.type === 'enterprise'
          ? 'Enterprise path. I’ll ask about SOP and site rules — not foundation-scale hours.'
          : m.company.type === 'research'
            ? 'Research path. Ethics, academic licence, publication. Not a factory SLA.'
            : 'Foundation path. Scale and diversity matter. Pilot still comes before a bulk order.',
  },

  {
    id: 'purpose',
    phase: 2,
    mica: 'Is this for commercial use, research, or internal only?',
    why: 'U03. Licence scope later must match this answer.',
    input: 'choice',
    options: ['Commercial', 'Research', 'Internal'],
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.purpose = raw;
      }),
  },
  {
    id: 'modeltype',
    phase: 2,
    mica: 'What type of model? Vision, robotics / embodied AI, video generation, or other?',
    why: 'U04.',
    input: 'choice',
    options: ['Vision', 'Robotics / Embodied AI', 'Video generation', 'Other'],
    skipIf: (m) => m.company.type === 'robotics',
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.modelType = raw;
        if (m.company.type === 'robotics') n.demand.modelType = 'Robotics / Embodied AI';
      }),
  },
  {
    id: 'tasks5',
    phase: 2,
    mica: 'List the top five tasks the model needs to learn — short names are fine.',
    why: 'U05. These become request seeds, not a catalogue.',
    input: 'text',
    placeholder: '1. Pick tote  2. Scan  3. Place  4. Exception  5. Close-out',
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.tasks = raw;
      }),
  },
  {
    id: 'robotics',
    phase: 2,
    mica: 'Embodiment: humanoid, manipulator, mobile base? Teleop, autonomous, or mixed? Which sensors must sync with the video?',
    why: 'Robotics-only. Contributor matching will need IMU/timestamp flags if you say yes here.',
    input: 'text',
    skipIf: (m) => m.company.type !== 'robotics',
    placeholder: '7-DoF arm · mixed teleop · IMU + timestamps',
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.roboticsNotes = raw;
        n.demand.sensors = raw;
        n.demand.modelType = 'Robotics / Embodied AI';
      }),
    savedTitle: 'Robotics extras',
    savedRows: (m) => [['Embodiment / sensors', pretty(m.demand.roboticsNotes)]],
  },
  {
    id: 'enterprise',
    phase: 2,
    mica: 'Do you have an SOP or station document the capture must follow? Any site access, shift, or safety rule we must write into the brief?',
    why: 'Enterprise-only. SOP becomes metadata, not a vibe.',
    input: 'text',
    skipIf: (m) => m.company.type !== 'enterprise',
    placeholder: 'SOP-14 torque sequence · PPE on · no customer areas',
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.enterpriseNotes = raw;
      }),
    savedTitle: 'Enterprise SOP',
    savedRows: (m) => [['SOP / site', pretty(m.demand.enterpriseNotes)]],
  },
  {
    id: 'research',
    phase: 2,
    mica: 'Ethics board, student researchers, publication plan — anything that constrains how we can licence or anonymise?',
    why: 'University / research-only. Academic licence is not a commercial grant.',
    input: 'text',
    skipIf: (m) => m.company.type !== 'research',
    placeholder: 'Department ethics approved · no faces · paper next year',
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.researchNotes = raw;
        n.demand.purpose = n.demand.purpose || 'Research';
      }),
    savedTitle: 'Research extras',
    savedRows: (m) => [['Ethics / publication', pretty(m.demand.researchNotes)]],
  },
  {
    id: 'foundation',
    phase: 2,
    mica: 'Foundation training: how broad is the task mix, and will other teams or customers use the resulting model? Pilot still comes before a bulk hour order.',
    why: 'Foundation-only. L08 later — training a model others use needs an explicit grant.',
    input: 'text',
    skipIf: (m) => m.company.type !== 'foundation',
    placeholder: 'Broad household + trades mix · internal weights only for now',
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.foundationNotes = raw;
      }),
  },
  {
    id: 'formats',
    phase: 2,
    mica: 'Raw video, processed, or both? Sensor data (IMU / GPS / timestamps / depth)? Audio — yes, no, or optional?',
    why: 'U08–U10.',
    input: 'text',
    placeholder: 'Raw + timestamps · audio optional · no depth',
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.videoKind = /processed/i.test(raw) && /raw/i.test(raw) ? 'Both' : /processed/i.test(raw) ? 'Processed' : 'Raw video';
        n.demand.audio = /no audio|without audio/i.test(raw) ? 'No' : /optional/i.test(raw) ? 'Optional' : /audio/i.test(raw) ? 'Yes' : 'Optional';
        n.demand.sensors = n.demand.sensors || raw;
      }),
    savedTitle: 'Formats',
    savedRows: (m) => [
      ['Video', pretty(m.demand.videoKind)],
      ['Audio', pretty(m.demand.audio)],
      ['Sensors', pretty(m.demand.sensors)],
    ],
  },
  {
    id: 'people',
    phase: 2,
    mica: 'Do you need identifiable people in frame? If yes, what consent proof? And do you operate under GDPR / UK Data Protection Act? DPA? NDA before samples?',
    why: 'U11–U14. Buyer never sees contributor name or face in the UPRM — anonymised ID + Level + QA.',
    input: 'text',
    placeholder: 'No faces · GDPR + UK DPA · DPA yes · NDA before samples',
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.identifiablePeople = raw;
        n.demand.regime = /gdpr/i.test(raw) ? 'GDPR + UK DPA' : /uk/i.test(raw) ? 'UK Data Protection Act 2018' : raw;
        n.demand.dpa = /dpa/i.test(raw) && !/no dpa/i.test(raw);
        n.demand.nda = /nda/i.test(raw) && !/no nda/i.test(raw);
      }),
  },
  {
    id: 'cannot',
    phase: 2,
    mica: 'Tasks or environments you cannot accept — children, healthcare, faces, customer screens?',
    why: 'U15. Exclusion list is a gate, not a preference.',
    input: 'text',
    placeholder: 'No children, no healthcare, no faces, no customer PII',
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.cannotAccept = raw;
      }),
  },
  {
    id: 'useless',
    phase: 2,
    mica: "If I gave you 100 hours tomorrow, what would make you say 'this is useless'? Tell me that first — so we never collect it.",
    why: 'U16. Gold. This sentence saves the capture network from the wrong hour.',
    input: 'text',
    placeholder: 'Any blur on the tool · any face · any incomplete sequence',
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.uselessIf = raw;
        n.demand.spec.hardReject = n.demand.spec.hardReject || raw;
      }),
    savedTitle: 'Useless-if (U16)',
    savedRows: (m) => [['Never collect', pretty(m.demand.uselessIf)]],
    reaction: 'Written on Demand Memory. Spec and QA will quote it.',
  },
  {
    id: 'perfect',
    phase: 2,
    mica: 'And what would make the dataset perfect?',
    why: 'U17. The positive of U16.',
    input: 'text',
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.perfectIf = raw;
      }),
  },
  {
    id: 'audit',
    phase: 2,
    mica: 'Have you been rejected or audited before for dataset licensing? What happened?',
    why: 'U18. Optional honesty — it changes our DPA pack, not your score.',
    input: 'text',
    placeholder: 'No / yes — tell me the shape, not the gossip',
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.priorAudit = raw;
      }),
  },

  {
    id: 'resfps',
    phase: 3,
    mica: 'Spec sheet — this flows down to contributors. Resolution: 720p, 1080p, 4K, or mixed? Frame rate: 30, 60, or 120?',
    why: 'S01–S02. If you want 4K60, a 1080p30 contributor will not match. That is the filter.',
    input: 'text',
    placeholder: '1080p · 30fps',
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.spec.resolution = /4k|2160/i.test(raw) ? '4K' : /720/i.test(raw) ? '720p' : /mixed/i.test(raw) ? 'Mixed' : '1080p';
        n.demand.spec.frameRate = /120/i.test(raw) ? '120fps' : /60/i.test(raw) ? '60fps' : '30fps';
      }),
    savedTitle: 'Spec · S01–S02',
    savedRows: (m) => [
      ['Resolution', pretty(m.demand.spec.resolution)],
      ['Frame rate', pretty(m.demand.spec.frameRate)],
    ],
  },
  {
    id: 'codec',
    phase: 3,
    mica: 'Codec — H.264, H.265, ProRes? Container MP4, MOV, other?',
    why: 'S03, S09.',
    input: 'choice',
    options: ['H.264 / MP4', 'H.265 / MP4', 'ProRes / MOV'],
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.spec.codec = /265|hevc/i.test(raw) ? 'H.265' : /prores/i.test(raw) ? 'ProRes' : 'H.264';
        n.demand.spec.format = /mov/i.test(raw) ? 'MOV' : 'MP4';
      }),
  },
  {
    id: 'mount',
    phase: 3,
    mica: 'Camera mount: head, chest, both, or either? Angle: 45° down, straight, or your spec? Field of view: wide or standard?',
    why: 'S04–S06. Maps to contributor T06–T07. Either = chest OR head. Both = must have both.',
    input: 'text',
    placeholder: 'Chest-mount · 45° down · standard FOV',
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.spec.mount = /head/i.test(raw) && /chest/i.test(raw)
          ? 'Both'
          : /either|any/i.test(raw)
            ? 'Either'
            : /head/i.test(raw)
              ? 'Head-mount'
              : 'Chest-mount';
        n.demand.spec.angle = /straight/i.test(raw) ? 'Straight' : /45/.test(raw) ? '45° down' : raw;
        n.demand.spec.fov = /wide/i.test(raw) ? 'Wide' : 'Standard';
      }),
    savedTitle: 'Spec · S04–S06 (match filters)',
    savedRows: (m) => [
      ['Mount', pretty(m.demand.spec.mount)],
      ['Angle', pretty(m.demand.spec.angle)],
      ['FOV', pretty(m.demand.spec.fov)],
    ],
  },
  {
    id: 'duration',
    phase: 3,
    mica: 'Min and max duration per clip? Stabilisation required? Colour / exposure standard?',
    why: 'S07, S10, S11.',
    input: 'text',
    placeholder: '2–5 min · stabilisation yes · natural light ok',
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.spec.minDuration = raw;
        n.demand.spec.stabilisation = !/no stab/i.test(raw);
        n.demand.spec.colourStandard = raw;
      }),
  },
  {
    id: 'reject',
    phase: 3,
    mica: (m) =>
      `Hard reject rule? You already said useless-if: “${(m.demand.uselessIf || 'not set').slice(0, 80)}”. Add the capture version — e.g. any blur = reject, any face = reject.`,
    why: 'S16. Same sentence as U16, now a gate on the spec sheet.',
    input: 'text',
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.spec.hardReject = raw;
      }),
  },
  {
    id: 'sample',
    phase: 3,
    mica: 'Can we show you a sample to validate spec before full production? (The pilot is that sample — 10 videos, 7 days.)',
    why: 'S17. Pilot first. No £50k request on Day 1 without a pilot.',
    input: 'yesno',
    options: yn,
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.spec.sampleFirst = /^yes/i.test(raw);
      }),
    reaction: "Let's build the first request. It does not have to be perfect — the pilot will correct it.",
  },

  {
    id: 'taskname',
    phase: 4,
    mica: "Let’s build your first request together. Don’t worry about being perfect — we’ll run a 10-video pilot and you’ll correct the spec from real videos, not from guessing. Task name, and skill category?",
    why: 'T01–T02. Category is a contributor skill filter.',
    input: 'text',
    placeholder: 'Replace brake pads — Ford Focus 2018 · Automotive',
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.request.name = raw.split(/[·,]/)[0]?.trim() || raw;
        const cat = CATEGORIES.find((c) => new RegExp(c, 'i').test(raw));
        n.demand.request.category = cat;
      }),
    savedTitle: 'First request · name',
    savedRows: (m) => [
      ['Task', pretty(m.demand.request.name)],
      ['Category', pretty(m.demand.request.category)],
    ],
  },
  {
    id: 'category',
    phase: 4,
    mica: 'Pick the skill category if I missed it.',
    why: 'T02. Required for matching.',
    input: 'choice',
    options: CATEGORIES,
    skipIf: (m) => Boolean(m.demand.request.category),
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.request.category = raw as SkillCategory;
      }),
  },
  {
    id: 'startend',
    phase: 4,
    mica: 'What must be visible at second 0, and what must be visible at the end?',
    why: 'T03–T04. Completeness gate.',
    input: 'text',
    placeholder: 'Start: cold pads + tools laid out. End: wheel on, torque done, hands off.',
    apply: (raw, m) =>
      set(m, (n) => {
        const [a, b] = raw.split(/end[:\-]/i);
        n.demand.request.startStage = (a || raw).replace(/^start[:\-]\s*/i, '').trim();
        n.demand.request.endStage = (b || '').trim() || raw;
      }),
  },
  {
    id: 'steps',
    phase: 4,
    mica: 'Steps 1–2–3–4–5 in order. Tools that must be visible. What must be in frame (hands / tool / work area / all) and what must not (faces, customers, plates, screens, children, docs)?',
    why: 'T05–T08.',
    input: 'text',
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.request.steps = raw;
        n.demand.request.tools = raw;
        n.demand.request.mustSee = /all/i.test(raw) ? 'All' : raw;
        n.demand.request.mustNotSee = n.demand.cannotAccept || 'Faces, children, confidential screens';
      }),
  },
  {
    id: 'envgeo',
    phase: 4,
    mica: 'Environment: domestic, commercial, workshop, industrial, agricultural, logistics, or controlled? Countries: UK, Nigeria, both, other?',
    why: 'T09–T10.',
    input: 'text',
    placeholder: 'Workshop · UK + Nigeria',
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.request.environment = raw;
        n.demand.request.countries = /both|uk.*nigeria|nigeria.*uk/i.test(raw)
          ? 'UK + Nigeria'
          : /nigeria/i.test(raw)
            ? 'Nigeria'
            : /uk|united kingdom/i.test(raw)
              ? 'UK'
              : raw;
      }),
  },
  {
    id: 'volume',
    phase: 4,
    mica: 'How many videos, how many contributors, repeats per contributor? Minimum contributor level — L3, L4, L5? QA minimum — 80, 85, 90, 95?',
    why: 'T11–T13. Level and QA are match filters alongside S01–S05.',
    input: 'text',
    placeholder: '10 videos · 3 contributors · 2 repeats · L3 · QA 90',
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.request.videoCount = raw.match(/(\d+)\s*video/i)?.[1] || '10';
        n.demand.request.contributorCount = raw.match(/(\d+)\s*contributor/i)?.[1] || '3';
        n.demand.request.minLevel = /l5/i.test(raw) ? 'L5' : /l4/i.test(raw) ? 'L4' : 'L3';
        n.demand.request.minQa = raw.match(/\b(80|85|90|95)\b/)?.[1] || '90';
      }),
    savedTitle: 'Volume + gates',
    savedRows: (m) => [
      ['Videos', pretty(m.demand.request.videoCount)],
      ['Min level', pretty(m.demand.request.minLevel)],
      ['Min QA', pretty(m.demand.request.minQa)],
    ],
  },
  {
    id: 'mode',
    phase: 4,
    mica: 'Remote capture, or supervised / on-site? Deadline? Can you attach an example video or SOP later?',
    why: 'T14–T16.',
    input: 'text',
    placeholder: 'Remote is fine · 7-day pilot · SOP to follow',
    apply: (raw, m) =>
      set(m, (n) => {
        n.demand.request.collection = /on-?site|supervis/i.test(raw) ? 'Supervised / on-site' : 'Remote';
        n.demand.request.deadline = /7/.test(raw) ? '7-day pilot' : raw;
        n.demand.request.example = raw;
      }),
  },

  {
    id: 'legal',
    phase: 5,
    mica: 'Legal and licensing are sixteen separate toggles — not one mega-checkbox. Version and timestamp on each. Buyer never sees contributor name, face or personal data.',
    why: 'L01–L16. Contract, licence, privacy, confidentiality are different acts.',
    input: 'legal',
    apply: (_raw, m) => m,
    savedTitle: 'Legal Memory',
    savedRows: (m) => [
      ['Accepted', `${m.legal.items.filter((i) => i.accepted).length} / ${m.legal.items.length}`],
      ['Version', 'v1.0'],
    ],
  },
  {
    id: 'licence',
    phase: 5,
    mica: 'Exclusive or non-exclusive? If exclusive: how long, which territories, which tasks? Can you resell? Train a commercial model? Train a foundation model that others use?',
    why: 'L04–L08. Exclusivity is not the default.',
    input: 'text',
    placeholder: 'Non-exclusive · commercial train yes · no resale · no foundation-for-others',
    apply: (raw, m) =>
      set(m, (n) => {
        n.legal.licence = /exclusive/i.test(raw) && !/non-?exclusive/i.test(raw) ? 'Exclusive' : 'Non-exclusive';
        n.legal.resell = /resell|sub-?licen/i.test(raw) && !/no resell/i.test(raw);
        n.legal.trainCommercial = !/no commercial/i.test(raw);
        n.legal.trainFoundation = /foundation/i.test(raw) && !/no foundation/i.test(raw);
        n.legal.exclusiveTerritory = /uk|nigeria|global/i.test(raw) ? raw : undefined;
      }),
    savedTitle: 'Licence scope',
    savedRows: (m) => [
      ['Licence', pretty(m.legal.licence)],
      ['Resell', pretty(m.legal.resell)],
      ['Commercial train', pretty(m.legal.trainCommercial)],
      ['Foundation-for-others', pretty(m.legal.trainFoundation)],
    ],
  },

  {
    id: 'qa',
    phase: 6,
    mica: (m) =>
      `Who reviews QA on your side${m.company.qaApprover ? ` — still ${m.company.qaApprover}` : ''}? Sample 10 / 50 / 100%? Weighting: framing, completeness, hand visibility? Threshold 80 / 85 / 90 / 95?`,
    why: 'Q01–Q04. Same matrix as contributor practical QA, buyer side.',
    input: 'text',
    placeholder: 'Priya · 100% · hands + completeness · 90',
    apply: (raw, m) =>
      set(m, (n) => {
        n.qa.reviewer = m.company.qaApprover || raw;
        n.qa.samplePct = raw.match(/100|50|10/)?.[0] ? `${raw.match(/100|50|10/)?.[0]}%` : '100%';
        n.qa.weighting = raw;
        n.qa.threshold = raw.match(/\b(80|85|90|95)\b/)?.[1] || '90';
      }),
    savedTitle: 'QA preferences',
    savedRows: (m) => [
      ['Reviewer', pretty(m.qa.reviewer)],
      ['Sample', pretty(m.qa.samplePct)],
      ['Threshold', pretty(m.qa.threshold)],
    ],
  },
  {
    id: 'delivery',
    phase: 6,
    mica: 'Reshoot policy: auto, manual, or refund? Days to review? Delivery: download, API, cloud bucket, S3? Format: MP4+JSON, MP4+CSV, your pipeline? QA report + consent proof + licence certificate with every drop? Real-time tracker?',
    why: 'Q05–Q10.',
    input: 'text',
    placeholder: 'Auto-reshoot · 3 days · S3 · MP4 + JSON · proofs yes · tracker yes',
    apply: (raw, m) =>
      set(m, (n) => {
        n.qa.reshoot = /refund/i.test(raw) ? 'Refund' : /manual/i.test(raw) ? 'Manual' : 'Auto-reshoot';
        n.qa.reviewDays = raw.match(/(\d+)\s*day/i)?.[1] || '3';
        n.qa.delivery = /api/i.test(raw) ? 'API' : /download/i.test(raw) ? 'Download' : /bucket/i.test(raw) ? 'Cloud bucket' : 'S3';
        n.qa.deliveryFormat = /csv/i.test(raw) ? 'MP4 + CSV' : 'MP4 + JSON';
        n.qa.packProofs = !/no proof/i.test(raw);
        n.qa.tracker = !/no tracker/i.test(raw);
      }),
  },

  {
    id: 'budget',
    phase: 7,
    mica: 'Pilot budget and first-production budget — separately. Preferred pricing: per hour, per video, per dataset, per exclusive licence? Prepay, on delivery, or on acceptance?',
    why: 'P01–P03. Pilot is a fixed 10-video / 7-day price. Not a volume forecast.',
    input: 'text',
    placeholder: 'Pilot fixed · production later · per video · pay on acceptance',
    apply: (raw, m) =>
      set(m, (n) => {
        n.commercial.pilotBudget = /pilot/i.test(raw) ? raw : 'Fixed pilot';
        n.commercial.productionBudget = /production/i.test(raw) ? raw : 'After pilot';
        n.commercial.pricing = /hour/i.test(raw)
          ? 'Per hour'
          : /dataset/i.test(raw)
            ? 'Per dataset'
            : /exclusive/i.test(raw)
              ? 'Per exclusive licence'
              : 'Per video';
        n.commercial.payWhen = /prepay/i.test(raw) ? 'Prepay' : /delivery/i.test(raw) ? 'On delivery' : 'On acceptance';
      }),
    savedTitle: 'Commercial · pricing',
    savedRows: (m) => [
      ['Pilot', pretty(m.commercial.pilotBudget)],
      ['Production', pretty(m.commercial.productionBudget)],
      ['Pricing', pretty(m.commercial.pricing)],
      ['When', pretty(m.commercial.payWhen)],
    ],
    reaction: 'No pilot = no production. Connecting a method is not a forecast.',
  },
  {
    id: 'pay',
    phase: 7,
    mica: (m) =>
      `${m.company.contactName || 'Buyer'}, confirm company contact, invoice method (last 4 only — never a bank password), and system settings. I write this onto Buyer Memory so it is waiting when UPRM opens — editable from the account chip.`,
    why: 'P04–P07. Account settings live on onboarding Memory. Stripe / invoice pattern. Never a bank password. Connecting a method is not a volume forecast.',
    input: 'pay',
    apply: (raw, m) => set(m, (n) => applyAccountJsonToBuyer(raw, n)),
    savedTitle: 'Account Memory',
    savedRows: (m) => [
      ['Contact', pretty(m.company.contactName)],
      ['Method', pretty(m.commercial.method)],
      ['Invoice approver', pretty(m.commercial.invoiceApprover)],
      ['Last 4', m.commercial.last4 ? `•••• ${m.commercial.last4}` : 'Invoice / none'],
      ['Notices', `email ${m.commercial.notifyEmail === false ? 'off' : 'on'} · sms ${m.commercial.notifySms ? 'on' : 'off'}`],
      ['Banking secrets', 'Never collected'],
    ],
  },

  {
    id: 'pilot',
    phase: 8,
    mica: (m) =>
      `Pilot is 10 videos, 7 days, fixed spec, fixed price. Task: ${m.demand.request.name || 'your first request'}. Spec: ${m.demand.spec.resolution || '—'} ${m.demand.spec.frameRate || ''} · ${m.demand.spec.mount || 'mount TBC'}. Start it in this demo?`,
    why: 'Phase 8. Buyer classification B2 while the pilot runs. Level is verified spend + acceptance + compliance, not just money.',
    input: 'pilot',
    apply: (raw, m) =>
      set(m, (n) => {
        if (/later|wait|no/i.test(raw)) {
          n.pilot.status = 'not_started';
          n.status = 'Ready for pilot';
        } else {
          n.pilot.status = 'in_progress';
          n.pilot.startedAt = new Date().toISOString();
          n.pilot.videos = 10;
          n.pilot.days = 7;
          n.level = Math.max(n.level, 2) as BuyerMemory['level'];
          n.status = 'Pilot in progress';
        }
      }),
    savedTitle: 'Pilot',
    savedRows: (m) => [
      ['Status', pretty(m.pilot.status)],
      ['Size', '10 videos · 7 days'],
      ['Spec lock', `${pretty(m.demand.spec.resolution)} · ${pretty(m.demand.spec.mount)}`],
    ],
  },

  {
    id: 'admin',
    phase: 9,
    mica: 'Your memories are in the buyer admin queue. In this demo you can continue as if an operator approved the pilot — live ops will Approve / Request correction / Reject with reason.',
    why: 'Human gate. A demo pass is not a licence to skip the pilot in production.',
    input: 'choice',
    options: ['Continue in demo as qualified (pilot passed)', 'Stay in the review queue'],
    apply: (raw, m) =>
      set(m, (n) => {
        if (/qualified|passed/i.test(raw)) {
          n.pilot.status = 'passed';
          n.pilot.result = 'Demo approval · spec accepted';
          n.level = Math.max(n.level, 3) as BuyerMemory['level'];
          n.status = 'Qualified Buyer · demo approval';
          n.draft = false;
          n.commercial.acceptancePct = n.commercial.acceptancePct ?? 90;
        } else {
          n.status = 'Buyer review';
        }
      }),
  },

  {
    id: 'done',
    phase: 10,
    mica: (m) =>
      `${m.company.contactName || 'Buyer'}, Company + Demand + Legal + QA + Commercial now feed Buyer UPRM. Spec S01–S05 is a contributor filter — 4K60 will not match 1080p30. Open the Buyer Passport and UPRM preview. Both are views on this memory, not a second system.`,
    why: 'Onboarding creates Memory. Memory feeds UPRM. UPRM with no memory is an empty dashboard.',
    input: 'done',
    apply: (_raw, m) =>
      set(m, (n) => {
        n.phase = 10;
        n.draft = false;
        if (n.pilot.status === 'passed') n.level = Math.max(n.level, 3) as BuyerMemory['level'];
        n.status = n.level >= 3 ? 'Qualified Buyer' : n.status;
      }),
  },
];

export function nextTurnB(mem: BuyerMemory, doneIds: string[]): ScriptTurnB | undefined {
  return SCRIPT_B.find((t) => !doneIds.includes(t.id) && !t.skipIf?.(mem));
}
