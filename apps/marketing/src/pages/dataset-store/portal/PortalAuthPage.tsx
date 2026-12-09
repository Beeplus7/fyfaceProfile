import { useMemo, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../product/auth/AuthProvider';
import PortalChrome from './PortalChrome';
import {
  SIDES,
  enterPortalDemo,
  isOnboardingDone,
  loadPortalSession,
  roomPath,
  savePortalSession,
  type PortalSide,
} from './session';

function isSide(v: string | null): v is PortalSide {
  return v === 'demand' || v === 'supply' || v === 'control';
}

export default function PortalAuthPage({ mode }: { mode: 'signin' | 'signup' }) {
  const { configured, signIn, signUp, signInWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const existing = loadPortalSession();
  const requested = params.get('side');
  const initialSide: PortalSide = isSide(requested) ? requested : existing?.primary || 'supply';
  const [side, setSide] = useState<PortalSide>(initialSide);
  const [name, setName] = useState(existing?.name || '');
  const [email, setEmail] = useState(existing?.email || '');
  const [password, setPassword] = useState('');
  const [invite, setInvite] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const meta = useMemo(() => SIDES.find((s) => s.id === side)!, [side]);

  if (existing && mode === 'signin') {
    const dest = isOnboardingDone(existing.primary)
      ? roomPath(existing.primary)
      : `/dataset-store/portal/onboarding?side=${existing.primary}`;
    return <Navigate to={dest} replace />;
  }

  const finish = (demo: boolean) => {
    const session = enterPortalDemo(side, name.trim() || 'Exchange member', email.trim() || 'demo@exchange.local');
    session.demo = demo;
    savePortalSession(session);
    const next = isOnboardingDone(side)
      ? roomPath(side)
      : `/dataset-store/portal/onboarding?side=${side}`;
    navigate(next, { replace: true });
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === 'signup' && !consent) {
      setError('Privacy consent is required to open an Exchange account.');
      return;
    }
    if (side === 'control' && mode === 'signup' && invite.trim().toUpperCase() !== 'MX-CONTROL') {
      setError('Platform control is invitation-only. Use a valid internal code, or open Demand / Supply.');
      return;
    }
    if (!configured) {
      finish(true);
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signup') await signUp(email.trim(), password);
      else await signIn(email.trim(), password);
      finish(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not authenticate');
    } finally {
      setBusy(false);
    }
  };

  return (
    <PortalChrome>
      <div className="relative z-[1] mx-auto grid max-w-[1080px] gap-8 px-4 py-10 lg:grid-cols-[1fr_1.05fr] lg:px-8">
        <div>
          <p className="font-mono2 text-[11px] font-bold tracking-[0.18em] text-[#8FFF4A]">
            {meta.n} · {meta.code}
          </p>
          <h1 className="font-display mt-2 text-[clamp(28px,5vw,48px)] font-black leading-[0.95] tracking-[-0.04em]">
            {mode === 'signup' ? 'Create Exchange access' : 'Sign in to the portal'}
          </h1>
          <p className="mt-3 text-[14px] leading-relaxed text-white/60">{meta.audience}</p>
          <ul className="mt-4 space-y-2 text-[13px] text-white/75">
            {meta.jobs.map((j) => (
              <li key={j} className="flex gap-2">
                <span className="text-[#8FFF4A]">✓</span>
                {j}
              </li>
            ))}
          </ul>
        </div>

        <form
          onSubmit={(e) => void onSubmit(e)}
          className="rounded-[28px] border border-white/10 bg-[#111]/90 p-5 sm:p-7 backdrop-blur-md"
        >
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/45">Pick a door</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {SIDES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSide(s.id)}
                className={`rounded-2xl border px-3 py-3 text-left text-[12px] font-extrabold ${
                  side === s.id
                    ? 'border-transparent bg-[#FFE500] text-black'
                    : 'border-white/10 bg-white/[0.03] text-white/80'
                }`}
              >
                {s.n} {s.code}
              </button>
            ))}
          </div>

          {mode === 'signup' ? (
            <input
              className="mt-4 w-full min-h-12 rounded-xl border border-white/12 bg-black/40 px-3"
              placeholder="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          ) : null}
          <input
            className="mt-3 w-full min-h-12 rounded-xl border border-white/12 bg-black/40 px-3"
            type="email"
            required
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            className="mt-3 w-full min-h-12 rounded-xl border border-white/12 bg-black/40 px-3"
            type="password"
            required={configured}
            minLength={6}
            placeholder={configured ? 'Password (min 6)' : 'Password (demo may skip)'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {mode === 'signup' && side === 'control' ? (
            <>
              <input
                className="mt-3 w-full min-h-12 rounded-xl border border-white/12 bg-black/40 px-3"
                placeholder="Internal invitation code"
                value={invite}
                onChange={(e) => setInvite(e.target.value)}
              />
              <p className="mt-2 text-[11px] text-white/40">
                Control is invitation-only. Demo code: MX-CONTROL
              </p>
            </>
          ) : null}

          {mode === 'signup' ? (
            <label className="mt-4 flex items-start gap-2 text-[12px] leading-relaxed text-white/65">
              <input
                type="checkbox"
                className="mt-1"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />
              <span>
                I have read the{' '}
                <Link to="/legal/privacy" className="text-[#8FFF4A] underline">
                  privacy notice
                </Link>
                . Marketing messages are optional and separate.
              </span>
            </label>
          ) : null}

          {error ? <p className="mt-3 text-sm text-rose-400">{error}</p> : null}

          <button
            type="submit"
            disabled={busy}
            className="mt-5 w-full min-h-12 rounded-full bg-[#FFE500] text-[14px] font-extrabold text-black disabled:opacity-60"
          >
            {busy ? 'Working…' : configured ? (mode === 'signup' ? 'Sign up →' : 'Sign in →') : 'Continue in demo →'}
          </button>

          {configured ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                void signInWithGoogle().catch((err) =>
                  setError(err instanceof Error ? err.message : 'Google sign-in failed'),
                );
              }}
              className="mt-2 w-full min-h-12 rounded-full border border-white/15 font-bold"
            >
              Continue with Google
            </button>
          ) : null}

          <button
            type="button"
            className="mt-2 w-full min-h-12 rounded-full border border-[#8FFF4A]/40 bg-[#8FFF4A]/10 font-bold text-[#8FFF4A]"
            onClick={() => {
              if (mode === 'signup' && !consent) {
                setError('Privacy consent is required to open an Exchange account.');
                return;
              }
              if (side === 'control' && mode === 'signup' && invite.trim().toUpperCase() !== 'MX-CONTROL') {
                setError('Platform control is invitation-only. Use MX-CONTROL in demo, or open Demand / Supply.');
                return;
              }
              finish(true);
            }}
          >
            Continue in demo →
          </button>

          <p className="mt-4 text-center text-[13px] text-white/50">
            {mode === 'signup' ? (
              <>
                Already have access?{' '}
                <Link to={`/dataset-store/portal/signin?side=${side}`} className="text-[#8FFF4A] font-semibold">
                  Sign in
                </Link>
              </>
            ) : (
              <>
                New here?{' '}
                <Link to={`/dataset-store/portal/signup?side=${side}`} className="text-[#8FFF4A] font-semibold">
                  Create access
                </Link>
              </>
            )}
            {' · '}
            <Link to="/dataset-store/portal" className="text-white/70">
              All doors
            </Link>
          </p>
        </form>
      </div>
    </PortalChrome>
  );
}
