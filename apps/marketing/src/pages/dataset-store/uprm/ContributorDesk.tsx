import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Package,
  Play,
  Search,
  ShieldCheck,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import type { UprmDashboard } from '../../../lib/uprm/db';
import { productionProgress } from '../../../lib/uprm/schema';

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
  if (s.includes('Packaged') || s.includes('PaidHeld')) return <Pill bg="rgba(255,230,0,.16)" fg="#FFE600">{s}</Pill>;
  return <Pill bg="rgba(143,255,74,.16)" fg="#8FFF4A">{s}</Pill>;
}

function osOfActivity(label: string): string {
  const l = label.toLowerCase();
  if (l.includes('cert')) return 'OS 10';
  if (l.includes('pay')) return 'OS 09';
  if (l.includes('deliver')) return 'OS 08';
  if (l.includes('packag') || l.includes('seal')) return 'OS 07';
  if (l.includes('qa')) return 'OS 06';
  if (l.includes('upload') || l.includes('capture')) return 'OS 05';
  if (l.includes('task') || l.includes('accept') || l.includes('brief')) return 'OS 04';
  return 'OS 03';
}

function RollingChart({ completed, inQa }: { completed: number; inQa: number }) {
  const months = ['Aug', 'Sep', 'Oct', 'Nov'];
  const c = [0, 0, 0, completed];
  const q = [0, 0, 0, inQa];
  const max = Math.max(1, ...c, ...q);
  const w = 640;
  const h = 220;
  const pad = 28;
  const xs = months.map((_, i) => pad + (i * (w - pad * 2)) / 3);
  const yOf = (v: number) => h - pad - (v / max) * (h - pad * 2);
  const line = (vals: number[]) => vals.map((v, i) => `${i === 0 ? 'M' : 'L'}${xs[i]},${yOf(v)}`).join(' ');
  const area = (vals: number[]) => `${line(vals)} L${xs[3]},${h - pad} L${xs[0]},${h - pad} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-[260px] w-full" role="img" aria-label="Tasks completed versus in QA">
      {[0, 0.5, 1].map((t) => (
        <line key={t} x1={pad} x2={w - pad} y1={yOf(max * t)} y2={yOf(max * t)} stroke="rgba(255,255,255,.08)" />
      ))}
      <path d={area(c)} fill="rgba(59,130,246,.28)" />
      <path d={area(q)} fill="rgba(143,255,74,.28)" />
      <path d={line(c)} fill="none" stroke="#3B82F6" strokeWidth="2.5" />
      <path d={line(q)} fill="none" stroke="#8FFF4A" strokeWidth="2.5" />
      {months.map((m, i) => (
        <text key={m} x={xs[i]} y={h - 8} fill="#B9B0D6" fontSize="12" textAnchor="middle">
          {m}
        </text>
      ))}
    </svg>
  );
}

export const CONTRIBUTOR_NAV: { id: string; to?: string; hash?: string }[] = [
  { id: 'Dashboard', hash: '#uprm-top' },
  { id: 'Account', to: '/dataset-store/os01?role=contributor' },
  { id: 'Tasks', hash: '#tasks' },
  { id: 'Capture Studio', to: '/dataset-store/os05' },
  { id: 'QA', to: '/dataset-store/os06' },
  { id: 'Packaging', to: '/dataset-store/os07' },
  { id: 'Delivery', to: '/dataset-store/os08' },
  { id: 'Wallet', hash: '#uprm-wallet' },
  { id: 'Legal Proof', to: '/dataset-store/os10' },
  { id: 'Memory', to: '/dataset-store/os03?role=contributor' },
];

export default function ContributorDesk({
  dash,
  onAccept,
  busy,
  walletOpen,
  onWalletOpen,
}: {
  dash: UprmDashboard;
  onAccept: (taskId: string) => void;
  busy: boolean;
  walletOpen: boolean;
  onWalletOpen: (open: boolean) => void;
}) {
  const [walletTab, setWalletTab] = useState<'overview' | 'topup' | 'history'>('overview');
  const [selectedOS, setSelectedOS] = useState<string | null>(null);
  const [feedFilter, setFeedFilter] = useState('All');
  const [search, setSearch] = useState('');

  const mem = dash.memory;
  const wallet = dash.wallet;
  const prod = dash.production;
  const tasks = dash.tasks;
  const progress = productionProgress(prod);
  const funnelMax = Math.max(1, tasks.length, prod.uploaded, prod.inQa, prod.delivered);
  const funnel = [
    { label: 'Task', value: tasks.length, color: '#8B5CF6' },
    { label: 'Accepted', value: tasks.filter((t) => !['Requested', 'Briefed', 'Matched'].includes(t.status)).length, color: '#3B82F6' },
    { label: 'Captured', value: prod.uploaded, color: '#00E5C0' },
    { label: 'QA Passed', value: Math.max(0, prod.packaged + prod.delivered + prod.certified), color: '#8FFF4A' },
    { label: 'Delivered', value: prod.delivered, color: '#FFE600' },
  ];
  const mix = [
    { name: 'Capture', value: prod.uploaded, color: '#8FFF4A' },
    { name: 'QA', value: prod.inQa, color: '#00E5C0' },
    { name: 'Packaged', value: prod.packaged, color: '#FFE600' },
    { name: 'Delivered', value: prod.delivered, color: '#8B5CF6' },
  ];
  const mixMax = Math.max(1, ...mix.map((m) => m.value));
  const conversion = tasks.length ? Math.round((prod.delivered / Math.max(tasks.length, 1)) * 100) : 0;
  const compliance = mem?.pdidStatus === 'Verified' && mem?.micaConsent === 'Signed' ? '100%' : mem?.complete ? 'Partial' : '—';

  const stats = [
    { label: 'Total Tasks', value: String(tasks.length), sub: tasks.length ? `${tasks.length} active` : 'No active tasks', os: 'OS 04', icon: ClipboardList, color: '#8FFF4A' },
    { label: 'Videos Uploaded', value: String(prod.uploaded), sub: 'OS 05 capture', os: 'OS 05', icon: Play, color: '#00E5C0' },
    { label: 'In QA', value: String(prod.inQa), sub: 'AutoQA + HumanQA', os: 'OS 06', icon: ShieldCheck, color: '#FFE600' },
    { label: 'Packaged', value: String(prod.packaged), sub: dash.packages[0]?.id || 'No package yet', os: 'OS 07', icon: Package, color: '#8B5CF6' },
    { label: 'Delivered', value: String(prod.delivered), sub: dash.deliveries[0]?.id || 'No delivery yet', os: 'OS 08', icon: Truck, color: '#FF8A00' },
    { label: 'Certified', value: String(prod.certified), sub: dash.certificates[0]?.id || 'No certificate yet', os: 'OS 10', icon: BadgeCheck, color: '#8FFF4A' },
  ];

  const feed = useMemo(() => {
    return dash.activity.map((a) => ({
      os: osOfActivity(a.label),
      title: a.linkedId ? `${a.linkedId} • ${a.label}` : a.label,
      desc: a.meta,
      color: '#8FFF4A',
    }));
  }, [dash.activity]);

  const filteredFeed = feedFilter === 'All' ? feed : feed.filter((f) => f.os === feedFilter);
  const filteredOS = dash.osGrid.filter(
    (o) => !search || `${o.name} ${o.desc} ${o.count}`.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <>
      <div id="uprm-top" className="mx-auto max-w-[1280px] px-4 pb-16 pt-5 sm:px-6">
        <section id="uprm-wallet" className="glass p-5 sm:p-6" style={{ borderColor: 'rgba(143,255,74,.35)' }}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-[#8FFF4A]">MyFace Coin Wallet — UPRM • live balance • spend across OS</p>
              <p className="font-head mt-2 text-[clamp(2.2rem,5vw,3.2rem)] font-extrabold leading-none">{wallet.balance.toLocaleString()} MFC</p>
              <p className="mt-1 text-sm text-[#B9B0D6]">{wallet.readyToSpend.toLocaleString()} ready to spend</p>
            </div>
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#8FFF4A]/15 text-[#8FFF4A]">
              <Wallet size={24} />
            </span>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ['Total Earned', `${wallet.totalEarned.toLocaleString()} MFC`],
              ['Spent', `${wallet.totalSpent.toLocaleString()} MFC`],
              ['In Escrow', `${wallet.escrow.toLocaleString()} MFC`],
              ['Ready to Spend', `${wallet.readyToSpend.toLocaleString()} MFC`],
            ].map(([k, v]) => (
              <div key={k} className="rounded-2xl bg-white/5 p-3 text-center">
                <p className="text-[11px] text-[#B9B0D6]">{k}</p>
                <p className="font-head mt-1 font-bold">{v}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-[#B9B0D6]">Earn is spend-only, no cash-out. Coins are eligible spend credits only, never guaranteed pay.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => { setWalletTab('overview'); onWalletOpen(true); }} className="rounded-full bg-white px-4 py-2.5 text-sm font-bold text-[#0B0B1E]">
              View Wallet
            </button>
            <Link to="/dataset-store/os09" className="rounded-full px-4 py-2.5 text-sm font-bold text-[#0B0B1E]" style={{ background: '#8FFF4A' }}>
              Top Up
            </Link>
            <button type="button" onClick={() => { setWalletTab('history'); onWalletOpen(true); }} className="rounded-full border border-white/20 px-4 py-2.5 text-sm font-semibold">
              Transaction History
            </button>
          </div>
        </section>

        <section className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-6">
          {stats.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => {
                setFeedFilter(s.os);
                setSelectedOS(s.os);
                document.getElementById('feed')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="glass p-4 text-left hover:border-white/30"
            >
              <div className="flex justify-between">
                <span className="text-[11px] font-bold tracking-wider text-white/50">{s.os}</span>
                <s.icon size={16} style={{ color: s.color }} />
              </div>
              <p className="mt-2 text-xs text-[#B9B0D6]">{s.label}</p>
              <p className="font-head text-3xl font-extrabold">{s.value}</p>
              <p className="mt-1 text-[11px] leading-snug text-[#8E86AD]">{s.sub}</p>
            </button>
          ))}
        </section>

        <section className="mt-6 grid gap-4 lg:grid-cols-3">
          <div className="glass p-5 lg:col-span-2">
            <div className="flex flex-wrap justify-between gap-2">
              <div>
                <h2 className="font-head text-lg font-bold">Tasks Completed / In QA • 12-month rolling</h2>
                <p className="text-xs text-[#8E86AD]">Completed (blue) • In QA (green) — current month from Postgres</p>
              </div>
              <Pill bg="rgba(59,130,246,.2)" fg="#60A5FA">Live</Pill>
            </div>
            <div className="mt-4">
              <RollingChart completed={prod.delivered + prod.certified} inQa={prod.inQa} />
            </div>
          </div>
          <div className="glass p-5">
            <h2 className="font-head text-lg font-bold">Production Mix</h2>
            <div className="mt-5 space-y-4">
              {mix.map((m) => (
                <div key={m.name}>
                  <div className="flex justify-between text-sm">
                    <span>{m.name}</span>
                    <b>{m.value}</b>
                  </div>
                  <div className="mt-1 h-3 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full" style={{ width: `${(m.value / mixMax) * 100}%`, background: m.color }} />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-6 rounded-2xl bg-white/5 p-3 text-xs text-[#B9B0D6]">Capture leads the pipeline — QA is the next gate before packaging.</div>
          </div>
        </section>

        <section className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { t: 'Industrial Task List', v: String(tasks.length), s: mem?.location || 'Location from onboarding memory' },
            { t: 'Engagement Score', v: `${(progress / 10).toFixed(1)}/10`, s: 'From production progress' },
            { t: 'Compliance Vault', v: compliance, s: 'MICA + PDID from memory' },
            { t: 'Task Conversion', v: `${conversion}%`, s: 'Task → Delivered' },
          ].map((c) => (
            <div key={c.t} className="glass p-4">
              <p className="text-xs text-[#B9B0D6]">{c.t}</p>
              <p className="font-head mt-1 text-2xl font-extrabold">{c.v}</p>
              <p className="mt-1 text-[11px] text-[#8E86AD]">{c.s}</p>
            </div>
          ))}
        </section>

        <section className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="glass p-5">
            <h2 className="font-head text-lg font-bold">Conversion Funnel</h2>
            <p className="text-xs text-[#8E86AD]">{funnel[0].value} tasks in funnel</p>
            <div className="mt-5 space-y-3">
              {funnel.map((f) => (
                <div key={f.label} className="flex items-center gap-3">
                  <span className="w-24 flex-none text-xs font-semibold">{f.label}</span>
                  <div className="h-6 flex-1 overflow-hidden rounded-full bg-white/8">
                    <div className="flex h-full items-center rounded-full px-2 text-[11px] font-bold text-black" style={{ width: `${Math.max(8, (f.value / funnelMax) * 100)}%`, background: f.color }}>
                      {f.value}
                    </div>
                  </div>
                  <b className="w-6 text-right text-sm">{f.value}</b>
                </div>
              ))}
            </div>
          </div>
          <div id="feed" className="glass p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-head text-lg font-bold">Live Production Feed • MyFace Service Standard</h2>
              <Pill bg="rgba(143,255,74,.15)" fg="#8FFF4A">Live</Pill>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {['All', 'OS 04', 'OS 05', 'OS 06', 'OS 07', 'OS 09'].map((f) => (
                <button key={f} type="button" onClick={() => setFeedFilter(f)} className={`rounded-full px-3 py-1.5 text-xs font-bold ${feedFilter === f ? 'bg-white text-black' : 'border border-white/15 text-white/70'}`}>
                  {f}
                </button>
              ))}
            </div>
            <ul className="mt-4 space-y-3">
              {filteredFeed.map((f, i) => (
                <li key={f.title + i} className="flex gap-3 rounded-2xl bg-white/5 p-3">
                  <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-white/10" style={{ color: f.color }}>
                    <CheckCircle2 size={16} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold [overflow-wrap:anywhere]">{f.title}</span>
                    <span className="block text-xs text-[#B9B0D6] [overflow-wrap:anywhere]">{f.desc}</span>
                    <span className="text-[10px] font-bold tracking-wider" style={{ color: f.color }}>
                      {f.os}
                    </span>
                  </span>
                </li>
              ))}
              {filteredFeed.length === 0 && <li className="text-sm text-[#8E86AD]">No feed items for this OS yet.</li>}
            </ul>
          </div>
        </section>

        <section id="tasks" className="mt-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-head text-xl font-bold">Tasks</h2>
              <p className="text-sm text-[#B9B0D6]">Accept to move into Active Tasks.</p>
            </div>
            <Link to="/dataset-store/os04" className="rounded-full bg-white px-4 py-2 text-sm font-bold text-black">
              Browse Tasks
            </Link>
          </div>
          {tasks.length === 0 ? (
            <div className="glass mt-3 p-5 text-sm text-[#B9B0D6]">
              No active tasks —{' '}
              <Link to="/dataset-store/os04" className="font-bold text-[#8FFF4A]">
                Browse Tasks
              </Link>
            </div>
          ) : (
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              {tasks.map((t) => (
                <article key={t.pipelineId} className="glass p-4">
                  <div className="flex justify-between">
                    <span className="text-xs font-bold text-[#00E5C0]">{t.displayId}</span>
                    <StatusPill s={t.status} />
                  </div>
                  <h3 className="font-head mt-2 font-bold [overflow-wrap:anywhere]">{t.title}</h3>
                  <p className="text-xs text-[#B9B0D6]">
                    {t.trade}
                    {t.loc ? ` • ${t.loc}` : ''}
                  </p>
                  <p className="mt-2 text-sm">
                    <b style={{ color: '#8FFF4A' }}>{t.pay} MFC</b>
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link to="/dataset-store/os04" className="rounded-full bg-white px-3 py-2 text-xs font-bold text-[#0B0B1E]">
                      View Brief
                    </Link>
                    <Link to="/dataset-store/os05" className="rounded-full border border-white/20 px-3 py-2 text-xs font-semibold">
                      Open Studio
                    </Link>
                    <button
                      type="button"
                      onClick={() => onAccept(t.displayId)}
                      disabled={busy}
                      className="rounded-full px-3 py-2 text-xs font-bold disabled:opacity-50"
                      style={{ background: '#8FFF4A', color: '#0B0B1E' }}
                    >
                      Accept Task
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="mt-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-head text-xl font-bold">All 10 OS</h2>
              <p className="text-sm text-[#B9B0D6]">Tap a card to highlight and filter the feed. CTAs open the live OS floor.</p>
            </div>
            <label className="flex items-center gap-2 rounded-full border border-white/15 px-3 py-2 text-sm">
              <Search size={15} />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search OS…" className="w-36 bg-transparent outline-none" />
            </label>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {filteredOS.map((o) => {
              const active = selectedOS === `OS ${o.n}`;
              const badgeColor = o.badge === 'MINE' ? '#8FFF4A' : o.badge === 'CONTRIBUTOR ONLY' ? '#FFE600' : '#00E5C0';
              return (
                <article
                  key={o.n}
                  className={`glass p-4 transition ${active ? 'ring-2 ring-[#8FFF4A]' : ''}`}
                  style={active ? { borderColor: '#8FFF4A' } : undefined}
                >
                  <button
                    type="button"
                    className="w-full text-left"
                    onClick={() => {
                      setSelectedOS(active ? null : `OS ${o.n}`);
                      setFeedFilter(active ? 'All' : `OS ${o.n}`);
                    }}
                  >
                    <div className="flex justify-between gap-2">
                      <span className="font-head text-2xl font-extrabold text-white/25">OS {o.n}</span>
                      {o.badge ? (
                        <span className="rounded-full px-2 py-1 text-[9px] font-extrabold tracking-wider" style={{ background: `${badgeColor}22`, color: badgeColor }}>
                          {o.badge}
                        </span>
                      ) : null}
                    </div>
                    <h3 className="font-head mt-2 font-bold leading-tight [overflow-wrap:anywhere]">{o.name}</h3>
                    <p className="mt-1 text-[12px] leading-snug text-[#B9B0D6] [overflow-wrap:anywhere]">{o.desc}</p>
                    <p className="mt-2 text-[11px]">
                      <span className="text-[#8E86AD]">Contributor:</span> <b>{o.count}</b>
                    </p>
                    {o.buyerLine ? (
                      <p className="text-[11px]">
                        <span className="text-[#8E86AD]">Buyer:</span> {o.buyerLine}
                      </p>
                    ) : null}
                    <div className="mt-2 flex items-center justify-between">
                      <Pill bg="rgba(143,255,74,.14)" fg="#8FFF4A">
                        {o.status}
                      </Pill>
                    </div>
                  </button>
                  <Link to={o.href} className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-white hover:text-[#8FFF4A]">
                    Open OS {o.n} <ChevronRight size={15} />
                  </Link>
                </article>
              );
            })}
          </div>
          {selectedOS ? (
            <div className="mt-3 rounded-2xl border border-[#8FFF4A]/30 bg-[#8FFF4A]/10 p-4 text-sm">
              Showing feed for <b>{selectedOS}</b> —{' '}
              <button type="button" onClick={() => { setSelectedOS(null); setFeedFilter('All'); }} className="ml-2 font-bold underline">
                Clear filter
              </button>
            </div>
          ) : null}
        </section>

        <p className="mt-8 text-center text-xs leading-relaxed text-[#8E86AD]">
          Contributor sees own MF-XXXX data only. Buyer sees codes + hashes only. No personal data shared. Earn is spend-only, no cash-out.
        </p>
      </div>

      {walletOpen ? (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 backdrop-blur-sm pt-[max(1rem,var(--safe-area-inset-top))]">
          <div className="flex min-h-full items-center justify-center p-4">
            <div className="glass-strong w-full max-w-[620px] p-5 sm:p-7">
              <div className="flex justify-between">
                <div>
                  <h2 className="font-head text-2xl font-bold">MyFace Coin Wallet</h2>
                  <p className="text-sm text-[#B9B0D6]">Earn is spend-only, no cash-out.</p>
                </div>
                <button type="button" onClick={() => onWalletOpen(false)} aria-label="Close wallet" className="rounded-full bg-white/10 p-2">
                  <X />
                </button>
              </div>
              <div className="mt-4 flex gap-2">
                {(['overview', 'topup', 'history'] as const).map((t) => (
                  <button key={t} type="button" onClick={() => setWalletTab(t)} className={`rounded-full px-4 py-2 text-sm font-bold capitalize ${walletTab === t ? 'bg-white text-black' : 'border border-white/20'}`}>
                    {t === 'topup' ? 'Top Up' : t}
                  </button>
                ))}
              </div>
              {walletTab === 'overview' ? (
                <div className="mt-5">
                  <p className="font-head text-4xl font-extrabold">{wallet.balance.toLocaleString()} MFC</p>
                  <p className="text-sm text-[#B9B0D6]">{wallet.readyToSpend.toLocaleString()} ready to spend</p>
                  <div className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
                    <div className="rounded-2xl bg-white/5 p-3">
                      <p className="text-[11px] text-[#B9B0D6]">Earned</p>
                      <b>{wallet.totalEarned.toLocaleString()}</b>
                    </div>
                    <div className="rounded-2xl bg-white/5 p-3">
                      <p className="text-[11px] text-[#B9B0D6]">Spent</p>
                      <b>{wallet.totalSpent.toLocaleString()}</b>
                    </div>
                    <div className="rounded-2xl bg-white/5 p-3">
                      <p className="text-[11px] text-[#B9B0D6]">Escrow</p>
                      <b>{wallet.escrow.toLocaleString()}</b>
                    </div>
                  </div>
                </div>
              ) : null}
              {walletTab === 'topup' ? (
                <div className="mt-5">
                  <p className="text-sm text-[#B9B0D6]">Top-up is handled in OS 09 Payments. No mock top-up is saved here.</p>
                  <Link to="/dataset-store/os09" className="mt-4 inline-flex items-center gap-1 rounded-full px-5 py-2.5 text-sm font-bold text-black" style={{ background: '#8FFF4A' }}>
                    Open OS 09 <ArrowRight size={14} />
                  </Link>
                </div>
              ) : null}
              {walletTab === 'history' ? (
                <div className="mt-5 space-y-2 text-sm">
                  {dash.txs.length === 0 ? <p className="text-[#8E86AD]">No OS 09 transactions yet.</p> : null}
                  {dash.txs.map((r) => (
                    <p key={r.taskId + r.date + r.status} className="flex justify-between border-b border-white/8 pb-2">
                      <span>
                        {r.date} • {r.type} • {r.taskId}
                      </span>
                      <b>{r.mfc}</b>
                    </p>
                  ))}
                </div>
              ) : null}
              <button type="button" onClick={() => onWalletOpen(false)} className="mt-6 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-black">
                Done
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
