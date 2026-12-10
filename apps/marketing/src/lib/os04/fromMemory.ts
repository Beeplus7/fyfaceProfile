import type { ContributorMemory, SkillCategory } from '../mica/types';
import type { BuyerMemory } from '../mica-b/types';
import { generateTags, readinessScore } from './matching';
import {
  normalizeEnv,
  toLevel,
  type EnvironmentKind,
  type Os04Contributor,
  type Skill,
  type TaskBrief,
  type TechSpec,
} from './schema';

function parseFps(raw: string | undefined): number {
  const n = parseInt(String(raw || ''), 10);
  if (n >= 120) return 120;
  if (n >= 60) return 60;
  if (n >= 30) return 30;
  return 30;
}

function parseRes(raw: string | undefined): TechSpec['resolution'] {
  const s = String(raw || '');
  if (/4k|2160/i.test(s)) return '4K';
  if (/720/.test(s)) return '720p';
  return '1080p';
}

function parseMount(raw: string | undefined): TechSpec['mount'] {
  const s = String(raw || '');
  if (/both/i.test(s)) return 'Both';
  if (/either|any/i.test(s)) return 'Either';
  if (/head/i.test(s)) return 'Head';
  return 'Chest';
}

/** Contributor Memory → OS 04 tags. Not a new onboarding. */
export function contributorFromMemory(m: ContributorMemory): Os04Contributor {
  const level = toLevel(m.level);
  const skills = (m.skills.categories.length ? m.skills.categories : (['Cooking'] as SkillCategory[])).map((cat) => ({
    skill: cat as Skill,
    level,
    verified: m.skills.verification[cat] === 'admin' || m.skills.verification[cat] === 'provider',
    evidence: m.skills.profession || '',
    canDoFullTask: m.skills.completeTask !== false,
  }));
  const envType = normalizeEnv(m.environment.envType || m.environment.recordWhere);
  const environments = [
    {
      type: envType,
      ownControl: !!m.environment.ownControl,
      permission: !!m.environment.permission,
      verified: !!m.environment.permission,
    },
  ];
  const commercial = m.consents.items.filter((i) => i.accepted);
  const licence = commercial.find((i) => i.id === 'C04' || i.id === 'C05');
  const c: Os04Contributor = {
    id: m.id,
    contributorCode: m.code,
    displayName: m.identity.displayName || m.identity.firstName || m.code,
    legalName: [m.identity.firstName, m.identity.surname].filter(Boolean).join(' ') || '',
    skills,
    environments,
    equipment: {
      chestMount: !!m.equipment.chestMount,
      headMount: !!m.equipment.headMount,
      maxResolution: parseRes(m.equipment.resolutions),
      maxFps: parseFps(m.equipment.frameRates),
      stabilisation: /yes|eis|ois|gimbal/i.test(String(m.equipment.stabilisation || '')) || !!m.equipment.chestMount,
      codec: String(m.equipment.formats || 'H.264'),
      uploadMbps: parseInt(String(m.equipment.uploadSpeed || '10'), 10) || 10,
    },
    legal: {
      licenceVersion: licence?.version || (commercial.length >= 16 ? 'v1.2' : ''),
      licenceSignedAt: licence?.at || '',
      licenceScope: licence?.scope || '',
      workplacePermission: !!m.environment.permission,
      ageVerified: m.identity.adult === true && m.identity.kycStatus === 'passed',
      consentVersions: commercial.map((i) => `${i.id}:${i.version}`),
    },
    quality: {
      practicalQA: m.quality.practical.total ?? 0,
      trainingPassed: Object.values(m.quality.modules).filter((x) => x.done).length >= 6,
      knowledgeScore: m.quality.knowledge.correct * 10,
      last10Avg: m.quality.practical.total ?? 0,
    },
    availability: {
      hoursPerWeek: 10,
      days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      countries: [m.identity.country || 'UK'].filter(Boolean) as string[],
      travelMiles: 0,
      remote: true,
      onsite: !!m.environment.supervisorOk,
      acceptsPay: true,
    },
    level,
    tags: [],
    readiness: 0,
    status: m.level >= 3 ? 'Active' : 'Pending',
    updatedAt: m.updatedAt,
  };
  c.tags = generateTags(c);
  c.readiness = readinessScore(c);
  return c;
}

/** Buyer Memory → Task Brief (Buyer Request). Same row later filtered by buyerId. */
export function taskBriefFromBuyer(m: BuyerMemory): TaskBrief | null {
  const name = m.demand.request.name;
  if (!name) return null;
  const spec = m.demand.spec;
  const fps = parseFps(spec.frameRate);
  const now = new Date().toISOString();
  const days = 14;
  const deadline = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
  return {
    id: `br-${m.id}`,
    taskName: name,
    skill: (m.demand.request.category || 'Cooking') as Skill,
    techSpec: {
      resolution: parseRes(spec.resolution),
      fps: (fps === 120 ? 120 : fps === 60 ? 60 : 30) as 30 | 60 | 120,
      codec: /265|hevc/i.test(spec.codec || '') ? 'H.265' : /prores/i.test(spec.codec || '') ? 'ProRes' : 'H.264',
      mount: parseMount(spec.mount),
      angle: spec.angle || '45° down',
      fov: spec.fov || 'Standard',
    },
    startStage: m.demand.request.startStage || 'Requested',
    endStage: m.demand.request.endStage || 'Paid',
    steps: String(m.demand.request.steps || 'Prepare,Perform,Finish')
      .split(/[,/]|→/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 5),
    mustShow: ['Hands', 'Tool', 'Work area'],
    mustNotShow: ['Faces', 'Kids', 'Customer screens', 'Number plates', 'Confidential docs'],
    environment: normalizeEnv(m.demand.request.environment) as EnvironmentKind,
    countries: String(m.demand.request.countries || 'UK')
      .split(/[+/,]/)
      .map((s) => s.trim())
      .filter(Boolean),
    levelMin: toLevel(m.demand.request.minLevel || 3),
    qaMin: parseInt(m.demand.request.minQa || '90', 10) || 90,
    needVideos: parseInt(m.demand.request.videoCount || '10', 10) || 10,
    needContributors: parseInt(m.demand.request.contributorCount || '3', 10) || 3,
    payPerVideo: 40,
    deadline,
    licence: m.legal.licence === 'Exclusive' ? 'Exclusive' : 'Non-exclusive',
    licenceScope: m.legal.licence || 'Non-exclusive',
    buyerId: m.id,
    buyerCompany: m.company.legalName || '',
    status: 'Briefed',
    createdAt: m.createdAt || now,
    updatedAt: now,
  };
}
