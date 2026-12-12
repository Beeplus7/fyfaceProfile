/** Production identity — cookie + URL handoff. Not a data source. */

export type ProdRole = 'contributor' | 'buyer' | 'admin';

export type ProdSession = {
  role: ProdRole;
  code: string;
  displayName: string;
};

const COOKIE = 'mf_prod';
const MAX_AGE = 60 * 60 * 24 * 30;

export function inferProdRole(code: string, fallback: ProdRole = 'contributor'): ProdRole {
  const c = (code || '').toUpperCase();
  if (c.startsWith('ADMIN')) return 'admin';
  if (c.startsWith('MB-') || c.startsWith('BUY-') || c.startsWith('B-')) return 'buyer';
  if (c.startsWith('MF-')) return 'contributor';
  return fallback;
}

export function onboardingPath(role: ProdRole): string {
  if (role === 'buyer') return '/dataset-store/buyers/onboarding';
  return '/dataset-store/contributors/onboarding';
}

export function dashboardHref(role: ProdRole, code: string): string {
  const r = role === 'admin' ? 'contributor' : role;
  const q = new URLSearchParams({ role: r });
  if (code) q.set('user', code);
  return `/dataset-store/uprm?${q.toString()}`;
}

export function withSession(path: string, session: ProdSession): string {
  const [base, hash] = path.split('#');
  const url = new URL(base, 'https://myfaceprofile.aikova.co.uk');
  url.searchParams.set('role', session.role === 'admin' ? 'admin' : session.role);
  if (session.code) url.searchParams.set('user', session.code);
  return `${url.pathname}?${url.searchParams.toString()}${hash ? `#${hash}` : ''}`;
}

function parseCookie(): ProdSession | null {
  if (typeof document === 'undefined') return null;
  const raw = document.cookie
    .split(';')
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${COOKIE}=`));
  if (!raw) return null;
  try {
    const json = decodeURIComponent(raw.slice(COOKIE.length + 1));
    const s = JSON.parse(json) as ProdSession;
    if (!s?.role) return null;
    return { role: s.role, code: s.code || '', displayName: s.displayName || '' };
  } catch {
    return null;
  }
}

export function readSessionCookie(): ProdSession | null {
  return parseCookie();
}

export function writeSessionCookie(session: ProdSession): void {
  if (typeof document === 'undefined') return;
  const value = encodeURIComponent(JSON.stringify({
    role: session.role,
    code: session.code,
    displayName: session.displayName || '',
  }));
  document.cookie = `${COOKIE}=${value}; Path=/; Max-Age=${MAX_AGE}; SameSite=Lax`;
}

export function clearSessionCookie(): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
}

export function resolveSession(sp: URLSearchParams): ProdSession {
  const qRole = sp.get('role');
  const requested: ProdRole = qRole === 'buyer' ? 'buyer' : qRole === 'admin' ? 'admin' : 'contributor';
  const qUser = (sp.get('user') || '').trim();
  const cookie = parseCookie();
  const code = qUser || cookie?.code || '';
  const role = code ? inferProdRole(code, requested) : requested;
  const displayName = cookie?.displayName || '';
  return { role, code, displayName };
}

export function roleGuardRedirect(session: ProdSession, requested: ProdRole): string | null {
  if (!session.code) return null;
  const actual = inferProdRole(session.code, session.role);
  if (actual === 'admin') return null;
  if (actual !== requested && requested !== 'admin') {
    return dashboardHref(actual, session.code);
  }
  return null;
}
