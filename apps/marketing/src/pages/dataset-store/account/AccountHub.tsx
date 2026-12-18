import { useEffect, useState, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { BadgeCheck, Building2, Landmark, LogOut, Settings, ShieldCheck, User } from 'lucide-react';
import { loadProfileOverlay, loadBank, loadSettings, saveBank, saveProfileOverlay, saveSettings, type BankDetails, type BankMethod, type SystemSettings } from '../../../lib/account/store';
import { hydrateMe, loadMe, saveMe } from '../../../lib/mica/store';
import { loadOnboardingMemory } from '../../../lib/uprm/db';
import {
  changeAccountPassword,
  fetchAccountByCode,
  registerAccountCredentials,
  updateAccountEmail,
} from '../../../lib/production/auth';
import { clearSessionCookie, onboardingPath, resolveSession, withSession } from '../../../lib/production/session';
import type { OnboardingMemory } from '../../../lib/uprm/schema';

type Tab = 'profile' | 'bank' | 'settings';

function tabOf(path: string): Tab {
  if (path.includes('/bank')) return 'bank';
  if (path.includes('/settings')) return 'settings';
  return 'profile';
}

export default function AccountHub() {
  const loc = useLocation();
  const [sp] = useSearchParams();
  const session = resolveSession(sp);
  const tab = tabOf(loc.pathname);
  const code = session.code;
  const [overlay, setOverlay] = useState(() => loadProfileOverlay(code));
  const [bank, setBank] = useState(() => loadBank(code));
  const [settings, setSettings] = useState<SystemSettings>(() => loadSettings());
  const [memName, setMemName] = useState(session.displayName);
  const [memCity, setMemCity] = useState('');
  const [memLang, setMemLang] = useState('');
  const [uprm, setUprm] = useState<OnboardingMemory | null>(null);
  const [notice, setNotice] = useState('');
  const [draftName, setDraftName] = useState('');
  const [draftCity, setDraftCity] = useState('');
  const [draftLang, setDraftLang] = useState('English');
  const [beneficiary, setBeneficiary] = useState('');
  const [country, setCountry] = useState('');
  const [currency, setCurrency] = useState<BankDetails['currency']>('MFC');
  const [method, setMethod] = useState<BankMethod>('MCLWallet');
  const [bankName, setBankName] = useState('');
  const [last4, setLast4] = useState('');
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [accountLinked, setAccountLinked] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [draftEmail, setDraftEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    const mica = loadMe();
    setMemName(overlay?.displayName || mica?.identity.displayName || mica?.identity.firstName || session.displayName);
    setMemCity(overlay?.city || mica?.identity.city || '');
    setMemLang(overlay?.language || mica?.identity.language || '');
    setDraftName(overlay?.displayName || mica?.identity.displayName || mica?.identity.firstName || session.displayName || '');
    setDraftCity(overlay?.city || mica?.identity.city || '');
    setDraftLang(overlay?.language || mica?.identity.language || 'English');
    setBeneficiary(bank?.beneficiary || mica?.payment.beneficiary || [mica?.identity.firstName, mica?.identity.surname].filter(Boolean).join(' ') || '');
    setCountry(bank?.country || mica?.payment.country || mica?.identity.country || '');
    setCurrency(bank?.currency || 'MFC');
    setMethod(bank?.method || 'MCLWallet');
    setBankName(bank?.bankName || '');
    setLast4(bank?.last4 || '');
    void hydrateMe(code).then((row) => {
      if (!row) return;
      if (!overlay?.displayName) setMemName(row.identity.displayName || row.identity.firstName || session.displayName);
      if (!overlay?.city) setMemCity(row.identity.city || '');
    });
    if (!code) return;
    void fetchAccountByCode(code)
      .then((row) => {
        setAccountLinked(row.linked);
        setAccountEmail(row.email);
        setDraftEmail(row.email || '');
        setNewEmail(row.email || '');
      })
      .catch(() => undefined);
    void loadOnboardingMemory(code, session.role === 'buyer' ? 'buyer' : 'contributor')
      .then((row) => {
        if (row) setUprm(row);
      })
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const href = (path: string) => withSession(path, session);
  const tabs: { id: Tab; label: string; to: string; Icon: typeof User }[] = [
    { id: 'profile', label: 'Profile', to: href('/dataset-store/account/profile'), Icon: User },
    { id: 'bank', label: 'Account / bank', to: href('/dataset-store/account/bank'), Icon: Landmark },
    { id: 'settings', label: 'System settings', to: href('/dataset-store/account/settings'), Icon: Settings },
  ];

  const name = overlay?.displayName || memName || 'Contributor';

  function flash(msg: string) {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 1800);
  }

  async function saveEmailLogin() {
    if (!code) return;
    setAuthBusy(true);
    try {
      const role = session.role === 'buyer' ? 'buyer' : 'contributor';
      const res = await registerAccountCredentials(code, role, draftEmail, emailPassword);
      if (!res.ok) {
        flash(res.error || 'Could not save email login.');
        return;
      }
      setAccountLinked(true);
      setAccountEmail(res.email || draftEmail);
      setEmailPassword('');
      flash('Email and password saved. You can sign in with email next time.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function saveEmailChange() {
    if (!code) return;
    if (!newEmail.trim()) {
      flash('Enter the new email.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await updateAccountEmail(code, currentPassword, newEmail);
      if (!res.ok) {
        flash(res.error || 'Could not update email.');
        return;
      }
      const em = res.email || newEmail;
      setAccountEmail(em);
      setDraftEmail(em);
      setCurrentPassword('');
      flash('Sign-in email updated.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function savePasswordChange() {
    if (!code) return;
    if (newPassword !== confirmPassword) {
      flash('New passwords do not match.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await changeAccountPassword(code, currentPassword, newPassword);
      if (!res.ok) {
        flash(res.error || 'Could not update password.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      flash('Password updated.');
    } finally {
      setAuthBusy(false);
    }
  }

  function saveProfile() {
    saveProfileOverlay({
      contributorCode: code,
      displayName: draftName.trim() || name,
      city: draftCity.trim(),
      language: draftLang.trim(),
      updatedAt: new Date().toISOString(),
    });
    setOverlay(loadProfileOverlay(code));
    const me = loadMe();
    if (me) {
      saveMe({
        ...me,
        identity: { ...me.identity, displayName: draftName.trim() || me.identity.displayName, city: draftCity.trim() || me.identity.city, language: draftLang.trim() || me.identity.language },
        updatedAt: new Date().toISOString(),
      });
    }
    flash('Profile saved on this device.');
  }

  function savePayout() {
    const row: BankDetails = {
      contributorCode: code,
      beneficiary: beneficiary.trim() || name,
      country: country.trim(),
      currency,
      method,
      bankName: bankName.trim(),
      last4: last4.replace(/\D/g, '').slice(-4),
      status: last4.replace(/\D/g, '').length >= 4 || method === 'MCLWallet' ? 'connected' : 'needs_info',
      updatedAt: new Date().toISOString(),
    };
    saveBank(row);
    setBank(row);
    flash('Account details saved. Last 4 only — never a bank password.');
  }

  function savePrefs() {
    saveSettings(settings);
    flash('System settings saved on this device.');
  }

  function logout() {
    clearSessionCookie();
    window.location.assign(onboardingPath(session.role === 'admin' ? 'contributor' : session.role));
  }

  if (loc.pathname === '/dataset-store/account' || loc.pathname === '/dataset-store/account/') {
    return <Navigate to={href('/dataset-store/account/profile')} replace />;
  }

  const methodLabel = method === 'StripeConnect' ? 'Stripe Connect pattern' : method === 'BankTransfer' ? 'Bank transfer (last 4 only)' : 'MCL Wallet · spend-only';

  return (
    <main className="mx-auto max-w-[1280px] px-4 pb-16 pt-6 sm:px-6">
      <p className="text-[11px] font-bold tracking-[0.18em] text-white/60">ACCOUNT LAYERS · {code || 'NO CODE'}</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-head text-[clamp(1.6rem,3.4vw,2.35rem)] font-bold leading-tight">
            {tab === 'profile' ? 'Profile' : tab === 'bank' ? 'Account / bank details' : 'System settings'}
          </h1>
          <p className="mt-1 max-w-xl text-sm text-[#B9B0D6]">
            {tab === 'profile'
              ? 'Your workforce identity on MyFace. Not a public profile. Codes and verification only.'
              : tab === 'bank'
                ? 'Payout method for eligible licensed hours. Never a bank password, PIN or login. Spend-only MFC — never owed.'
                : 'Language, notices and privacy for this device. Production chrome stays UPRM dark glass.'}
          </p>
        </div>
        <span className="rounded-full px-3 py-1.5 text-[11px] font-extrabold tracking-wider" style={{ background: 'rgba(143,255,74,.16)', color: '#8FFF4A' }}>
          {name} · {code}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Link
            key={t.id}
            to={t.to}
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[12px] font-extrabold ${
              tab === t.id ? 'border-transparent bg-[#8FFF4A] text-[#0b0b1e]' : 'border-white/12 bg-white/[0.04] text-white/70'
            }`}
          >
            <t.Icon size={14} />
            {t.label}
          </Link>
        ))}
      </div>

      {notice ? <div className="mt-4 rounded-2xl border border-[#8FFF4A]/30 bg-[#8FFF4A]/10 px-4 py-3 text-sm">{notice}</div> : null}

      {tab === 'profile' && (
        <section className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <article className="glass-strong p-5 sm:p-7">
            <div className="flex items-center gap-3">
              <div className="grid h-14 w-14 place-items-center rounded-full ring-2 ring-[#8FFF4A] bg-[#0B0B1E] font-head text-lg font-extrabold">
                {(name || 'OL').slice(0, 2).toUpperCase()}
              </div>
              <div>
                <p className="font-head text-xl font-bold">{name}</p>
                <p className="text-xs text-[#8E86AD]">{code} · not a public inbox</p>
              </div>
            </div>
            <div className="mt-6 grid gap-3">
              <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8E86AD]">
                Display name
                <input className="mt-1 w-full rounded-2xl border border-white/12 bg-black/30 px-3 py-2.5 text-sm text-white" value={draftName} onChange={(e) => setDraftName(e.target.value)} />
              </label>
              <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8E86AD]">
                City
                <input className="mt-1 w-full rounded-2xl border border-white/12 bg-black/30 px-3 py-2.5 text-sm text-white" value={draftCity} onChange={(e) => setDraftCity(e.target.value)} />
              </label>
              <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8E86AD]">
                Language
                <input className="mt-1 w-full rounded-2xl border border-white/12 bg-black/30 px-3 py-2.5 text-sm text-white" value={draftLang} onChange={(e) => setDraftLang(e.target.value)} />
              </label>
              <button type="button" onClick={saveProfile} className="mt-2 rounded-full bg-[#8FFF4A] px-5 py-2.5 text-sm font-extrabold text-[#0B0B1E]">
                Save profile
              </button>

              <ProfileDivider />

              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8E86AD]">Sign-in email &amp; password</p>
              <p className="text-xs text-[#B9B0D6]">
                Optional. Keep using your {code} code anytime. We never show your full inbox publicly.
              </p>

              {!accountLinked ? (
                <AuthFields>
                  <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8E86AD]">
                    Email
                    <input
                      type="email"
                      autoComplete="email"
                      className="mt-1 w-full rounded-2xl border border-white/12 bg-black/30 px-3 py-2.5 text-sm text-white"
                      value={draftEmail}
                      onChange={(e) => setDraftEmail(e.target.value)}
                      placeholder="you@example.com"
                    />
                  </label>
                  <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8E86AD]">
                    Password (8+ characters)
                    <input
                      type="password"
                      autoComplete="new-password"
                      className="mt-1 w-full rounded-2xl border border-white/12 bg-black/30 px-3 py-2.5 text-sm text-white"
                      value={emailPassword}
                      onChange={(e) => setEmailPassword(e.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void saveEmailLogin()}
                    className="rounded-full border border-[#8FFF4A]/50 bg-[#8FFF4A]/10 px-5 py-2.5 text-sm font-extrabold text-[#8FFF4A] disabled:opacity-50"
                  >
                    Add email login
                  </button>
                </AuthFields>
              ) : (
                <AuthFields>
                  <p className="text-sm text-[#B9B0D6]">
                    On file: <span className="font-bold text-white">{accountEmail}</span>
                  </p>
                  <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8E86AD]">
                    New email
                    <input
                      type="email"
                      autoComplete="email"
                      className="mt-1 w-full rounded-2xl border border-white/12 bg-black/30 px-3 py-2.5 text-sm text-white"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                    />
                  </label>
                  <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8E86AD]">
                    Current password
                    <input
                      type="password"
                      autoComplete="current-password"
                      className="mt-1 w-full rounded-2xl border border-white/12 bg-black/30 px-3 py-2.5 text-sm text-white"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void saveEmailChange()}
                    className="rounded-full border border-white/15 px-5 py-2.5 text-sm font-extrabold text-white disabled:opacity-50"
                  >
                    Update email
                  </button>
                  <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8E86AD]">
                    New password
                    <input
                      type="password"
                      autoComplete="new-password"
                      className="mt-1 w-full rounded-2xl border border-white/12 bg-black/30 px-3 py-2.5 text-sm text-white"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  </label>
                  <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8E86AD]">
                    Confirm new password
                    <input
                      type="password"
                      autoComplete="new-password"
                      className="mt-1 w-full rounded-2xl border border-white/12 bg-black/30 px-3 py-2.5 text-sm text-white"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void savePasswordChange()}
                    className="rounded-full bg-[#8FFF4A] px-5 py-2.5 text-sm font-extrabold text-[#0B0B1E] disabled:opacity-50"
                  >
                    Update password
                  </button>
                </AuthFields>
              )}
            </div>
          </article>
          <div className="grid gap-4">
            <article className="glass p-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8E86AD]">Verification</p>
              <ul className="mt-3 space-y-2 text-sm">
                <li className="flex justify-between gap-2"><span className="text-[#8E86AD]">PDID</span><b>{uprm?.pdidStatus || 'Not Created'}</b></li>
                <li className="flex justify-between gap-2"><span className="text-[#8E86AD]">MICA</span><b>{uprm?.micaConsent || 'Not Signed'}</b></li>
                <li className="flex justify-between gap-2"><span className="text-[#8E86AD]">Location</span><b>{overlay?.city || memCity || '—'}</b></li>
                <li className="flex justify-between gap-2"><span className="text-[#8E86AD]">Language</span><b>{overlay?.language || memLang || '—'}</b></li>
                <li className="flex justify-between gap-2"><span className="text-[#8E86AD]">Email login</span><b>{accountLinked && accountEmail ? accountEmail : 'Not set'}</b></li>
              </ul>
            </article>
            <Link
              to={href(session.role === 'buyer' ? '/dataset-store/buyers/passport' : '/dataset-store/contributors/passport')}
              className="glass flex items-center justify-between p-5 text-sm font-extrabold"
            >
              Digital passport <BadgeCheck size={16} className="text-[#8FFF4A]" />
            </Link>
          </div>
        </section>
      )}

      {tab === 'bank' && (
        <section className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <article className="glass-strong p-5 sm:p-7">
            <p className="flex items-center gap-2 text-[11px] font-extrabold tracking-wider text-[#8FFF4A]">
              <ShieldCheck size={14} /> STRIPE CONNECT PATTERN · LAST 4 ONLY
            </p>
            <p className="mt-2 text-sm text-[#B9B0D6]">We never ask for a bank password, card PIN or login. Eligible licensed hours only — spend-only, never guaranteed, no cash-out.</p>
            <div className="mt-5 grid gap-3">
              <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8E86AD]">
                Beneficiary
                <input className="mt-1 w-full rounded-2xl border border-white/12 bg-black/30 px-3 py-2.5 text-sm text-white" value={beneficiary} onChange={(e) => setBeneficiary(e.target.value)} />
              </label>
              <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8E86AD]">
                Country
                <input className="mt-1 w-full rounded-2xl border border-white/12 bg-black/30 px-3 py-2.5 text-sm text-white" value={country} onChange={(e) => setCountry(e.target.value)} />
              </label>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8E86AD]">Method</p>
              <div className="flex flex-wrap gap-2">
                {(['MCLWallet', 'StripeConnect', 'BankTransfer'] as BankMethod[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMethod(m)}
                    className={`rounded-full px-3 py-1.5 text-[12px] font-extrabold ${method === m ? 'bg-[#8FFF4A] text-[#0b0b1e]' : 'border border-white/12 text-white/70'}`}
                  >
                    {m === 'MCLWallet' ? 'MCL Wallet' : m === 'StripeConnect' ? 'Stripe Connect' : 'Bank transfer'}
                  </button>
                ))}
              </div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8E86AD]">Ledger</p>
              <div className="flex flex-wrap gap-2">
                {(['MFC', 'GBP', 'NGN'] as BankDetails['currency'][]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCurrency(c)}
                    className={`rounded-full px-3 py-1.5 text-[12px] font-extrabold ${currency === c ? 'bg-white text-black' : 'border border-white/12 text-white/70'}`}
                  >
                    {c === 'MFC' ? 'MFC spend-only' : c}
                  </button>
                ))}
              </div>
              {method !== 'MCLWallet' && (
                <>
                  <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8E86AD]">
                    Bank name
                    <input className="mt-1 w-full rounded-2xl border border-white/12 bg-black/30 px-3 py-2.5 text-sm text-white" value={bankName} onChange={(e) => setBankName(e.target.value)} />
                  </label>
                  <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8E86AD]">
                    Account last 4
                    <input inputMode="numeric" maxLength={4} className="mt-1 w-full rounded-2xl border border-white/12 bg-black/30 px-3 py-2.5 text-sm text-white" value={last4} onChange={(e) => setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))} />
                  </label>
                </>
              )}
              <button type="button" onClick={savePayout} className="mt-2 rounded-full bg-[#8FFF4A] px-5 py-2.5 text-sm font-extrabold text-[#0B0B1E]">
                Save account details
              </button>
            </div>
          </article>
          <article className="glass p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8E86AD]">On file</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li className="flex justify-between gap-2"><span className="text-[#8E86AD]">Status</span><b>{bank?.status || 'not_started'}</b></li>
              <li className="flex justify-between gap-2"><span className="text-[#8E86AD]">Method</span><b>{methodLabel}</b></li>
              <li className="flex justify-between gap-2"><span className="text-[#8E86AD]">Last 4</span><b>{bank?.last4 ? `•••• ${bank.last4}` : '—'}</b></li>
              <li className="flex justify-between gap-2"><span className="text-[#8E86AD]">Pay rule</span><b>Eligible hours only</b></li>
            </ul>
            <p className="mt-4 flex items-start gap-2 text-xs text-[#8E86AD]">
              <Building2 size={14} className="mt-0.5 shrink-0" /> Buyer company stays hidden. No shop prices. No cash-out.
            </p>
            <Link to={href('/dataset-store/os09')} className="mt-4 inline-flex rounded-full border border-white/15 px-4 py-2 text-xs font-extrabold">
              Open Wallet
            </Link>
          </article>
        </section>
      )}

      {tab === 'settings' && (
        <section className="mt-6 grid gap-4 lg:grid-cols-2">
          <article className="glass-strong p-5 sm:p-7">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8E86AD]">Language</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {([
                ['en', 'EN'],
                ['yo', 'Yorùbá'],
                ['sw', 'Kiswahili'],
                ['pcm', 'Pidgin'],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSettings((s) => ({ ...s, language: id }))}
                  className={`rounded-full px-3 py-1.5 text-[12px] font-extrabold ${settings.language === id ? 'bg-[#8FFF4A] text-[#0b0b1e]' : 'border border-white/12 text-white/70'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="mt-6 text-[10px] font-bold uppercase tracking-[0.16em] text-[#8E86AD]">Notices</p>
            <div className="mt-3 space-y-2">
              <button type="button" onClick={() => setSettings((s) => ({ ...s, notifyEmail: !s.notifyEmail }))} className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-sm font-bold ${settings.notifyEmail ? 'border-[#8FFF4A] bg-[#8FFF4A]/10' : 'border-white/12'}`}>
                Email notices <span>{settings.notifyEmail ? 'On' : 'Off'}</span>
              </button>
              <button type="button" onClick={() => setSettings((s) => ({ ...s, notifySms: !s.notifySms }))} className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-sm font-bold ${settings.notifySms ? 'border-[#8FFF4A] bg-[#8FFF4A]/10' : 'border-white/12'}`}>
                SMS notices <span>{settings.notifySms ? 'On' : 'Off'}</span>
              </button>
            </div>
            <button type="button" onClick={savePrefs} className="mt-5 rounded-full bg-[#8FFF4A] px-5 py-2.5 text-sm font-extrabold text-[#0B0B1E]">
              Save settings
            </button>
          </article>
          <article className="glass p-5 sm:p-7">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8E86AD]">Privacy + session</p>
            <div className="mt-3 space-y-2">
              <button type="button" onClick={() => setSettings((s) => ({ ...s, hideBuyer: true }))} className="flex w-full items-center justify-between rounded-2xl border border-[#8FFF4A] bg-[#8FFF4A]/10 px-4 py-3 text-sm font-bold">
                Hide buyer company <span>Locked on</span>
              </button>
              <button type="button" onClick={() => setSettings((s) => ({ ...s, compactNav: !s.compactNav }))} className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-sm font-bold ${settings.compactNav ? 'border-[#8FFF4A] bg-[#8FFF4A]/10' : 'border-white/12'}`}>
                Compact nav <span>{settings.compactNav ? 'On' : 'Off'}</span>
              </button>
            </div>
            <p className="mt-4 text-xs text-[#8E86AD]">Session {code} · {session.role}. Hashes and codes only in proof. Eligible hours never owed.</p>
            <button type="button" onClick={logout} className="mt-5 inline-flex items-center gap-2 rounded-full border border-red-400/30 px-5 py-2.5 text-sm font-extrabold text-red-300">
              <LogOut size={14} /> Sign out
            </button>
          </article>
        </section>
      )}
    </main>
  );
}

function ProfileDivider() {
  return <hr className="my-5 border-white/10" />;
}

function AuthFields({ children }: { children: ReactNode }) {
  return <div className="mt-3 grid gap-3 rounded-2xl border border-white/10 bg-black/20 p-4">{children}</div>;
}
