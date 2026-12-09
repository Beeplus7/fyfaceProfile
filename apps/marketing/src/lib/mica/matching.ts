import type { ContributorMemory, SkillCategory, TodoItem } from './types';

/** Buyer-filter tag derived from one of the five memories. */
export type BuyerTag = {
  id: string;
  group: 'identity' | 'skill' | 'environment' | 'equipment' | 'consent' | 'quality';
  label: string;
  filter: string;
};

export type TaskFilter = {
  id: string;
  label: string;
  ok: (m: ContributorMemory) => boolean;
};

export type ExampleTask = {
  id: 'T-01' | 'T-02' | 'T-03';
  title: string;
  buyer: string;
  mode: 'Remote' | 'Supervised';
  activity: string;
  required: TaskFilter[];
};

export type TaskMatch = {
  task: ExampleTask;
  unlocked: boolean;
  missing: { id: string; label: string }[];
  met: { id: string; label: string }[];
};

export type BuyerBrief = {
  buyer: string;
  title: string;
  objective: string;
  required: { id: string; label: string; met: boolean }[];
  matched: number;
  total: number;
  mappedCategory: string;
};

export const EXAMPLE_TASKS: ExampleTask[] = [
  {
    id: 'T-01',
    title: 'Workshop diagnostics',
    buyer: 'Example lab · automotive perception',
    mode: 'Remote',
    activity: 'First-person diagnosis, tool use and close-out in a workshop.',
    required: [
      { id: 'skill.category.Automotive', label: 'Automotive', ok: (m) => m.skills.categories.includes('Automotive') },
      { id: 'env.permission', label: 'Recording permission', ok: (m) => m.environment.permission === true },
      {
        id: 'equip.mount',
        label: 'Chest or head mount',
        ok: (m) => !!(m.equipment.chestMount || m.equipment.headMount),
      },
      { id: 'identity.verified', label: 'Identity verified', ok: (m) => m.identity.kycStatus === 'passed' },
      { id: 'quality.practical', label: 'Practical QA passed', ok: (m) => m.quality.practical.status === 'pass' },
      { id: 'quality.level.L3', label: 'L3 Qualified', ok: (m) => m.level >= 3 },
    ],
  },
  {
    id: 'T-02',
    title: 'Kitchen task sequence',
    buyer: 'Example kitchen-robot lab',
    mode: 'Remote',
    activity: 'Egocentric cook-through: prep, execute, plate. Hands and tools in frame.',
    required: [
      { id: 'skill.category.Cooking', label: 'Cooking', ok: (m) => m.skills.categories.includes('Cooking') },
      { id: 'env.permission', label: 'Recording permission', ok: (m) => m.environment.permission === true },
      { id: 'equip.smartphone', label: 'Smartphone capture', ok: (m) => m.equipment.smartphone === true },
      { id: 'quality.academy', label: 'Academy complete', ok: (m) => Object.values(m.quality.modules).filter((x) => x.done).length >= 6 },
      { id: 'quality.level.L2', label: 'L2 Trained', ok: (m) => m.level >= 2 },
    ],
  },
  {
    id: 'T-03',
    title: 'Supervised electrical install',
    buyer: 'Example site-robotics buyer',
    mode: 'Supervised',
    activity: 'On-site first-person install under a supervisor. Safety gate cannot be offset.',
    required: [
      { id: 'skill.category.Electrical', label: 'Electrical', ok: (m) => m.skills.categories.includes('Electrical') },
      { id: 'env.permission', label: 'Recording permission', ok: (m) => m.environment.permission === true },
      { id: 'env.supervisor', label: 'Supervisor-ready site', ok: (m) => m.environment.supervisorOk === true },
      { id: 'quality.practical', label: 'Practical QA passed', ok: (m) => m.quality.practical.status === 'pass' },
      { id: 'consent.commercial', label: 'Commercial consents', ok: (m) => commercialOk(m) },
      { id: 'quality.level.L4', label: 'L4 Advanced', ok: (m) => m.level >= 4 },
    ],
  },
];

function commercialOk(m: ContributorMemory) {
  const ids = new Set(m.consents.items.filter((i) => i.accepted).map((i) => i.id));
  return ids.has('C04') && ids.has('C05') && m.consents.items.filter((i) => i.accepted).length >= 16;
}

const CATEGORY_BRIEF: Record<
  SkillCategory,
  { buyer: string; title: string; objective: string }
