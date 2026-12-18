import { useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useSearchParams } from 'react-router-dom';
import { loadOnboardingMemory } from '../../../lib/uprm/db';
import { isOs05Blocked } from '../../../lib/production/nav';
import {
  dashboardHref,
  onboardingPath,
  resolveSession,
  roleGuardRedirect,
  writeSessionCookie,
  type ProdRole,
} from '../../../lib/production/session';
import ProductionChrome from './ProductionChrome';
import './uprm.css';

export default function ProductionLayout() {
  const [sp] = useSearchParams();
  const loc = useLocation();
  const session = resolveSession(sp);
  const requested: ProdRole = sp.get('role') === 'buyer' ? 'buyer' : sp.get('role') === 'admin' ? 'admin' : session.role;
  const [displayName, setDisplayName] = useState(session.displayName);
  const [pdid, setPdid] = useState('');
  const [mica, setMica] = useState('');
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    if (session.code) writeSessionCookie({ ...session, displayName });
  }, [session.code, session.role, displayName]);

  useEffect(() => {
    if (!session.code) return;
    const role = session.role === 'admin' ? 'contributor' : session.role;
    void loadOnboardingMemory(session.code, role)
      .then((mem) => {
        if (!mem) return;
        setDisplayName(mem.displayName);
        setPdid(mem.pdidStatus);
        setMica(mem.micaConsent);
        setComplete(mem.complete);
        writeSessionCookie({ ...session, displayName: mem.displayName });
      })
      .catch(() => {
        /* chrome still renders with code */
      });
  }, [session.code, session.role]);

  const isPassport = /\/(contributors|buyers)\/passport(?:\/|$)/.test(loc.pathname);
  if (!session.code && !isPassport) {
    return <Navigate to={onboardingPath(requested === 'admin' ? 'contributor' : requested)} replace />;
  }

  const mismatch = roleGuardRedirect(session, requested);
  if (mismatch && loc.pathname.includes('/uprm')) {
    return <Navigate to={mismatch} replace />;
  }

  if (isOs05Blocked(session.role, loc.pathname)) {
    const dest = dashboardHref('buyer', session.code);
    return (
      <div className="px-uprm min-h-screen" data-safe-area-inset-root style={{ boxSizing: 'border-box', paddingTop: 'var(--safe-area-inset-top)' }}>
        <ProductionChrome session={session} displayName={displayName} pdid={pdid} mica={mica} complete={complete} />
        <main className="mx-auto max-w-[640px] px-4 py-16 text-center">
          <p className="font-head text-2xl font-bold">Capture Studio is Contributor Only</p>
          <p className="mt-3 text-sm text-[#B9B0D6]">Buyers see capture spec on briefs. Studio upload is locked to the contributor who accepted the task.</p>
          <Link to={dest} className="mt-6 inline-block rounded-full px-5 py-3 text-sm font-bold text-[#0B0B1E]" style={{ background: '#8FFF4A' }}>
            Back to Buyer UPRM
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="px-uprm min-h-screen overflow-x-clip" data-safe-area-inset-root style={{ boxSizing: 'border-box', paddingTop: 'var(--safe-area-inset-top)' }}>
      <ProductionChrome session={session} displayName={displayName} pdid={pdid} mica={mica} complete={complete} />
      <Outlet />
    </div>
  );
}
