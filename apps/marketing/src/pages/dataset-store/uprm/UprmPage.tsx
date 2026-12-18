import { useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, ChevronRight, RefreshCw, Wallet } from 'lucide-react';
import { emptyUprmDashboard, loadUprmDashboard, type UprmDashboard } from '../../../lib/uprm/db';
import { acceptPipelineForTask } from '../../../lib/pipeline/api';
import { bannerPath, type UprmRole } from '../../../lib/uprm/schema';
import { resolveSession, writeSessionCookie } from '../../../lib/production/session';
import ContributorDesk from './ContributorDesk';
import './uprm.css';

function withTimeout<T>(p: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(message)), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

function Pill({ children, bg, fg }: { children: React.ReactNode; bg: string; fg: string }) {
  return (
    <span className="pill" style={{ background: bg, color: fg }}>
      <span className="dot" />
      {children}
    </span>
  );
}
function StatusPill({ s }: { s: string }) {
  if (s.includes('QA')) return <Pill bg="rgba(0,229,192,.18)" fg="#00E5C0">{s}</Pill>;
  if (s.includes('Packaged') || s.includes('PaidHeld') || s.includes('Escrow')) return <Pill bg="rgba(255,230,0,.16)" fg="#FFE600">{s}</Pill>;
  return <Pill bg="rgba(143,255,74,.16)" fg="#8FFF4A">{s}</Pill>;
}

