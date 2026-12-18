import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { completePasswordReset, loginWithCode, loginWithPassword, requestPasswordReset, signupAccount } from '../../lib/production/auth';
import { bannerPath, dashboardPath } from '../../lib/uprm/schema';
import { onboardingPath, writeSessionCookie, type ProdRole } from '../../lib/production/session';
import './uprm/uprm.css';

export default function DatasetAuthPage({ mode }: { mode: 'login' | 'signup' | 'reset' | 'confirm' }) {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const role: ProdRole = sp.get('role') === 'buyer' ? 'buyer' : 'contributor';
  const token = (sp.get('token') || '').trim();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setErr('');
    setNotice('');
    setBusy(true);
    try {
      if (mode === 'confirm') {
        const r = await completePasswordReset(token, password);
        if (!r.ok) setErr(r.error || 'Reset failed');
        else {
          setNotice('Password updated. Log in with your email.');
          nav('/dataset-store/login', { replace: true });
        }
        return;
      }
      if (mode === 'reset') {
        const r = await requestPasswordReset(email);
        if (!r.ok) setErr(r.error || 'Reset failed');
        else setNotice('If that email exists, a reset link is queued for 1 hour. Check your inbox.');
        return;
      }
      if (mode === 'signup') {
        const r = await signupAccount(email, password, role);
        if (r.ok && r.session.code) writeSessionCookie(r.session);
        nav(onboardingPath(role), { replace: true });
        return;
      }
      const byCode = code.trim() ? await loginWithCode(code, role) : null;
      const r = byCode?.ok ? byCode : await loginWithPassword(email, password, role);
      if (!r.ok) {
        setErr(r.error);
        return;
      }
      writeSessionCookie(r.session);
      if (!r.complete) {
        nav(onboardingPath(r.session.role === 'admin' ? 'contributor' : r.session.role), { replace: true });
        return;
      }
      const dashRole = r.session.role === 'admin' ? 'contributor' : r.session.role;
      nav(dashboardPath(dashRole, r.session.code), { replace: true });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="px-uprm min-h-screen" data-safe-area-inset-root style={{ boxSizing: 'border-box', paddingTop: 'var(--safe-area-inset-top)' }}>
      <main className="mx-auto max-w-[480px] px-4 py-16">
        <p className="text-[11px] font-bold tracking-[0.18em] text-white/60">MYFACE • PRODUCTION</p>
        <h1 className="font-head mt-2 text-3xl font-bold">
          {mode === 'signup' ? 'Start onboarding' : mode === 'reset' ? 'Reset password' : mode === 'confirm' ? 'Choose a new password' : 'Log in'}
        </h1>
        <p className="mt-2 text-sm text-[#B9B0D6]">
          Sign-up is the companion. No separate auth that skips onboarding. Codes only on shared floors.
        </p>
        <div className="mt-4 flex gap-2">
          <Link to={`?role=contributor`} className={`rounded-full px-4 py-2 text-sm font-bold ${role === 'contributor' ? 'bg-white text-black' : 'border border-white/20'}`}>
            Contributor
          </Link>
          <Link to={`?role=buyer`} className={`rounded-full px-4 py-2 text-sm font-bold ${role === 'buyer' ? 'bg-white text-black' : 'border border-white/20'}`}>
            Buyer
          </Link>
        </div>
        <form onSubmit={(e) => void onSubmit(e)} className="glass mt-6 space-y-3 p-5">
          {mode === 'login' || mode === 'signup' ? (
            <label className="block text-sm">
              MF-XXXX / BUY-XXXX
              <input value={code} onChange={(e) => setCode(e.target.value)} className="mt-1 w-full rounded-xl border border-white/15 bg-[#0B0B1E] px-3 py-2.5" placeholder="MF-0001" />
            </label>
          ) : null}
          {mode !== 'confirm' ? (
            <label className="block text-sm">
              Email
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-xl border border-white/15 bg-[#0B0B1E] px-3 py-2.5" required={mode === 'reset'} />
            </label>
          ) : null}
          {mode === 'login' || mode === 'signup' || mode === 'confirm' ? (
            <label className="block text-sm">
              {mode === 'confirm' ? 'New password' : 'Password'}
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded-xl border border-white/15 bg-[#0B0B1E] px-3 py-2.5" minLength={mode === 'confirm' ? 8 : undefined} />
            </label>
          ) : null}
          {mode === 'confirm' && !token ? <p className="text-sm text-[#FFE600]">This page needs a token from the email link.</p> : null}
          {err ? <p className="text-sm text-[#FFE600]">{err}</p> : null}
          {notice ? <p className="text-sm text-[#8FFF4A]">{notice}</p> : null}
          <button type="submit" disabled={busy} className="rounded-full px-5 py-2.5 text-sm font-bold text-black disabled:opacity-50" style={{ background: '#8FFF4A' }}>
            {busy ? 'Working…' : mode === 'signup' ? 'Create + start onboarding' : mode === 'reset' ? 'Request reset' : mode === 'confirm' ? 'Save password' : 'Continue'}
          </button>
        </form>
        <p className="mt-4 text-sm text-[#8E86AD]">
          {mode === 'login' ? (
            <>
              New here? <Link to={`/dataset-store/signup?role=${role}`}>Start onboarding</Link>
              {' · '}
              <Link to="/dataset-store/reset">Forgot password</Link>
            </>
          ) : (
            <Link to={`/dataset-store/login?role=${role}`}>Back to log in</Link>
          )}
        </p>
        <p className="mt-6 text-xs text-[#8E86AD]">
          Incomplete onboarding resumes the companion. Complete profiles open {bannerPath(role === 'buyer' ? 'buyer' : 'contributor', 'CODE').split('?')[0]} then UPRM.
        </p>
      </main>
    </div>
  );
}
