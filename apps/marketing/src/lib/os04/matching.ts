import {
  levelNum,
  normalizeEnv,
  resRank,
  type Os04Contributor,
  type Skill,
  type TaskBrief,
} from './schema';

export type MatchLocked = { contributor: Os04Contributor; missingFilter: string; todo: string };
export type MatchHidden = { contributor: Os04Contributor; failedFilter: string; reason: string };
export type FunnelStep = { filter: string; countAfter: number };

export type MatchingResult = {
  eligible: Os04Contributor[];
  locked: MatchLocked[];
  notShown: MatchHidden[];
  funnel: FunnelStep[];
};

export type BriefOverrides = {
  qaMin?: number;
  mount?: TaskBrief['techSpec']['mount'] | string;
  countries?: string[];
};

function mountOk(c: Os04Contributor, mount: string): { ok: boolean; todo: string } {
  const m = mount === 'Head-mount' ? 'Head' : mount === 'Chest-mount' ? 'Chest' : mount;
  if (m === 'Head') {
    return c.equipment.headMount
      ? { ok: true, todo: '' }
      : { ok: false, todo: 'Complete head-mount check to unlock' };
  }
  if (m === 'Both') {
    if (c.equipment.chestMount && c.equipment.headMount) return { ok: true, todo: '' };
    if (!c.equipment.chestMount) return { ok: false, todo: 'Complete chest-mount check to unlock' };
    return { ok: false, todo: 'Complete head-mount check to unlock' };
  }
  if (m === 'Either') {
    return c.equipment.chestMount || c.equipment.headMount
      ? { ok: true, todo: '' }
      : { ok: false, todo: 'Complete chest-mount check to unlock' };
  }
  return c.equipment.chestMount
    ? { ok: true, todo: '' }
    : { ok: false, todo: 'Complete chest-mount check to unlock' };
}

function specOk(c: Os04Contributor, brief: TaskBrief): { ok: boolean; todo: string } {
  const mount = mountOk(c, brief.techSpec.mount);
  if (!mount.ok) return mount;
  if (resRank(c.equipment.maxResolution) < resRank(brief.techSpec.resolution)) {
    return { ok: false, todo: `Upgrade to ${brief.techSpec.resolution}${brief.techSpec.fps} to unlock` };
  }
  if (c.equipment.maxFps < brief.techSpec.fps) {
    return { ok: false, todo: `Upgrade to ${brief.techSpec.resolution}${brief.techSpec.fps} to unlock` };
  }
  const stabRequired = brief.techSpec.fps >= 60 || brief.techSpec.codec === 'ProRes';
  if (stabRequired && !c.equipment.stabilisation) {
    return { ok: false, todo: `Upgrade to ${brief.techSpec.resolution}${brief.techSpec.fps} to unlock` };
  }
  return { ok: true, todo: '' };
}

function hasSkill(c: Os04Contributor, skill: Skill, min: string): boolean {
  return c.skills.some(
    (s) => s.skill === skill && levelNum(s.level) >= levelNum(min) && s.canDoFullTask !== false,
  );
}

function envOk(c: Os04Contributor, env: string): boolean {
  const need = normalizeEnv(env);
  return c.environments.some((e) => normalizeEnv(e.type) === need && e.permission);
}

function available(c: Os04Contributor, brief: TaskBrief): boolean {
  const countries = c.availability.countries || [];
  const overlap = countries.some((x) => brief.countries.includes(x));
  if (!overlap) return false;
  if ((c.availability.hoursPerWeek || 0) < 5) return false;
  if (brief.deadline) {
    const due = Date.parse(brief.deadline);
    if (Number.isFinite(due) && due < Date.now() - 86400000) return false;
  }
  return true;
}

function priceOk(c: Os04Contributor, brief: TaskBrief): boolean {
  if (c.availability.acceptsPay === false) return false;
  if (c.availability.payMin != null && c.availability.payMin > brief.payPerVideo) return false;
  const pref = c.availability.preferredSkill;
  if (pref && pref !== brief.skill && !(c.skills || []).some((s) => s.skill === brief.skill)) return false;
  return true;
}

export function applyOverrides(brief: TaskBrief, o?: BriefOverrides): TaskBrief {
  if (!o) return brief;
  const techSpec = { ...brief.techSpec };
  if (o.mount) {
    const m = String(o.mount);
    techSpec.mount = (m === 'Head' || m === 'Chest' || m === 'Both' || m === 'Either' ? m : techSpec.mount) as TaskBrief['techSpec']['mount'];
  }
  return {
    ...brief,
    qaMin: o.qaMin ?? brief.qaMin,
    techSpec,
    countries: o.countries?.length ? o.countries : brief.countries,
  };
}

