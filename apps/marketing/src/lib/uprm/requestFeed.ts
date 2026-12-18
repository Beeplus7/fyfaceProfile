/** Contributor task-request feed. Live rows come from OS 04 briefs (admin command center). */

import type { TaskBrief } from '../os04/schema';
import { displayTaskId, mfcFromEligible } from './schema';

export type RequestKind = 'Live Capture' | 'Bundle' | 'Language' | 'Recorded';

export type TaskRequest = {
  id: string;
  kind: RequestKind;
  tags: string[];
  title: string;
  loc: string;
  language: string;
  hours: string;
  pros: string;
  quality: string;
  duration: string;
  spec: string;
  dont: string;
  labels: string[];
  rate: string;
  formula: string;
  mfc: string;
  buyer: string;
  window: string;
  spots: string;
  filled: number;
  urgent?: boolean;
};

export const REQUEST_FILTERS = ['All', 'Standard', 'Premium', 'Language', 'Live Directed', 'Oldham', 'Lagos', 'Urgent'] as const;

/** Preview feed when command-center REST is empty. Pay is eligible / spend-only — never cash-out. */
export const COMMAND_REQUESTS: TaskRequest[] = [
  {
    id: 'TASK-104',
    kind: 'Live Capture',
    tags: ['Standard', 'Live Directed', 'Oldham'],
    title: 'Barber — Fades, Line-Ups + Hot-Towel Shave',
    loc: 'Oldham',
    language: 'English',
    hours: '200 hrs total',
    pros: '76 pros',
    quality: '93% Hands-only, 7% Face-blurred',
    duration: '30-sec clip',
    spec: 'Over-shoulder, 45° down, hands + clippers in frame',
    dont: 'Do NOT film: No faces in background, no children, no brand logos',
    labels: [
      '[00:01] Clipper moves upward along the fade line, steady hand.',
      '[00:12] Line-up traced slowly with trimmer, skin kept taut.',
    ],
    rate: 'Eligible / 30-sec clip',
    formula: '5 hrs eligible pack',
    mfc: '10,800 MFC',
    buyer: 'BUY-1042 • Verified',
    window: 'Accept by 15 Dec • Film by 18 Dec • 42 spots left',
    spots: '42 spots left',
    filled: 64,
    urgent: true,
  },
  {
    id: 'TASK-105',
    kind: 'Bundle',
    tags: ['Premium', 'Lagos', 'Oldham'],
    title: 'Tailor Bundle — 1,000 hrs Sewing + Pattern Cutting',
    loc: 'Lagos + Oldham',
    language: 'English',
    hours: '1,000 hrs total',
    pros: '210 pros',
    quality: '85% Hands-only',
    duration: '30-sec clip',
    spec: 'Chest-mount 45° down, Ankara fabric, hands + needle in frame',
    dont: 'Do NOT film: No faces in background, no children, no brand logos',
    labels: [
      '[00:01] Needle follows the seam line through Ankara fabric.',
      '[00:14] Pattern piece aligned to the grain before cutting.',
    ],
    rate: 'Eligible / 30-sec clip',
    formula: '10 hrs eligible pack',
    mfc: '36,000 MFC',
    buyer: 'BUY-1087 • Verified',
    window: 'Accept by 17 Dec • Film by 22 Dec • 50 spots left',
    spots: '50 spots left',
    filled: 81,
  },
  {
    id: 'TASK-106',
    kind: 'Language',
    tags: ['Language', 'Lagos'],
    title: 'Language — Yoruba Market Talk + Cooking Narration',
    loc: 'Lagos',
    language: 'Yoruba + English gloss',
    hours: '100 hrs total',
    pros: '42 pros',
    quality: '76% Hands-only',
    duration: '30-sec clip',
    spec: 'Chest-mount, clear voice, name ingredients in Yoruba then English gloss',
    dont: 'Do NOT film: No faces in background, no children, no brand logos',
    labels: [
      '[00:01] Ingredient named in Yoruba, held up to the camera.',
      '[00:09] English gloss given, then the step is shown in the pot.',
    ],
    rate: 'Eligible / 30-sec clip',
    formula: '5 hrs eligible pack',
    mfc: '22,800 MFC',
    buyer: 'BUY-1120 • Verified',
    window: 'Accept by 16 Dec • Film by 20 Dec • 38 spots left',
    spots: '38 spots left',
    filled: 53,
  },
  {
    id: 'TASK-107',
    kind: 'Recorded',
    tags: ['Standard', 'Lagos'],
    title: 'Chef — Jollof, Suya + Small-Chop Service',
    loc: 'Lagos',
    language: 'Yoruba / Hausa / English',
    hours: '300 hrs total',
    pros: '98 pros',
    quality: '88% Hands-only, 12% Face-blurred',
    duration: '30-sec clip',
    spec: 'Hands in frame, steam visible, spoon and pot in shot',
    dont: 'Do NOT film: No faces in background, no children, no brand logos',
    labels: [
      '[00:01] Hand stirs tomato base, steam rises.',
      '[00:08] Spoon tastes broth, adjusts seasoning.',
    ],
    rate: 'Eligible / 30-sec clip',
    formula: '8 hrs eligible pack',
    mfc: '18,600 MFC',
    buyer: 'BUY-1091 • Verified',
    window: 'Accept by 19 Dec • Film by 24 Dec • 30 spots left',
    spots: '30 spots left',
    filled: 47,
  },
  {
    id: 'TASK-108',
    kind: 'Live Capture',
    tags: ['Premium', 'Live Directed'],
    title: 'Mechanic EV — Tesla BMS Diagnostics + Battery Swap',
    loc: 'Manchester',
    language: 'English / Pidgin',
    hours: '500 hrs total',
    pros: '86 pros',
    quality: '91% Hands-only, 9% Face-blurred',
    duration: '30-sec clip',
    spec: 'Chest-mount, torque driver and BMS cover in frame, reading spoken',
    dont: 'Do NOT film: No faces in background, no children, no VIN plates',
    labels: [
      '[00:01] Technician lifts BMS cover with torque driver.',
      '[00:12] Multimeter probes cell group, reading checked.',
    ],
    rate: 'Eligible / 30-sec clip',
    formula: '6 hrs eligible pack',
    mfc: '24,000 MFC',
    buyer: 'BUY-1104 • Verified',
    window: 'Accept by 14 Dec • Film by 21 Dec • 22 spots left',
    spots: '22 spots left',
    filled: 71,
    urgent: true,
  },
  {
    id: 'TASK-109',
    kind: 'Live Capture',
    tags: ['Standard', 'Live Directed'],
    title: 'Builder — Block Laying, Plaster + Scaffold Work',
    loc: 'Abuja',
    language: 'Pidgin / English',
    hours: '400 hrs total',
    pros: '74 pros',
    quality: '94% Hands-only, 6% Face-blurred',
    duration: '30-sec clip',
    spec: 'Hands + trowel in frame, level checked both ways',
    dont: 'Do NOT film: No faces in background, no children, no site logos',
    labels: [
      '[00:01] Trowel spreads mortar in a straight bed.',
      '[00:10] Block set, level checked both ways.',
    ],
    rate: 'Eligible / 30-sec clip',
    formula: '6 hrs eligible pack',
    mfc: '16,200 MFC',
    buyer: 'BUY-1112 • Verified',
    window: 'Accept by 18 Dec • Film by 23 Dec • 28 spots left',
    spots: '28 spots left',
    filled: 58,
  },
];

