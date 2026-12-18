import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  BadgeCheck,
  Building2,
  ChevronDown,
  ClipboardList,
  FileSearch,
  Landmark,
  LayoutDashboard,
  LogOut,
  Package,
  Play,
  Settings,
  ShieldCheck,
  Sparkles,
  Truck,
  User,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { navFor, navHref, activeNavId, type NavItem } from '../../../lib/production/nav';
import { clearSessionCookie, onboardingPath, withSession, type ProdSession } from '../../../lib/production/session';
import { ACCOUNT_EVENT, loadProfileOverlay, loadSettings } from '../../../lib/account/store';
import './uprm.css';

const NAV_ICONS: Record<string, LucideIcon> = {
  Dashboard: LayoutDashboard,
  Account: User,
  Tasks: ClipboardList,
  Briefs: ClipboardList,
  'Capture Studio': Play,
  QA: ShieldCheck,
  'QA Results': ShieldCheck,
  Packaging: Package,
  Packages: Package,
  Delivery: Truck,
  Deliveries: Truck,
  Wallet: Wallet,
  Payments: Wallet,
  'Legal Proof': BadgeCheck,
  Certificates: BadgeCheck,
  'Cert review': FileSearch,
  Memory: Sparkles,
  Contributors: Users,
  Buyers: Building2,
  Audit: FileSearch,
};

const FEED_METRICS: { k: string; v: string; sub: string; href: string; icon: LucideIcon; highlight?: boolean }[] = [
  { k: 'Tasks', v: '24', sub: '18 accepted', href: '/dataset-store/os04', icon: ClipboardList },
  { k: 'Capture', v: '14', sub: 'OS 05 studio', href: '/dataset-store/os05', icon: Play },
  { k: 'In QA', v: '5', sub: '4 in review', href: '/dataset-store/os06', icon: ShieldCheck },
  { k: 'Packaged', v: '9', sub: 'PKG-044 sealed', href: '/dataset-store/os07', icon: Package },
  { k: 'Delivered', v: '8', sub: 'Checksum verified', href: '/dataset-store/os08', icon: Truck },
  { k: 'Compliance', v: '73% → 100%', sub: 'MICA + PDID', href: '/dataset-store/os10', icon: BadgeCheck, highlight: true },
];

function initials(name: string, code: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  if (parts[0]) return parts[0].slice(0, 2).toUpperCase();
  return (code || 'MF').slice(0, 2).toUpperCase();
}