/**
 * 7-filter matching. Pure. No UI, no DB.
 * Funnel: start → Legal → Skill → Env → Equip → Quality → Avail → Price = eligible.
 */
export function runMatching(
  taskBrief: TaskBrief,
  contributors: Os04Contributor[],
  overrides?: BriefOverrides,
): MatchingResult {
  const brief = applyOverrides(taskBrief, overrides);
  const locked: MatchLocked[] = [];
  const notShown: MatchHidden[] = [];
  const funnel: FunnelStep[] = [{ filter: 'START', countAfter: contributors.length }];

  let remaining = [...contributors];

  const gate = (
    name: string,
    classify: (c: Os04Contributor) => 'ok' | { kind: 'locked'; todo: string } | { kind: 'hide'; reason: string },
  ) => {
    const next: Os04Contributor[] = [];
    for (const c of remaining) {
      const r = classify(c);
      if (r === 'ok') next.push(c);
      else if (r.kind === 'locked') locked.push({ contributor: c, missingFilter: name, todo: r.todo });
      else notShown.push({ contributor: c, failedFilter: name, reason: r.reason });
    }
    remaining = next;
    funnel.push({ filter: name, countAfter: remaining.length });
  };

  gate('LEGAL GATE', (c) =>
    c.legal.licenceVersion && c.legal.workplacePermission && c.legal.ageVerified
      ? 'ok'
      : { kind: 'hide', reason: 'Missing commercial licence / workplace permission' },
  );

  gate('SKILL GATE', (c) =>
    hasSkill(c, brief.skill, brief.levelMin)
      ? 'ok'
      : { kind: 'hide', reason: 'Skill / Level mismatch' },
  );

  gate('ENVIRONMENT GATE', (c) =>
    envOk(c, brief.environment)
      ? 'ok'
      : { kind: 'hide', reason: 'Wrong environment / no permission' },
  );

  gate('EQUIPMENT GATE', (c) => {
    const r = specOk(c, brief);
    return r.ok ? 'ok' : { kind: 'locked', todo: r.todo };
  });

  gate('QUALITY GATE', (c) => {
    if ((c.quality.practicalQA || 0) < brief.qaMin || !c.quality.trainingPassed) {
      return { kind: 'locked', todo: `Improve QA to ${brief.qaMin} to unlock` };
    }
    return 'ok';
  });

  gate('AVAILABILITY + LOCATION GATE', (c) =>
    available(c, brief) ? 'ok' : { kind: 'hide', reason: 'Location / availability mismatch' },
  );

  gate('PRICE + PREFERENCE GATE', (c) =>
    priceOk(c, brief) ? 'ok' : { kind: 'hide', reason: 'Price / preference mismatch' },
  );

  return { eligible: remaining, locked, notShown, funnel };
}

export function generateTags(c: Os04Contributor): string[] {
  const tags: string[] = [];
  for (const s of c.skills) tags.push(`${s.skill}:${s.level}`);
  for (const e of c.environments) tags.push(`${e.type}:${e.permission ? 'Yes' : 'No'}`);
  tags.push(`Chest:${c.equipment.chestMount ? 'Yes' : 'No'}`);
  tags.push(`Head:${c.equipment.headMount ? 'Yes' : 'No'}`);
  tags.push(`${c.equipment.maxResolution}${c.equipment.maxFps}:Yes`);
  tags.push(`QA:${c.quality.practicalQA}`);
  if (c.legal.licenceVersion) tags.push(`Licence:${c.legal.licenceVersion}`);
  tags.push(c.level);
  return tags;
}

export function readinessScore(c: Pick<Os04Contributor, 'legal' | 'skills' | 'equipment' | 'environments' | 'quality'>): number {
  const identity = c.legal.ageVerified && c.legal.licenceVersion ? 15 : c.legal.ageVerified ? 8 : 0;
  const professional = c.skills.some((s) => s.verified || s.canDoFullTask) ? 15 : c.skills.length ? 8 : 0;
  const equipment =
    (c.equipment.chestMount || c.equipment.headMount ? 8 : 0) + (resRank(c.equipment.maxResolution) >= 3 ? 7 : 4);
  const environment = c.environments.some((e) => e.permission) ? 10 : 0;
  const knowledge = Math.round(((c.quality.knowledgeScore || 0) / 100) * 15);
  const practical = Math.round(((c.quality.practicalQA || 0) / 100) * 30);
  return Math.min(100, identity + professional + equipment + environment + knowledge + practical);
}
