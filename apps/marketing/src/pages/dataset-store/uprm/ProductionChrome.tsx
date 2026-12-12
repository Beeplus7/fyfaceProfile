import { Link, useLocation } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { navFor, navHref, activeNavId } from '../../../lib/production/nav';
import { clearSessionCookie, onboardingPath, type ProdSession } from '../../../lib/production/session';
import './uprm.css';

function Pill({ children, bg, fg }: { children: React.ReactNode; bg: string; fg: string }) {
  return (
    <span className="pill" style={{ background: bg, color: fg }}>
      <span className="dot" />
      {children}
    </span>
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
  const greeting = name ? `Welcome back, ${name}` : isBuyer ? 'Buyer UPRM' : session.role === 'admin' ? 'Admin UPRM' : 'Contributor UPRM';

  function logout() {
    clearSessionCookie();
    window.location.assign(onboardingPath(session.role === 'admin' ? 'contributor' : session.role));
  }

  return (
    <header data-safe-area-sticky-top style={{ top: 'var(--safe-area-inset-top)' }} className="sticky z-40 border-b border-white/10 bg-[#0B0B1E]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
        <div className="min-w-0 flex-1">
          <span className="text-[11px] font-bold tracking-[0.18em] text-white/60">MYFACE • UPRM</span>
          <h1 className="font-head text-[clamp(1.15rem,3vw,1.8rem)] font-bold leading-tight [overflow-wrap:anywhere]">{greeting}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {code ? <span className="pill bg-white/10 text-white">{code}</span> : null}
          {complete ? <Pill bg="rgba(143,255,74,.16)" fg="#8FFF4A">Active</Pill> : null}
          {pdid && pdid !== 'Not Created' ? <Pill bg="rgba(0,229,192,.16)" fg="#00E5C0">{isBuyer ? `Buyer ID ${code}` : `PDID ${pdid}`}</Pill> : null}
          {mica && mica !== 'Not Signed' ? <Pill bg="rgba(255,230,0,.16)" fg="#FFE600">MICA {mica}</Pill> : null}
        </div>
        <button type="button" onClick={logout} className="flex items-center gap-2 rounded-full border border-white/15 px-3 py-2 text-sm font-semibold hover:bg-white/10">
          <LogOut size={15} /> Log out
        </button>
      </div>
      <nav className="mx-auto flex max-w-[1280px] gap-2 overflow-x-auto px-4 pb-3 sm:px-6" aria-label="Production">
        {items.map((item) => {
          const href = navHref(item, session);
          const on = active === item.id;
          return (
            <Link
              key={item.id}
              to={href}
              className={`flex-none rounded-full px-4 py-2 text-sm font-bold ${on ? 'bg-white text-[#0B0B1E]' : 'border border-white/15 text-white/70 hover:bg-white/10'}`}
            >
              {item.id}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
