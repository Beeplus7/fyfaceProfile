import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PortalChrome from './PortalChrome';
import {
  SIDES,
  clearPortalSession,
  isOnboardingDone,
  loadPortalSession,
  type PortalSession,
} from './session';

export default function PortalPage() {
  const navigate = useNavigate();
  const [session, setSession] = useState<PortalSession | null>(null);

  useEffect(() => {
    setSession(loadPortalSession());
  }, []);

  return (
    <PortalChrome>
      <section className="px-hero w-full px-4 pb-4 pt-10 sm:pt-14 lg:px-8">
        <div className="relative z-[1] mx-auto max-w-[1080px]">
          <p className="font-mono2 text-[11px] font-bold tracking-[0.2em] text-[#FFE500]">
            PORTAL · THREE SIDES · ONE LOGIN
          </p>
          <h1 className="font-display mt-3 text-[clamp(36px,7vw,72px)] font-black leading-[0.92] tracking-[-0.05em]">
            Open the system.
          </h1>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-white/60 sm:text-[18px]">
            Demand, Supply and Platform control — same Exchange, separate consent. Sign in once,
            then pick a door.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            {[
              ['DOORS', '3'],
              ['AUTH', 'ONE LOGIN'],
              ['SPINE', 'UPRM'],
              ['CAPTURE', 'MICA'],
            ].map(([k, v]) => (
              <div key={k} className="rounded-full border border-white/15 bg-[#0B0B0B]/80 px-3 py-2">
                <p className="font-mono2 text-[9px] tracking-[0.16em] text-white/45">{k}</p>
                <p className="text-[13px] font-extrabold">{v}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="relative z-[1] mx-auto max-w-[1080px] space-y-6 px-4 py-8 lg:px-8">
        <div className="grid gap-2 sm:grid-cols-3">
          {SIDES.map((s) => (
            <div key={s.id} className="rounded-2xl border border-white/10 bg-[#0B0B0B]/80 px-4 py-3">
              <p className="font-mono2 text-[10px] font-bold tracking-[0.16em] text-[#8FFF4A]">
                {s.n} · {s.code}
              </p>
              <p className="mt-1 text-[15px] font-extrabold">{s.title}</p>
            </div>
          ))}
        </div>

        {!session ? (
          <div className="rounded-[24px] border border-white/10 bg-[#111]/90 px-5 py-6 sm:px-7">
            <p className="font-mono2 text-[11px] font-bold tracking-[0.16em] text-[#8FFF4A]">
              SIGN IN FIRST
            </p>
            <h2 className="font-display mt-2 text-[28px] font-black tracking-[-0.04em]">
              Unlock a door.
            </h2>
            <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-white/55">
              Google or email — then this portal opens Demand, Supply, or Control for your account.
              Profile showcase stays on MyFace Profile. This login is the Exchange.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link
                to="/dataset-store/portal/signin"
                className="rounded-full bg-[#FFE500] px-5 py-3 text-[13px] font-extrabold text-black"
              >
                Sign in →
              </Link>
              <Link
                to="/dataset-store/portal/signup"
                className="rounded-full border border-white/15 bg-white/5 px-5 py-3 text-[13px] font-extrabold"
              >
                Sign up
              </Link>
            </div>
          </div>
        ) : (
          <div className="rounded-[24px] border border-white/10 bg-[#111]/90 px-5 py-6 sm:px-7">
            <p className="font-mono2 text-[11px] font-bold tracking-[0.16em] text-[#8FFF4A]">SIGNED IN</p>
            <h2 className="font-display mt-1 text-[26px] font-black">{session.name}</h2>
            <p className="text-[14px] text-white/55">{session.email}</p>
            <p className="mt-2 text-[13px] font-semibold text-[#8FFF4A]">
              Access · {session.sides.map((s) => s.toUpperCase()).join(' + ')}
              {session.demo ? ' · DEMO' : ''}
            </p>
            <button
              type="button"
              className="mt-4 rounded-full border border-white/15 bg-white/5 px-4 py-2.5 text-[13px] font-extrabold"
              onClick={() => {
                clearPortalSession();
                setSession(null);
                navigate('/dataset-store/portal/signin');
              }}
            >
              Sign out
            </button>
          </div>
        )}

        <p className="font-mono2 text-[11px] font-bold tracking-[0.16em] text-[#8FFF4A]">OPEN A ROOM</p>
        <div className="grid gap-4 lg:grid-cols-3">
          {SIDES.map((s) => {
            const unlocked = session?.sides.includes(s.id);
            const done = unlocked ? isOnboardingDone(s.id) : false;
            const to = !session
              ? `/dataset-store/portal/signup?side=${s.id}`
              : done
                ? s.href
                : `/dataset-store/portal/onboarding?side=${s.id}`;
            return (
              <article
                key={s.id}
                className={`flex flex-col rounded-[24px] p-5 ${
                  s.tone === 'yellow'
                    ? 'bg-[#FFE500] text-black'
                    : s.tone === 'lime'
                      ? 'bg-[#8FFF4A] text-black'
                      : 'border border-white/10 bg-[#111] text-white'
                }`}
              >
                <p className="font-mono2 text-[11px] font-bold tracking-[0.14em] opacity-60">
                  {s.n} · {s.who}
                </p>
                <h3 className="font-display mt-2 text-[26px] font-black leading-[1.05] tracking-[-0.04em]">
                  {s.title}
                </h3>
                <p className="mt-2 text-[13px] leading-relaxed opacity-75">{s.audience}</p>
                <ul className="mt-4 flex-1 space-y-1.5 text-[13px] font-semibold">
                  {s.jobs.map((j) => (
                    <li key={j}>· {j}</li>
                  ))}
                </ul>
                <Link
                  to={to}
                  className={`mt-5 inline-flex rounded-full px-4 py-3 text-center text-[13px] font-extrabold ${
                    s.tone === 'dark' ? 'bg-[#FFE500] text-black' : 'bg-black text-white'
                  }`}
                >
                  {unlocked ? (done ? `Open ${s.code} →` : 'Continue onboarding →') : `Enter ${s.code} →`}
                </Link>
              </article>
            );
          })}
        </div>
      </div>
    </PortalChrome>
  );
}