> = {
  Automotive: {
    buyer: 'Example lab · automotive perception',
    title: 'Egocentric workshop diagnostics',
    objective:
      'First-person sequences of diagnosis, tool use and close-out. Guide the objective. Preserve the human behaviour. Validate the evidence.',
  },
  Cooking: {
    buyer: 'Example kitchen-robot lab',
    title: 'Egocentric food-prep sequence',
    objective: 'Prep, execute, plate. Hands, knife and work surface stay in frame for the whole task.',
  },
  Tailoring: {
    buyer: 'Example garment-manipulation studio',
    title: 'Cut, stitch, finish — first person',
    objective: 'Complete garment sequences from layout to finish. The work is the subject, not the face.',
  },
  Electrical: {
    buyer: 'Example site-robotics buyer',
    title: 'Supervised install capture',
    objective: 'On-site first-person install. Safety and permissions are gates, not scores.',
  },
  Carpentry: {
    buyer: 'Example assembly lab',
    title: 'Workshop joinery sequence',
    objective: 'Measure, cut, assemble. Tool and workpiece visible throughout.',
  },
  Cleaning: {
    buyer: 'Example household-robotics lab',
    title: 'Maintenance task sequence',
    objective: 'Start-to-finish cleaning or maintenance with hands and tools in view.',
  },
  Logistics: {
    buyer: 'Example warehouse-robotics buyer',
    title: 'Pick, pack, move',
    objective: 'Egocentric logistics motions under the capture spec in the brief.',
  },
  Agriculture: {
    buyer: 'Example field-robotics lab',
    title: 'Outdoor task sequence',
    objective: 'Repeatable field work with the tool and crop in frame.',
  },
  Manufacturing: {
    buyer: 'Example factory-perception lab',
    title: 'Station sequence capture',
    objective: 'Repeatable station work. Confidential screens stay out of frame.',
  },
};

export function buildBuyerTags(m: ContributorMemory): BuyerTag[] {
  const tags: BuyerTag[] = [];
  const add = (tag: BuyerTag) => tags.push(tag);

  if (m.identity.kycStatus === 'passed') {
    add({ id: 'identity.verified', group: 'identity', label: 'Identity verified', filter: 'identity.verified' });
  }
  if (m.identity.adult) {
    add({ id: 'identity.adult', group: 'identity', label: 'Adult 18+', filter: 'identity.adult' });
  }
  if (m.identity.city || m.identity.country) {
    add({
      id: 'identity.geo',
      group: 'identity',
      label: [m.identity.city, m.identity.country].filter(Boolean).join(', '),
      filter: 'identity.geo',
    });
  }
  if (m.identity.language) {
    add({
      id: 'identity.language',
      group: 'identity',
      label: m.identity.language,
      filter: 'identity.language',
    });
  }

  for (const cat of m.skills.categories) {
    add({
      id: `skill.category.${cat}`,
      group: 'skill',
      label: cat,
      filter: `skill.category.${cat}`,
    });
  }
  if (m.skills.profession) {
    add({
      id: 'skill.profession',
      group: 'skill',
      label: m.skills.years ? `${m.skills.profession} · ${m.skills.years}y` : m.skills.profession,
      filter: 'skill.profession',
    });
  }
  if (m.skills.completeTask) {
    add({ id: 'skill.complete_task', group: 'skill', label: 'Complete-task capable', filter: 'skill.complete_task' });
  }
  const verified = Object.entries(m.skills.verification).find(([, v]) => v === 'admin' || v === 'provider');
  if (verified) {
    add({
      id: 'skill.verified',
      group: 'skill',
      label: `${verified[0]} · ${verified[1]}`,
      filter: 'skill.verified',
    });
  }

  if (m.environment.recordWhere) {
    add({
      id: 'env.where',
      group: 'environment',
      label: m.environment.recordWhere,
      filter: 'env.where',
    });
  }
  if (m.environment.permission) {
    add({ id: 'env.permission', group: 'environment', label: 'Recording permission', filter: 'env.permission' });
  }
  if (m.environment.illuminated) {
    add({ id: 'env.illuminated', group: 'environment', label: 'Illuminated workspace', filter: 'env.illuminated' });
  }
  if (m.environment.supervisorOk) {
    add({ id: 'env.supervisor', group: 'environment', label: 'Supervisor-ready', filter: 'env.supervisor' });
  }
  if (m.environment.avoidConfidential) {
    add({ id: 'env.confidential', group: 'environment', label: 'Confidential-safe', filter: 'env.confidential' });
  }

  if (m.equipment.smartphone) {
    add({ id: 'equip.smartphone', group: 'equipment', label: 'Smartphone', filter: 'equip.smartphone' });
  }
  if (m.equipment.actionCamera) {
    add({ id: 'equip.action_camera', group: 'equipment', label: 'Action camera', filter: 'equip.action_camera' });
  }
  if (m.equipment.chestMount) {
    add({ id: 'equip.mount.chest', group: 'equipment', label: 'Chest mount', filter: 'equip.mount.chest' });
  }
  if (m.equipment.headMount) {
    add({ id: 'equip.mount.head', group: 'equipment', label: 'Head mount', filter: 'equip.mount.head' });
  }
  if (m.equipment.chestMount || m.equipment.headMount) {
    add({ id: 'equip.mount', group: 'equipment', label: 'Wearable mount', filter: 'equip.mount' });
  }
  if (m.equipment.auto.camera) {
    add({ id: 'equip.device_checked', group: 'equipment', label: 'Device checked', filter: 'equip.device_checked' });
  }
  if (m.equipment.acceptMyfaceGear) {
    add({ id: 'equip.myface_gear', group: 'equipment', label: 'MyFace gear OK', filter: 'equip.myface_gear' });
  }

  if (commercialOk(m)) {
    add({ id: 'consent.commercial', group: 'consent', label: 'Commercial consents', filter: 'consent.commercial' });
  }
  if (m.consents.items.find((i) => i.id === 'C08')?.accepted) {
    add({ id: 'consent.safeguarding', group: 'consent', label: 'Safeguarding C08', filter: 'consent.safeguarding' });
  }

  if (Object.values(m.quality.modules).filter((x) => x.done).length >= 6) {
    add({ id: 'quality.academy', group: 'quality', label: 'Academy complete', filter: 'quality.academy' });
  }
  if (m.quality.knowledge.correct >= 6) {
    add({ id: 'quality.knowledge', group: 'quality', label: 'Knowledge pass', filter: 'quality.knowledge' });
  }
  if (m.quality.practical.status === 'pass') {
    add({
      id: 'quality.practical',
      group: 'quality',
      label: m.quality.practical.total != null ? `Practical QA ${m.quality.practical.total}/100` : 'Practical QA passed',
      filter: 'quality.practical',
    });
  }
  if (m.level >= 1) {
    add({
      id: `quality.level.L${m.level}`,
      group: 'quality',
      label: `L${m.level}`,
      filter: `quality.level.L${m.level}`,
    });
  }

  return tags;
}

