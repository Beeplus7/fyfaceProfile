import type { ContributorMemory, SkillCategory } from './types';

const CRAFT: { hit: RegExp; profession: string; category: SkillCategory; industry: string }[] = [
  { hit: /\b(mechanic|auto|vehicle|garage|engine|mot)\b/i, profession: 'Mechanic', category: 'Automotive', industry: 'Automotive repair' },
  { hit: /\b(chef|cook|kitchen|cater|food)\b/i, profession: 'Chef', category: 'Cooking', industry: 'Food preparation' },
  { hit: /\b(tailor|sew|garment|stitch|fabric)\b/i, profession: 'Tailor', category: 'Tailoring', industry: 'Garment production' },
  { hit: /\b(carpenter|wood|joinery|cabinet)\b/i, profession: 'Carpenter', category: 'Carpentry', industry: 'Woodworking' },
  { hit: /\b(clean|domestic|housekeep)\b/i, profession: 'Cleaner', category: 'Cleaning', industry: 'Domestic & commercial cleaning' },
  { hit: /\b(electric|wire|board|spark)\b/i, profession: 'Electrician', category: 'Electrical', industry: 'Electrical installation' },
  { hit: /\b(farm|agri|crop|livestock)\b/i, profession: 'Farmer', category: 'Agriculture', industry: 'Agriculture' },
  { hit: /\b(warehouse|logistics|forklift|delivery)\b/i, profession: 'Logistics worker', category: 'Logistics', industry: 'Logistics' },
  { hit: /\b(factory|manufactur|assembly|cnc)\b/i, profession: 'Maker', category: 'Manufacturing', industry: 'Manufacturing' },
];

export function yearsFrom(text: string): number | undefined {
  const m = text.match(/(\d{1,2})\s*(\+|years?|yrs?)/i) || text.match(/for about (\d{1,2})/i);
  if (!m) return undefined;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : undefined;
}

export function yesFrom(text: string): boolean | undefined {
  if (/\b(yes|yeah|yep|i do|i can|sure|ok)\b/i.test(text) && !/\b(no|not|don't|cannot)\b/i.test(text)) return true;
  if (/\b(no|nope|cannot|can't|don't)\b/i.test(text)) return false;
  return undefined;
}

export function craftFrom(text: string) {
  return CRAFT.find((c) => c.hit.test(text));
}

export function envFrom(text: string): string | undefined {
  if (/own (workshop|garage|shop|studio)/i.test(text)) return 'Own workshop';
  if (/kitchen/i.test(text)) return 'Domestic kitchen';
  if (/site|scaffold|outdoor/i.test(text)) return 'Outdoor / site';
  if (/shop|restaurant|salon/i.test(text)) return 'Commercial premises';
  if (/factory|plant/i.test(text)) return 'Industrial';
  return undefined;
}

export function employmentFrom(text: string): string | undefined {
  if (/self[- ]employ|own (workshop|business|shop)/i.test(text)) return 'Self-employed';
  if (/freelance/i.test(text)) return 'Freelance';
  if (/retired/i.test(text)) return 'Retired';
  if (/employ|work for|company/i.test(text)) return 'Employed';
  return undefined;
}

export function applyBackground(text: string, mem: ContributorMemory): ContributorMemory {
  const next = structuredClone(mem);
  const craft = craftFrom(text);
  if (craft) {
    next.skills.profession = craft.profession;
    next.skills.industry = craft.industry;
    next.skills.primary = craft.profession;
    if (!next.skills.categories.includes(craft.category)) next.skills.categories.push(craft.category);
    next.skills.verification[craft.profession] = 'self_reported';
  }
  const years = yearsFrom(text);
  if (years != null) next.skills.years = years;
  const emp = employmentFrom(text);
  if (emp) next.skills.employment = emp;
  const env = envFrom(text);
  if (env) {
    next.environment.recordWhere = env;
    next.environment.envType = env;
  }
  return next;
}

export function adultFromDob(dob: string): boolean | null {
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age -= 1;
  return age >= 18;
}

export function sliceFrom(mem: ContributorMemory, title: string, keys: [string, string][]): { title: string; rows: { k: string; v: string; note?: string }[] } {
  const rows = keys
    .map(([k, v]) => ({ k, v, note: v.includes('self') || v.includes('unverified') ? 'unverified' : undefined }))
    .filter((r) => r.v && r.v !== '—' && r.v !== 'undefined');
  return { title, rows };
}

export function pretty(v: unknown): string {
  if (v == null || v === '') return '—';
  if (Array.isArray(v)) return v.length ? v.join(', ') : '—';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  return String(v);
}
