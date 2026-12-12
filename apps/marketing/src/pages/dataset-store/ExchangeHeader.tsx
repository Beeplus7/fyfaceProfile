import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, ShoppingCart, X } from 'lucide-react';
import FloatingVisualGuide from './FloatingVisualGuide';

export default function ExchangeHeader({
  cartCount,
  onCart,
}: {
  cartCount?: number;
  onCart?: () => void;
}) {
  const { hash, pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const here = `${pathname}${hash}`;
  const buyers = pathname.startsWith('/dataset-store/buyers');
  const contributors = pathname.startsWith('/dataset-store/contributors');
  const portal = pathname.startsWith('/dataset-store/portal');
  const NAV = [
    { href: '/dataset-store', label: 'Home' },
    { href: '/dataset-store/buyers', label: 'For Buyers' },
    { href: '/dataset-store/contributors', label: 'For Contributors' },
    { href: '/dataset-store/portal', label: 'Portal' },
    {
      href: buyers ? '/dataset-store/buyers#how' : '/dataset-store/contributors#path',
      label: 'How It Works',
    },
    {
      href: contributors ? '/dataset-store/contributors#film' : '/dataset-store/buyers#quality',
      label: contributors ? 'Capture standards' : 'Quality & Licensing',
    },
    {
      href: contributors ? '/dataset-store/contributors#pilot' : '/dataset-store/buyers#enquiry',
      label: contributors ? 'Pilot programme' : 'Enterprise',
    },
  ];

  return (
    <header
      data-safe-area-sticky-top
      className="px-nav sticky top-[var(--safe-area-inset-top)] z-[70]"
    >
      <div className="mx-auto flex h-[72px] max-w-[1280px] items-center justify-between gap-3 px-4 lg:px-8">
        <Link to="/dataset-store" className="flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#FFE500] text-[18px] font-black text-black">
            M
          </span>
          <span className="leading-[1.05]">
            <span className="block text-[15px] font-extrabold tracking-[-0.03em] text-white">MyFace</span>
            <span className="block text-[9px] font-bold uppercase tracking-[0.14em] text-white/45">
              Physical AI Data Exchange
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 xl:flex">
          {NAV.map((item) => {
            const isHome = item.href === '/dataset-store';
            const isBuyers = item.href === '/dataset-store/buyers';
            const isContributors = item.href === '/dataset-store/contributors';
            const isPortal = item.href === '/dataset-store/portal';
            const active = isHome
              ? pathname === '/dataset-store' && !hash
              : isBuyers
                ? buyers && !hash
                : isContributors
                  ? contributors && !hash
                  : isPortal
                    ? portal
                    : here === item.href ||
                      (contributors && hash && item.href.endsWith(hash)) ||
                      (buyers && hash && item.href.endsWith(hash));
            return (
              <Link
                key={item.label}
                to={item.href}
                className={`rounded-full px-3 py-1.5 text-[13px] font-semibold transition ${
                  active ? 'bg-[#FFE500] text-black' : 'text-white/70 hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {onCart ? (
          <button
            type="button"
            onClick={onCart}
            className="relative rounded-full border border-white/15 p-2 text-white"
            aria-label="Open cart"
          >
            <ShoppingCart size={16} />
            {(cartCount || 0) > 0 ? (
              <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-[#FFE500] text-[9px] font-black text-black">
                {cartCount}
              </span>
            ) : null}
          </button>
          ) : null}
          <Link
            to={buyers ? '/dataset-store/login?role=buyer' : '/dataset-store/login?role=contributor'}
            className="hidden rounded-full border border-white/20 px-4 py-2 text-[13px] font-semibold text-white sm:inline-flex"
          >
            Sign In
          </Link>
          <Link
            to={
              buyers
                ? '/dataset-store/buyers/onboarding'
                : contributors
                  ? '/dataset-store/contributors/onboarding'
                  : '/dataset-store/signup'
            }
            className="hidden rounded-full bg-[#FFE500] px-4 py-2 text-[13px] font-extrabold text-black sm:inline-flex"
          >
            {buyers ? 'Open Demand →' : contributors ? 'Open Supply →' : 'Start onboarding →'}
          </Link>
          <button
            type="button"
            className="rounded-full border border-white/15 p-2 text-white xl:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>
      </div>

      <FloatingVisualGuide />

      {open ? (
        <div className="border-t border-white/10 bg-black px-4 py-4 xl:hidden">
          <div className="flex flex-col gap-1">
            {NAV.map((item) => (
              <Link
                key={item.label}
                to={item.href}
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-2.5 text-[14px] font-semibold text-white/80"
              >
                {item.label}
              </Link>
            ))}
            <Link
              to="/dataset-store/portal/signin"
              onClick={() => setOpen(false)}
              className="rounded-xl px-3 py-2.5 text-[14px] font-semibold"
            >
              Sign In
            </Link>
            <Link
              to={
                buyers
                  ? '/dataset-store/portal/signup?side=demand'
                  : contributors
                    ? '/dataset-store/portal/signup?side=supply'
                    : '/dataset-store/portal'
              }
              onClick={() => setOpen(false)}
              className="mt-1 rounded-full bg-[#FFE500] px-4 py-2.5 text-center text-[14px] font-extrabold text-black"
            >
              {buyers ? 'Open Demand →' : contributors ? 'Open Supply →' : 'Open portal →'}
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
