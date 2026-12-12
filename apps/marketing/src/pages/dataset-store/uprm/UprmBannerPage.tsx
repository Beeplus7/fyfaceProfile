import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import {
  bannerCopy,
  bannerPath,
  countdownProgress,
  dashboardPath,
  inferRoleFromCode,
  nextCountdown,
  type UprmRole,
} from '../../../lib/uprm/schema';
import { loadOnboardingMemory, markBannerShown } from '../../../lib/uprm/db';
import { writeSessionCookie } from '../../../lib/production/session';
import './uprm.css';

export default function UprmBannerPage() {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const requested: UprmRole = sp.get('role') === 'buyer' ? 'buyer' : 'contributor';
  const user = (sp.get('user') || '').trim();
  const role = inferRoleFromCode(user, requested);
  const [count, setCount] = useState(5);
  const [err, setErr] = useState('');
  const [ready, setReady] = useState(false);
  const [copy, setCopy] = useState(() => bannerCopy(role, 'Contributor', user || 'MF-XXXX', 'Created', 'Signed'));

  const dest = useMemo(() => dashboardPath(role, user), [role, user]);
  const profileHref = `/dataset-store/os01?role=${role}`;

  useEffect(() => {
    if (role !== requested && user) {
      nav(bannerPath(role, user), { replace: true });
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        if (!user) throw new Error('Missing contributor or buyer code');
        const mem = await Promise.race([
          loadOnboardingMemory(user, role),
          new Promise<never>((_, rej) =>
            setTimeout(() => rej(new Error('Postgres REST timed out — the VPS is not responding.')), 8000),
          ),
        ]);
        if (cancelled) return;
        const name = mem?.displayName || (role === 'buyer' ? 'Buyer' : 'Contributor');
        writeSessionCookie({ role, code: user, displayName: name });
        setCopy(bannerCopy(role, name, user, mem?.pdidStatus || 'Created', mem?.micaConsent || 'Signed'));
        await markBannerShown(user, role);
        if (!cancelled) setReady(true);
      } catch (e) {
        if (!cancelled) setErr(e instanceof Error ? e.message : 'Could not save banner state');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [role, requested, user, nav]);

  useEffect(() => {
    if (!ready || err) return;
    if (count <= 0) {
      nav(dest, { replace: true });
      return;
    }
    const t = setTimeout(() => setCount((c) => nextCountdown(c)), 1000);
    return () => clearTimeout(t);
  }, [count, ready, err, dest, nav]);

  const bits = Array.from({ length: 28 }, (_, i) => i);
  const colors = ['#8FFF4A', '#00E5C0', '#FFE600', '#8B5CF6', '#FF8A00'];

  return (
    <div className="px-uprm relative min-h-screen overflow-x-clip" data-safe-area-inset-root style={{ boxSizing: 'border-box', paddingTop: 'var(--safe-area-inset-top)' }}>
      <div className="px-uprm-confetti" aria-hidden>
        {bits.map((i) => (
          <i
            key={i}
            style={{
              left: `${(i * 37) % 100}%`,
              background: colors[i % colors.length],
              animationDelay: `${(i % 9) * 0.18}s`,
              transform: `rotate(${i * 18}deg)`,
            }}
          />
        ))}
      </div>
      <main className="relative mx-auto max-w-[1080px] px-4 py-8 sm:px-8 sm:py-14">
        <div className="flex items-center justify-between">
          <span className="font-head font-bold tracking-[0.18em] text-[13px] text-white/80">
            MYFACE <span style={{ color: '#8FFF4A' }}>•</span> UPRM
          </span>
        </div>
        {err ? (
          <div className="glass-strong mx-auto mt-16 max-w-[620px] p-6 text-center">
            <p className="font-head text-2xl font-bold">Could not open congratulations</p>
            <p className="mt-2 text-sm text-[#B9B0D6]">{err}</p>
            <button type="button" onClick={() => window.location.reload()} className="mt-5 rounded-full bg-white px-4 py-2.5 text-sm font-bold text-[#0B0B1E]">
              Retry
            </button>
          </div>
        ) : (
          <div className="mt-10 text-center sm:mt-16">
            <div className="mx-auto inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold" style={{ background: 'rgba(143,255,74,.16)', color: '#8FFF4A' }}>
              <CheckCircle2 size={16} /> {copy.congratulations}
            </div>
            <h1 className="font-head mt-6 font-extrabold leading-[0.95] text-[clamp(2.6rem,7vw,5.2rem)] [overflow-wrap:anywhere]">
              <span className="grad-text">{copy.title}</span>
            </h1>
            <p className="mx-auto mt-5 max-w-[620px] text-base text-[#B9B0D6] sm:text-lg">{copy.live}</p>
            <p className="mt-3 text-sm font-bold tracking-wide text-white/80">{copy.line}</p>
            <div className="mx-auto mt-8 flex max-w-[520px] flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => nav(dest, { replace: true })}
                className="inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-bold text-[#0B0B1E]"
                style={{ background: '#8FFF4A' }}
              >
                Go to Dashboard Now <ArrowRight size={16} />
              </button>
              <Link to={profileHref} className="inline-flex items-center gap-2 rounded-full border border-white/20 px-5 py-3 text-sm font-semibold hover:bg-white/10">
                View My Profile
              </Link>
            </div>
            <div className="mx-auto mt-10 max-w-[520px] text-left">
              <div className="flex justify-between text-sm font-semibold">
                <span className="inline-flex items-center gap-2">
                  <Sparkles size={14} className="text-[#8FFF4A]" /> Opening UPRM
                </span>
                <span className="font-head text-2xl" style={{ color: '#FFE600' }}>
                  {count}
                </span>
              </div>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${countdownProgress(count)}%`, background: 'linear-gradient(90deg,#8FFF4A,#00E5C0)' }} />
              </div>
              <div className="mt-2 flex justify-between text-xs text-[#8E86AD]">
                <span>5</span>
                <span>4</span>
                <span>3</span>
                <span>2</span>
                <span>1</span>
              </div>
              <p className="mt-3 text-center text-sm text-[#B9B0D6]">Auto-redirect in {count} {count === 1 ? 'second' : 'seconds'}.</p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