export function matchTasks(m: ContributorMemory): TaskMatch[] {
  return EXAMPLE_TASKS.map((task) => {
    const met = task.required.filter((r) => r.ok(m)).map(({ id, label }) => ({ id, label }));
    const missing = task.required.filter((r) => !r.ok(m)).map(({ id, label }) => ({ id, label }));
    return { task, unlocked: missing.length === 0, missing, met };
  });
}

export function buildExampleBrief(m: ContributorMemory): BuyerBrief {
  const cat = m.skills.categories[0];
  const copy = (cat && CATEGORY_BRIEF[cat]) || {
    buyer: 'Example Physical AI buyer',
    title: 'Egocentric work sequence',
    objective:
      'A buyer brief maps to your tags. Fill Skill Memory in the companion and this card names the craft.',
  };
  const required: TaskFilter[] = [
    cat
      ? {
          id: `skill.category.${cat}`,
          label: cat,
          ok: (mem) => mem.skills.categories.includes(cat),
        }
      : { id: 'skill.category', label: 'Skill category', ok: (mem) => mem.skills.categories.length > 0 },
    { id: 'env.permission', label: 'Recording permission', ok: (mem) => mem.environment.permission === true },
    {
      id: 'equip.capture',
      label: 'Phone or action camera',
      ok: (mem) => !!(mem.equipment.smartphone || mem.equipment.actionCamera),
    },
    { id: 'identity.verified', label: 'Identity verified', ok: (mem) => mem.identity.kycStatus === 'passed' },
    { id: 'quality.practical', label: 'Practical QA passed', ok: (mem) => mem.quality.practical.status === 'pass' },
    { id: 'quality.level.L3', label: 'L3 Qualified', ok: (mem) => mem.level >= 3 },
  ];
  const rows = required.map((r) => ({ id: r.id, label: r.label, met: r.ok(m) }));
  return {
    buyer: copy.buyer,
    title: copy.title,
    objective: copy.objective,
    required: rows,
    matched: rows.filter((r) => r.met).length,
    total: rows.length,
    mappedCategory: cat || 'pending',
  };
}

function unlocksFor(filterIds: string[], fallback: string) {
  const names = EXAMPLE_TASKS.filter((t) => t.required.some((r) => filterIds.includes(r.id))).map(
    (t) => `${t.id} ${t.title}`,
  );
  if (!names.length) return fallback;
  return `Unlocks ${names.join(' · ')}`;
}

/** Existing Phase 1 todos, with an unlock line so a gap names a task. */
export function withUnlocks(items: TodoItem[]): TodoItem[] {
  const map: Record<string, string> = {
    kyc: unlocksFor(['identity.verified'], 'Unlocks any buyer task that requires a verified identity'),
    cam: unlocksFor(
      ['equip.mount', 'equip.smartphone', 'equip.device_checked'],
      'Unlocks capture tasks that need a checked device',
    ),
    train: unlocksFor(['quality.academy'], 'Unlocks T-02 Kitchen task sequence'),
    perm: unlocksFor(['env.permission'], 'Unlocks T-01 · T-02 · T-03 (all need recording permission)'),
    pay: 'Unlocks eligible licensed hours after a matched task clears — connecting a method is not a forecast',
    qa: unlocksFor(['quality.practical'], 'Unlocks T-01 Workshop diagnostics · T-03 Supervised electrical install'),
  };
  return items.map((item) => ({
    ...item,
    unlocks: item.unlocks || map[item.id] || 'Unlocks the next matched buyer task once this filter is live',
  }));
}
