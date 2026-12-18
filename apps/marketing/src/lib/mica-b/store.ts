import { supabase, isSupabaseConfigured } from '../supabase';
import { emptyBuyer, type BuyerMemory } from './types';
import { BUYER_DEMO } from './demo';
import { buildBuyerTodos, classifyBuyer, scoreBuyer } from './readiness';
import { buildSpecFilters } from './matching';
import { markOnboardingDone } from '../../pages/dataset-store/portal/session';

const KEY = 'px_mica_b_me';
const ROSTER = 'px_mica_b_roster';

function refresh(m: BuyerMemory): BuyerMemory {
  const n = { ...m, updatedAt: new Date().toISOString() };
  n.level = Math.max(n.level, classifyBuyer(n)) as BuyerMemory['level'];
  n.specFilters = buildSpecFilters(n);
  n.todos = buildBuyerTodos(n);
  const r = scoreBuyer(n);
  if (n.phase >= 10) n.draft = false;
  if (r.total >= 80 && n.company.kycStatus === 'passed') n.draft = n.phase < 8;
  return n;
}

export function loadBuyer(): BuyerMemory | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as BuyerMemory) : null;
  } catch {
    return null;
  }
}

export function saveBuyer(m: BuyerMemory) {
  const next = refresh(m);
  localStorage.setItem(KEY, JSON.stringify(next));
  upsertRoster(next);
  if (next.phase >= 10 || next.level >= 3) {
    markOnboardingDone('demand', { micaB: next.code, __done: true });
  }
  void persistRemote(next);
  void import('../os04/db')
    .then(({ syncBuyerRequestFromMemory }) => syncBuyerRequestFromMemory(next))
    .catch(() => {
      /* OS 04 tables may not exist yet — onboarding must not fail */
    });
  return next;
}

export function startBuyer(seed?: Partial<BuyerMemory>) {
  const existing = loadBuyer();
  if (existing) return existing;
  return saveBuyer(emptyBuyer(seed));
}

/** Locked MICA-B shell still caches locally. Empty cache hydrates from Postgres. */
export async function hydrateBuyer(code?: string): Promise<BuyerMemory | null> {
  const local = loadBuyer();
  if (local) return local;
  if (!supabase || !isSupabaseConfigured) return null;
  const key = (code || '').trim();
  if (!key || !/^[A-Za-z0-9-]+$/.test(key)) return null;
  const { data, error } = await supabase.from('mica_buyers').select('payload').eq('code', key).maybeSingle();
  if (error || !data?.payload) return null;
  const payload = data.payload as BuyerMemory;
  localStorage.setItem(KEY, JSON.stringify(payload));
  upsertRoster(payload);
  return payload;
}

export function resetBuyer() {
  localStorage.removeItem(KEY);
}

function readRoster(): BuyerMemory[] {
  try {
    const raw = localStorage.getItem(ROSTER);
    if (raw) return JSON.parse(raw) as BuyerMemory[];
  } catch {
    /* ignore */
  }
  return BUYER_DEMO.map((d) => structuredClone(d));
}

export function buyerRoster(): BuyerMemory[] {
  const rows = readRoster();
  const me = loadBuyer();
  const merged = me ? [me, ...rows.filter((r) => r.id !== me.id && r.code !== me.code)] : rows;
  localStorage.setItem(ROSTER, JSON.stringify(merged));
  return merged;
}

function upsertRoster(m: BuyerMemory) {
  const rows = readRoster().filter((r) => r.id !== m.id && r.code !== m.code);
  rows.unshift(m);
  localStorage.setItem(ROSTER, JSON.stringify(rows));
}

export function updateBuyerRoster(id: string, patch: Partial<BuyerMemory>) {
  const rows = buyerRoster().map((r) => (r.id === id || r.code === id ? refresh({ ...r, ...patch }) : r));
  localStorage.setItem(ROSTER, JSON.stringify(rows));
  const me = loadBuyer();
  if (me && (me.id === id || me.code === id)) {
    const next = rows.find((r) => r.id === me.id);
    if (next) localStorage.setItem(KEY, JSON.stringify(next));
  }
  return rows;
}

async function persistRemote(m: BuyerMemory) {
  if (!supabase || !isSupabaseConfigured) return;
  await supabase.from('mica_buyers').upsert(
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