export function kindTone(kind: RequestKind): { bg: string; fg: string } {
  if (kind === 'Live Capture') return { bg: 'rgba(255,230,0,.18)', fg: '#FFE600' };
  if (kind === 'Bundle') return { bg: 'rgba(0,229,192,.16)', fg: '#00E5C0' };
  if (kind === 'Language') return { bg: 'rgba(139,92,246,.2)', fg: '#C4B5FD' };
  return { bg: 'rgba(143,255,74,.16)', fg: '#8FFF4A' };
}

export function matchesRequestFilter(row: TaskRequest, filter: string, q: string): boolean {
  const query = q.trim().toLowerCase();
  if (query && !`${row.title} ${row.loc} ${row.language} ${row.id} ${row.kind}`.toLowerCase().includes(query)) return false;
  if (filter === 'All') return true;
  if (filter === 'Urgent') return Boolean(row.urgent);
  if (filter === 'Language') return row.kind === 'Language' || row.tags.includes('Language');
  if (filter === 'Live Directed') return row.tags.includes('Live Directed') || row.kind === 'Live Capture';
  if (filter === 'Oldham' || filter === 'Lagos') return row.loc.includes(filter) || row.tags.includes(filter);
  return row.tags.includes(filter);
}

const OPEN_BRIEF = new Set(['Draft', 'Briefed', 'Matching']);

