import { withSession, type ProdRole, type ProdSession } from './session';

export type NavItem = { id: string; path: string; os05?: boolean };

export const CONTRIBUTOR_NAV: NavItem[] = [
  { id: 'Dashboard', path: '/dataset-store/uprm' },
  { id: 'Account', path: '/dataset-store/account/profile' },
  { id: 'Tasks', path: '/dataset-store/os04' },
  { id: 'Capture Studio', path: '/dataset-store/os05', os05: true },
  { id: 'QA', path: '/dataset-store/os06' },
  { id: 'Packaging', path: '/dataset-store/os07' },
  { id: 'Delivery', path: '/dataset-store/os08' },
  { id: 'Wallet', path: '/dataset-store/os09' },
  { id: 'Legal Proof', path: '/dataset-store/os10' },
  { id: 'Certificates', path: '/dataset-store/os10/certificates' },
  { id: 'Memory', path: '/dataset-store/os03' },
];

export const BUYER_NAV: NavItem[] = [
  { id: 'Dashboard', path: '/dataset-store/uprm' },
  { id: 'Account', path: '/dataset-store/account/profile' },
  { id: 'Briefs', path: '/dataset-store/os04' },
  { id: 'QA Results', path: '/dataset-store/os06' },
  { id: 'Packages', path: '/dataset-store/os07' },
  { id: 'Delivery', path: '/dataset-store/os08' },
  { id: 'Payments', path: '/dataset-store/os09' },
  { id: 'Legal Proof', path: '/dataset-store/os10' },
  { id: 'Memory', path: '/dataset-store/os03' },
];

export const ADMIN_NAV: NavItem[] = [
  { id: 'Dashboard', path: '/dataset-store/uprm' },
  { id: 'Contributors', path: '/dataset-store/mica/admin' },
  { id: 'Buyers', path: '/dataset-store/mica-b/admin' },
  { id: 'Tasks', path: '/dataset-store/os04' },
  { id: 'QA', path: '/dataset-store/os06' },
  { id: 'Packages', path: '/dataset-store/os07' },
  { id: 'Deliveries', path: '/dataset-store/os08' },
  { id: 'Payments', path: '/dataset-store/os09' },
  { id: 'Legal Proof', path: '/dataset-store/os10' },
  { id: 'Cert review', path: '/dataset-store/os10/review' },
  { id: 'Certificates', path: '/dataset-store/os10/certificates' },
  { id: 'Audit', path: '/dataset-store/os10' },
];

export function navFor(role: ProdRole): NavItem[] {
  if (role === 'buyer') return BUYER_NAV;
  if (role === 'admin') return ADMIN_NAV;
  return CONTRIBUTOR_NAV;
}

export function navHref(item: NavItem, session: ProdSession): string {
  if (item.path.startsWith('/dataset-store/mica')) return item.path;
  return withSession(item.path, session);
}

export function isOs05Blocked(role: ProdRole, pathname: string): boolean {
  return role === 'buyer' && /\/os05(?:\/|$)/.test(pathname);
}

export function activeNavId(pathname: string, items: NavItem[]): string {
  if (/\/(contributors|buyers)\/passport(?:\/|$)/.test(pathname)) return 'Account';
  if (/\/dataset-store\/account(?:\/|$)/.test(pathname)) return 'Account';
  if (/\/contributors\/blueprint(?:\/|$)/.test(pathname)) return 'Delivery';
  if (/\/os09\/invoice(?:\/|$)/.test(pathname)) return 'Wallet';
  if (/\/os10\/review(?:\/|$)/.test(pathname)) return 'Cert review';
  if (/\/(os10\/certificates|contributors\/certificates)(?:\/|$)/.test(pathname)) return 'Certificates';
  if (/\/(os10\/evidence|contributors\/evidence)(?:\/|$)/.test(pathname)) return 'Certificates';
  const hit = [...items].reverse().find((i) => pathname === i.path || pathname.startsWith(`${i.path}/`) || pathname === i.path);
  if (pathname.includes('/uprm')) return items[0]?.id || 'Dashboard';
  const byPath = items.find((i) => i.path !== '/dataset-store/uprm' && pathname.startsWith(i.path));
  return byPath?.id || hit?.id || items[0]?.id || 'Dashboard';
}
