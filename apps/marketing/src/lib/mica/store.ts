import { supabase, isSupabaseConfigured } from '../supabase';
import { emptyMemory, type ContributorMemory } from './types';
import { DEMO } from './demo';
import { buildTodos, classify, scoreReadiness } from './readiness';
import { buildBuyerTags } from './matching';
import { markOnboardingDone } from '../../pages/dataset-store/portal/session';

const KEY = 'px_mica_me';
const ROSTER = 'px_mica_roster';

function refresh(m: ContributorMemory): ContributorMemory {
  const n = { ...m, updatedAt: new Date().toISOString() };
  n.level = Math.max(n.level, classify(n)) as ContributorMemory['level'];
  n.buyerTags = buildBuyerTags(n);
  n.todos = buildTodos(n);
  const r = scoreReadiness(n);
  if (n.phase >= 10) n.draft = false;
  if (r.total >= 80 && n.identity.kycStatus === 'passed') n.draft = n.phase < 8;
  return n;
}

export function loadMe(): ContributorMemory | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as ContributorMemory) : null;
  } catch {
    return null;
  }
}

export function saveMe(m: ContributorMemory) {
  const next = refresh(m);
  localStorage.setItem(KEY, JSON.stringify(next));
  upsertRoster(next);
  if (next.phase >= 10 || next.level >= 3) {
    markOnboardingDone('supply', { mica: next.code, __done: true });
  }
  void persistRemote(next);
  void import('../os04/db')
    .then(({ syncContributorFromMemory }) => syncContributorFromMemory(next))
    .catch(() => {
      /* OS 04 tables may not exist yet — onboarding must not fail */
    });
  return next;
}

export function startMe(seed?: Partial<ContributorMemory>) {
  const existing = loadMe();
  if (existing) return existing;
  const created = emptyMemory(seed);
  return saveMe(created);
}

/** Locked shell still caches locally. Empty cache hydrates from Postgres — not a UPRM data source. */
export async function hydrateMe(code?: string): Promise<ContributorMemory | null> {
  const local = loadMe();
  if (local) return local;
  if (!supabase || !isSupabaseConfigured) return null;
  const key = (code || '').trim();
  if (!key || !/^[A-Za-z0-9-]+$/.test(key)) return null;
  const { data, error } = await supabase.from('mica_contributors').select('payload').eq('code', key).maybeSingle();
  if (error || !data?.payload) return null;
  const payload = data.payload as ContributorMemory;
  localStorage.setItem(KEY, JSON.stringify(payload));
  upsertRoster(payload);
  return payload;
}

export function resetMe() {
  localStorage.removeItem(KEY);
}

function readRoster(): ContributorMemory[] {
  try {
    const raw = localStorage.getItem(ROSTER);
    if (raw) return JSON.parse(raw) as ContributorMemory[];
  } catch {
    /* ignore */
  }
  return DEMO.map((d) => structuredClone(d));
}

export function roster(): ContributorMemory[] {
  const rows = readRoster();
  const me = loadMe();
  const merged = me ? [me, ...rows.filter((r) => r.id !== me.id && r.code !== me.code)] : rows;
  localStorage.setItem(ROSTER, JSON.stringify(merged));
  return merged;
}

function upsertRoster(m: ContributorMemory) {
  const rows = readRoster().filter((r) => r.id !== m.id && r.code !== m.code);
  rows.unshift(m);
  localStorage.setItem(ROSTER, JSON.stringify(rows));
}

export function updateRoster(id: string, patch: Partial<ContributorMemory>) {
  const rows = roster().map((r) => (r.id === id || r.code === id ? refresh({ ...r, ...patch }) : r));
  localStorage.setItem(ROSTER, JSON.stringify(rows));
  const me = loadMe();
  if (me && (me.id === id || me.code === id)) {
    const next = rows.find((r) => r.id === me.id);
    if (next) localStorage.setItem(KEY, JSON.stringify(next));
  }
  return rows;
}

async function persistRemote(m: ContributorMemory) {
  if (!supabase || !isSupabaseConfigured) return;
  await supabase.from('mica_contributors').upsert(
    {
      id: m.id,
      code: m.code,
      status: m.status,
      level: m.level,
      phase: m.phase,
      payload: m,
      updated_at: m.updatedAt,
    },
    { onConflict: 'id' },
  );
}