export default function UprmPage() {
  const [sp] = useSearchParams();
  const session = resolveSession(sp);
  const requested: UprmRole = session.role === 'buyer' ? 'buyer' : 'contributor';
  const user = session.code;
  const [dash, setDash] = useState<UprmDashboard>(() => emptyUprmDashboard(requested));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(true);
  const [notice, setNotice] = useState('');
  const [refreshed, setRefreshed] = useState('Just now');
  const [walletOpen, setWalletOpen] = useState(false);

  async function load() {
    setBusy(true);
    setErr('');
    try {
      const next = await withTimeout(
        loadUprmDashboard(user, requested),
        10000,
        'Postgres REST timed out — the VPS is not responding. No mock data is shown.',
      );
      setDash(next);
      if (next.memory?.mfCode) {
        writeSessionCookie({
          role: next.role,
          code: next.memory.mfCode,
          displayName: next.memory.displayName || '',
        });
      }
      setRefreshed(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    } catch (e) {
      setDash(emptyUprmDashboard(requested));
      if (user) {
        writeSessionCookie({ role: requested, code: user, displayName: '' });
      }
      const msg = e instanceof Error ? e.message : 'Could not load UPRM from Postgres';
      const timedOut = /abort|timed out|timeout|failed to fetch/i.test(msg);
      setErr(
        timedOut
          ? 'Postgres REST timed out — the VPS is not responding. Layout is open for polish. No mock data is shown.'
          : msg,
      );
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, requested]);

  if (dash?.mismatchPath) return <Navigate to={dash.mismatchPath} replace />;
  if (dash?.showBanner && dash.memory?.mfCode) {
    return <Navigate to={bannerPath(dash.role, dash.memory.mfCode)} replace />;
  }

  const isBuyer = (dash?.role || requested) === 'buyer';
  const mem = dash?.memory;
  const resumeHref = isBuyer ? '/dataset-store/buyers/onboarding' : '/dataset-store/contributors/onboarding';
  const restDown = Boolean(err);
  const locked = !restDown && Boolean(user) && (!mem || !mem.complete);
  const missingUser = !restDown && !user;
  const wallet = dash?.wallet;
  const showContributorDesk = Boolean(dash) && !locked && !missingUser && !isBuyer;

  async function accept(taskId: string) {
    if (!user) return;
    setBusy(true);
    try {
      const row = await acceptPipelineForTask(taskId);
      if (!row) throw new Error('No pipeline row for this task. Main-system admin must post and match your profile first.');
      setNotice(`Task ${row.task_id} accepted — capture unlocked through the pipeline.`);
      window.location.assign(
        `/dataset-store/os05?task=${encodeURIComponent(row.task_id)}&pipeline=${row.id}&user=${encodeURIComponent(user)}`,
      );
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Could not record acceptance');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="mx-auto max-w-[1280px] px-4 pt-4 sm:px-6">
        <div className="mb-3 flex items-center justify-end gap-3">
          <span className="hidden text-xs text-[#8E86AD] md:block">Updated {refreshed}</span>
          <button type="button" onClick={() => void load()} disabled={busy} className="flex items-center gap-2 rounded-full border border-white/15 px-3 py-2 text-sm font-semibold hover:bg-white/10 disabled:opacity-50">
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
        {notice ? (
          <div className="mb-4 rounded-2xl border border-[#8FFF4A]/30 bg-[#8FFF4A]/10 px-4 py-3 text-sm font-medium">{notice}</div>
        ) : null}
        {err ? (
          <div className="block-3d mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FFE600]/30 bg-[#FFE600]/10 px-4 py-3 text-sm">
            <span>{err}</span>
            <button type="button" onClick={() => void load()} className="rounded-full bg-white px-4 py-2 text-xs font-bold text-[#0B0B1E]">
              Retry
            </button>
          </div>
        ) : null}
        {busy && !err ? <p className="mb-4 text-sm text-[#B9B0D6]">Loading UPRM from Postgres…</p> : null}
      </div>

      {showContributorDesk ? (
        <ContributorDesk
          dash={dash}
          contributorCode={user || mem?.mfCode || ''}
          onAccept={(id) => void accept(id)}
          busy={busy}
          walletOpen={walletOpen}
          onWalletOpen={setWalletOpen}
        />
      ) : null}

      {isBuyer || missingUser || locked ? (
      <main className="mx-auto max-w-[1280px] px-4 pb-16 pt-5 sm:px-6">
        {!restDown && !busy && (missingUser || locked) ? (
          <section className="glass-strong mx-auto max-w-[640px] p-8 text-center">
            <p className="font-head text-2xl font-bold">Complete onboarding to unlock</p>
            <p className="mt-2 text-sm text-[#B9B0D6]">
              Memory feeds UPRM. Resume the one-question-at-a-time companion from the step you left.
            </p>
            <Link to={resumeHref} className="mt-6 inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-bold text-[#0B0B1E]" style={{ background: '#8FFF4A' }}>
              Resume Onboarding <ArrowRight size={16} />
            </Link>
          </section>
        ) : null}

        {dash && !locked && !missingUser && isBuyer ? (
          <>
            <section className="grid gap-4 lg:grid-cols-3">
              <article className="glass p-5 sm:p-6">
                <div className="flex justify-between">
                  <div>
                    <p className="text-sm text-[#B9B0D6]">Buyer Wallet</p>
                    <p className="font-head mt-2 text-4xl font-extrabold">
                      {(wallet?.balance ?? 0).toLocaleString()} <span className="text-base">Credits</span>
                    </p>
                  </div>
                  <Wallet className="text-[#00E5C0]" />
                </div>
                <div className="mt-5 grid grid-cols-2 gap-2 text-center">
                  <div className="rounded-2xl bg-white/5 p-3">
                    <p className="text-[11px] text-[#B9B0D6]">Spendable</p>
                    <b>{(wallet?.readyToSpend ?? 0).toLocaleString()}</b>
                  </div>
                  <div className="rounded-2xl bg-white/5 p-3">
                    <p className="text-[11px] text-[#B9B0D6]">In Escrow</p>
                    <b>{(wallet?.escrow ?? 0).toLocaleString()}</b>
                  </div>
                </div>
                <p className="mt-3 text-xs text-[#B9B0D6]">Eligible licensed hours only. Never guaranteed volume. Codes and hashes only.</p>
                <Link to="/dataset-store/os09" className="mt-4 inline-block rounded-full bg-white px-4 py-2.5 text-sm font-bold text-[#0B0B1E]">
                  View Buyer Wallet
                </Link>
              </article>
              <article className="glass p-5 sm:p-6">
                <p className="text-sm text-[#B9B0D6]">My Briefs</p>
                <p className="font-head mt-2 text-4xl font-extrabold">
                  {dash.briefs.length} <span className="text-base font-semibold text-[#B9B0D6]">Briefs</span>
                </p>
                <Link to="/dataset-store/os04" className="mt-4 inline-flex items-center gap-1 rounded-full px-4 py-2.5 text-sm font-bold text-[#0B0B1E]" style={{ background: '#00E5C0' }}>
                  Create Brief
                </Link>
              </article>
              <article className="glass p-5 sm:p-6">
                <p className="text-sm text-[#B9B0D6]">My Deliveries</p>
                <p className="font-head mt-2 text-4xl font-extrabold">
                  {dash.deliveries.length} <span className="text-base font-semibold text-[#B9B0D6]">Received</span>
                </p>
                <Link to="/dataset-store/os08" className="mt-4 inline-block rounded-full border border-white/20 px-4 py-2.5 text-sm font-semibold">
                  Review Deliveries
                </Link>
              </article>
            </section>

            <section className="mt-8">
              <h2 className="font-head text-xl font-bold sm:text-2xl">Buyer Brief Cards</h2>
              <p className="text-sm text-[#B9B0D6]">Codes + hashes only. Buyer view shows no contributor personal data.</p>
              {dash.briefs.length === 0 ? (
                <div className="glass mt-4 p-6 text-sm text-[#B9B0D6]">
                  No briefs —{' '}
                  <Link to="/dataset-store/os04" className="font-bold text-[#00E5C0]">
                    Create Brief
                  </Link>
                </div>
              ) : (
                <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {dash.briefs.map((b) => (
                    <article key={b.id} className="glass p-5">
                      <div className="flex justify-between">
                        <span className="font-head text-sm font-bold text-[#00E5C0]">{b.displayId}</span>
                        <StatusPill s={b.status} />
                      </div>
                      <h3 className="font-head mt-3 font-bold [overflow-wrap:anywhere]">{b.title}</h3>
                      <div className="mt-3 space-y-1.5 text-sm">
                        <p className="flex justify-between">
                          <span className="text-[#8E86AD]">Licence</span>
                          <b>{b.licence}</b>
                        </p>
                        <p className="flex justify-between">
                          <span className="text-[#8E86AD]">Package</span>
                          <b>{b.pkg}</b>
                        </p>
                      </div>
                      <Link to="/dataset-store/os04" className="mt-4 inline-block rounded-full bg-white px-4 py-2 text-sm font-bold text-[#0B0B1E]">
                        View Brief
                      </Link>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <OsGrid cards={dash.osGrid} />
            <Timeline title={dash.timelineTitle} steps={dash.timeline} accent="#00E5C0" />

            <section id="buyer-tables" className="mt-10 grid gap-4 lg:grid-cols-2">
              <div className="glass p-5">
                <h3 className="font-head font-bold">Packages</h3>
                {dash.packages.length === 0 ? (
                  <p className="mt-3 text-sm text-[#B9B0D6]">No packages yet.</p>
                ) : (
                  <div className="mt-3 space-y-2 text-sm">
                    {dash.packages.slice(0, 6).map((p) => (
                      <p key={p.id} className="flex justify-between border-b border-white/8 pb-2">
                        <span>{p.id}</span>
                        <StatusPill s={p.status} />
                      </p>
                    ))}
                  </div>
                )}
                <h3 className="font-head mt-6 font-bold">Deliveries</h3>
                {dash.deliveries.length === 0 ? (
                  <p className="mt-3 text-sm text-[#B9B0D6]">No deliveries yet.</p>
                ) : (
                  <div className="mt-3 space-y-2 text-sm">
                    {dash.deliveries.slice(0, 6).map((d) => (
                      <p key={d.id} className="flex justify-between">
                        <span>{d.id}</span>
                        <span className="font-bold text-[#00E5C0]">{d.status}</span>
                      </p>
                    ))}
                  </div>
                )}
              </div>
              <div className="glass p-5">
                <h3 className="font-head font-bold">Payments</h3>
                {dash.payments.length === 0 ? (
                  <p className="mt-3 text-sm text-[#B9B0D6]">No payments yet.</p>
                ) : (
                  <div className="mt-3 space-y-2 text-sm">
                    {dash.payments.slice(0, 6).map((p) => (
                      <p key={p.id} className="flex justify-between border-b border-white/8 pb-2">
                        <span>{p.id}</span>
                        <StatusPill s={p.status} />
                      </p>
                    ))}
                  </div>
                )}
                <h3 className="font-head mt-6 font-bold">Certificates</h3>
                {dash.certificates.length === 0 ? (
                  <p className="mt-3 text-sm text-[#B9B0D6]">No certificates yet.</p>
                ) : (
                  <div className="mt-3 space-y-2 text-sm">
                    {dash.certificates.slice(0, 6).map((c) => (
                      <p key={c.id} className="flex justify-between">
                        <span>{c.id}</span>
                        <span className="font-bold text-[#8FFF4A]">{c.status}</span>
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </section>
            <p className="mt-4 text-xs text-[#8E86AD]">Buyer view: buyerCompany = [Buyer]. Codes and hashes only — no contributor personal data is shown here.</p>
          </>
        ) : null}
      </main>
      ) : null}
    </div>
  );
}

function OsGrid({ cards }: { cards: UprmDashboard['osGrid'] }) {
  return (
    <section id="os-grid" className="mt-10">
      <h2 className="font-head text-xl font-bold sm:text-2xl">All 10 OS</h2>
      <p className="mt-1 text-sm text-[#B9B0D6]">One production system, end to end. No shop prices.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {cards.map((o) => (
          <article key={o.n} className="glass p-4">
            <div className="flex justify-between">
              <span className="font-head text-2xl font-extrabold text-white/25">OS {o.n}</span>
              <Pill bg="rgba(143,255,74,.14)" fg="#8FFF4A">
                {o.status}
              </Pill>
            </div>
            <h3 className="font-head mt-3 font-bold leading-tight [overflow-wrap:anywhere]">{o.name}</h3>
            <p className="mt-1 min-h-[38px] text-[13px] leading-snug text-[#B9B0D6]">{o.desc}</p>
            <p className="mt-2 text-xs font-bold text-[#00E5C0]">{o.count}</p>
            <Link to={o.href} className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-white hover:text-[#8FFF4A]">
              {o.cta} <ChevronRight size={15} />
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}

function Timeline({ title, steps, accent }: { title: string; steps: UprmDashboard['timeline']; accent: string }) {
  if (!title || !steps.some((s) => s.id)) {
    return (
      <section className="mt-10">
        <h2 className="font-head text-xl font-bold sm:text-2xl">Production Timeline</h2>
        <div className="glass mt-4 p-5 text-sm text-[#B9B0D6]">No production chain in the database yet.</div>
      </section>
    );
  }
  return (
    <section className="mt-10">
      <h2 className="font-head text-xl font-bold sm:text-2xl">Production Timeline — {title}</h2>
      <div className="glass mt-4 overflow-x-auto p-5">
        <div className="flex min-w-[720px] items-start gap-0">
          {steps.map((s, i) => (
            <div key={s.label} className="flex-1">
              <div className="flex items-center">
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold ${s.done || s.current ? 'text-[#0B0B1E]' : 'bg-white/10 text-white'}`}
                  style={s.done || s.current ? { background: accent } : undefined}
                >
                  {i + 1}
                </span>
                {i < steps.length - 1 && <span className="h-[2px] flex-1" style={{ background: s.done ? accent : 'rgba(255,255,255,.15)' }} />}
              </div>
              <p className="mt-2 text-xs font-bold [overflow-wrap:anywhere]">{s.label}</p>
              <p className="text-[11px] text-[#8E86AD]">{s.id || (s.done ? 'Complete' : '—')}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