function AccountMenu({
  session,
  displayName,
  code,
  complete,
  pdid,
  mica,
  onLogout,
}: {
  session: ProdSession;
  displayName: string;
  code: string;
  complete?: boolean;
  pdid?: string;
  mica?: string;
  onLogout: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [, tick] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const on = () => tick((n) => n + 1);
    window.addEventListener(ACCOUNT_EVENT, on);
    return () => window.removeEventListener(ACCOUNT_EVENT, on);
  }, []);
  const overlay = loadProfileOverlay(code);
  const name = overlay?.displayName || displayName || session.displayName || (session.role === 'buyer' ? 'Buyer' : 'Contributor');
  const href = (path: string) => withSession(path, session);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const items: { to?: string; label: string; Icon: LucideIcon; action?: () => void; danger?: boolean }[] = [
    { to: href('/dataset-store/account/profile'), label: 'Profile', Icon: User },
    { to: href('/dataset-store/account/bank'), label: 'Account / bank details', Icon: Landmark },
    { to: href(session.role === 'buyer' ? '/dataset-store/buyers/passport' : '/dataset-store/contributors/passport'), label: 'Digital passport', Icon: BadgeCheck },
    { to: href('/dataset-store/os10/certificates'), label: 'Certificates', Icon: ShieldCheck },
    { to: href('/dataset-store/account/settings'), label: 'System settings', Icon: Settings },
    { label: 'Sign out', Icon: LogOut, action: onLogout, danger: true },
  ];

  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-full py-0.5 pl-0.5 pr-2 hover:bg-white/[0.04]"
      >
        <div className="h-9 w-9 rounded-full p-[2px] ring-2 ring-[#8FFF4A]">
          <div className="grid h-full w-full place-items-center rounded-full bg-[#0B0B1E] text-[11px] font-bold">
            {initials(name, code)}
          </div>
        </div>
        <div className="hidden text-left md:block">
          <div className="text-[13px] font-semibold leading-none">{name}</div>
          <div className="mt-0.5 text-[10px] text-white/45">
            {code || 'No code'}
            {complete ? ' • Active' : ''}
            {pdid && pdid !== 'Not Created' ? ` • PDID ${pdid}` : ''}
            {mica && mica !== 'Not Signed' ? ' • MICA' : ''}
          </div>
        </div>
        <ChevronDown size={14} className={`text-white/50 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-[260px] overflow-hidden rounded-2xl border border-white/12 bg-[#120826]/98 p-1.5 shadow-[0_16px_40px_rgba(8,4,24,0.7)] backdrop-blur-xl"
        >
          <div className="rounded-xl bg-white/[0.04] px-3 py-2.5">
            <p className="text-[12px] font-semibold">{name}</p>
            <p className="text-[10px] text-white/45">{code} · {session.role}</p>
          </div>
          {items.map((item) =>
            item.to ? (
              <Link
                key={item.label}
                role="menuitem"
                to={item.to}
                onClick={() => setOpen(false)}
                className="mt-0.5 flex items-center gap-2 rounded-xl px-3 py-2.5 text-[13px] font-medium text-white/85 hover:bg-white/10"
              >
                <item.Icon size={15} className="text-[#8FFF4A]" />
                {item.label}
              </Link>
            ) : (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  item.action?.();
                }}
                className={`mt-0.5 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium hover:bg-white/10 ${item.danger ? 'text-red-300' : 'text-white/85'}`}
              >
                <item.Icon size={15} />
                {item.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}

export default function ProductionChrome({
  session,
  displayName,
  pdid,
  mica,
  complete,
}: {
  session: ProdSession;
  displayName: string;
  pdid?: string;
  mica?: string;
  complete?: boolean;
}) {
  const { pathname } = useLocation();
  const items = navFor(session.role);
  const active = activeNavId(pathname, items);
  const name = displayName || session.displayName;
  const code = session.code;
  const isBuyer = session.role === 'buyer';
  const isAdmin = session.role === 'admin';
  const [, tick] = useState(0);
  const compact = loadSettings().compactNav;
  useEffect(() => {
    const on = () => tick((n) => n + 1);
    window.addEventListener(ACCOUNT_EVENT, on);
    return () => window.removeEventListener(ACCOUNT_EVENT, on);
  }, []);
  function logout() {
    clearSessionCookie();
    window.location.assign(onboardingPath(isAdmin ? 'contributor' : session.role));
  }

  return (
    <header
      data-safe-area-sticky-top
      style={{ top: 'var(--safe-area-inset-top)' }}
      className="sticky z-40 border-b border-white/[0.06] bg-[#0B0B1E]/92 backdrop-blur-2xl"
    >
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link to={withSession('/dataset-store/uprm', session)} className="flex min-w-0 items-center gap-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#FFE500] text-[11px] font-black text-black">
            MF
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-semibold tracking-tight text-white">MyFace</span>
            <span className="mt-0.5 inline-flex rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium tracking-[0.16em] text-white/50">
              UPRM OS
            </span>
          </span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] p-1 md:flex">
            <span className="px-2 text-[11px] font-medium tracking-wide text-white/45">View as:</span>
            <Link
              to={isBuyer ? '/dataset-store/login?role=contributor' : withSession('/dataset-store/uprm', session)}
              className={`rounded-full px-3 py-1.5 text-[12px] font-semibold ${
                !isBuyer && !isAdmin ? 'bg-white text-black shadow' : 'text-white/50 hover:text-white'
              }`}
            >
              Contributor
            </Link>
            <Link
              to={isBuyer ? withSession('/dataset-store/uprm', session) : '/dataset-store/login?role=buyer'}
              className={`rounded-full px-3 py-1.5 text-[12px] font-semibold ${
                isBuyer ? 'bg-[#8FFF4A] text-black shadow' : 'text-white/50 hover:text-white'
              }`}
            >
              Buyer
            </Link>
          </div>
          <div className="hidden h-6 w-px bg-white/10 md:block" />
          <AccountMenu
            session={session}
            displayName={name}
            code={code}
            complete={complete}
            pdid={pdid}
            mica={mica}
            onLogout={logout}
          />
        </div>
      </div>

      {!compact && (
      <div className="border-t border-white/[0.06] bg-[#120826]">
        <div className="scrollbar-none mx-auto flex max-w-[1280px] items-stretch overflow-x-auto px-2 py-2 sm:px-6">
          {FEED_METRICS.map((m) => (
            <Link
              key={m.k}
              to={withSession(m.href, session)}
              className="flex min-w-[148px] flex-1 items-center gap-3 border-r border-white/[0.06] px-4 py-1 last:border-0"
            >
              <span
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                  m.highlight ? 'bg-[#FFE500]/15 text-[#FFE500]' : 'bg-white/[0.06] text-white/50'
                }`}
              >
                <m.icon size={16} />
              </span>
              <span className="min-w-0">
                <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40">{m.k}</span>
                <span className={`font-head block text-[14px] font-semibold ${m.highlight ? 'text-[#FFE500]' : 'text-white'}`}>
                  {m.v}
                </span>
                <span className="block text-[10px] text-white/40">{m.sub}</span>
              </span>
            </Link>
          ))}
        </div>
      </div>
      )}

      <nav className="scrollbar-none mx-auto flex max-w-[1280px] items-center gap-1 overflow-x-auto px-2 py-2 sm:px-6" aria-label="Production">
        {items.map((item: NavItem) => {
          const href = navHref(item, session);
          const on = active === item.id;
          const Icon = NAV_ICONS[item.id] || LayoutDashboard;
          return (
            <Link
              key={item.id}
              to={href}
              className={`flex flex-none items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-2 text-[12px] font-medium transition ${
                on
                  ? 'border-white/20 bg-white text-black'
                  : 'border-white/[0.08] bg-white/[0.02] text-white/55 hover:border-white/15 hover:text-white'
              }`}
            >
              <Icon size={14} />
              {item.id}
            </Link>
          );
        })}
        <span className="ml-auto hidden items-center gap-2 md:flex">
          <span className="text-[11px] text-white/40">UPRM feed preview</span>
          <span className="h-2 w-2 animate-pulse rounded-full bg-[#8FFF4A]" />
        </span>
      </nav>
    </header>
  );
}