function kindFromBrief(b: TaskBrief): RequestKind {
  const blob = `${b.taskName} ${b.skill}`.toLowerCase();
  if (blob.includes('language') || blob.includes('yoruba') || blob.includes('narrat') || blob.includes('gloss')) return 'Language';
  if (blob.includes('bundle') || (b.skill === 'Tailoring' && b.needVideos >= 200)) return 'Bundle';
  if (b.skill === 'Cooking' && b.techSpec.mount !== 'Chest') return 'Recorded';
  return 'Live Capture';
}

function tagsFromBrief(b: TaskBrief, kind: RequestKind): string[] {
  const tags: string[] = [];
  tags.push(b.qaMin >= 90 ? 'Premium' : 'Standard');
  if (kind === 'Language') tags.push('Language');
  if (kind === 'Live Capture' || b.techSpec.mount === 'Chest') tags.push('Live Directed');
  const loc = (b.countries || []).join(' ').toLowerCase();
  if (loc.includes('nigeria') || loc.includes('lagos')) tags.push('Lagos');
  if (loc.includes('uk') || loc.includes('oldham') || loc.includes('manchester')) tags.push('Oldham');
  return tags;
}

function deadlineSoon(deadline: string): boolean {
  if (!deadline) return false;
  const t = Date.parse(deadline);
  if (Number.isNaN(t)) return false;
  return t - Date.now() < 8 * 86400000;
}

/** Map an OS 04 command-center brief onto a feed card. Never includes buyerCompany. */
export function requestFromBrief(b: TaskBrief): TaskRequest {
  const kind = kindFromBrief(b);
  const loc = (b.countries || []).join(' + ') || '—';
  const spots = Math.max(1, b.needContributors);
  const packHrs = Math.max(5, Math.round((b.needVideos || 10) / Math.max(spots, 1)));
  const mfc = mfcFromEligible(b.payPerVideo * packHrs);
  const filled = Math.min(92, 28 + (b.qaMin % 50));
  return {
    id: displayTaskId(b.id, b.taskName) || b.id,
    kind,
    tags: tagsFromBrief(b, kind),
    title: b.taskName,
    loc,
    language: loc.toLowerCase().includes('nigeria') ? 'Yoruba / English' : 'English',
    hours: `${b.needVideos} hrs total`,
    pros: `${b.needContributors} pros`,
    quality: `Hands-only · QA min ${b.qaMin}`,
    duration: '30-sec clip',
    spec: `${b.techSpec.mount}-mount, ${b.techSpec.angle}, ${(b.mustShow || []).join(' + ') || 'hands'} in frame`,
    dont: `Do NOT film: ${(b.mustNotShow || []).join(', ') || 'faces, children, brand logos'}`,
    labels: (b.steps || []).slice(0, 2).map((s, i) => `[00:${String(i * 8 + 1).padStart(2, '0')}] ${s}`),
    rate: 'Eligible / 30-sec clip',
    formula: `${packHrs} hrs eligible pack`,
    mfc: `${mfc.toLocaleString()} MFC`,
    buyer: 'Verified buyer',
    window: `Film by ${b.deadline || '—'} · ${spots} spots left`,
    spots: `${spots} spots left`,
    filled,
    urgent: deadlineSoon(b.deadline),
  };
}

export function isOpenBrief(status: string): boolean {
  return OPEN_BRIEF.has(status);
}
