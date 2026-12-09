import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import ExchangeHeader from '../ExchangeHeader';

export default function PortalChrome({ children }: { children: ReactNode }) {
  return (
    <div
      data-safe-area-inset-root
      className="px-exchange-root min-h-screen overflow-x-clip"
      style={{ paddingTop: 'var(--safe-area-inset-top)' }}
    >
      <div
        className="px-glow pointer-events-none"
        style={{ position: 'fixed', inset: 0, zIndex: 0 }}
        aria-hidden
      >
        <span className="px-g1" />
        <span className="px-g2" />
        <span className="px-g3" />
      </div>
      <div className="relative z-[1]">
        <ExchangeHeader />
        {children}
        <footer className="border-t border-white/10 px-4 py-8 text-center text-[11px] text-white/40">
          Physical AI Data Exchange · three sides · one portal ·{' '}
          <Link to="/legal/privacy" className="text-white/60 underline">
            Privacy
          </Link>
        </footer>
      </div>
    </div>
  );
}
