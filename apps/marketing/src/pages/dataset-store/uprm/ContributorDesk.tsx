import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Coins,
  FileText,
  Languages,
  Lock,
  MapPin,
  Scissors,
  Search,
  TrendingDown,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import type { UprmDashboard } from '../../../lib/uprm/db';
import { productionProgress } from '../../../lib/uprm/schema';
import { readSessionCookie } from '../../../lib/production/session';
import {
  COMMAND_REQUESTS,
  REQUEST_FILTERS,
  kindTone,
  matchesRequestFilter,
  type RequestKind,
  type TaskRequest,
} from '../../../lib/uprm/requestFeed';
import { pipelineOsHref, taskAcceptedInDashboard } from '../../../lib/uprm/systemPipeline';
import FloatingTimelinePad from '../../../components/uprm/FloatingTimelinePad';
import type { TaskCard } from '../../../lib/uprm/schema';
import {
  fmtSavedAt,
  groupSavesByTake,
  loadProcessSaves,
  PIPE_STAGES,
  PROCESS_SAVED_EVENT,
  type ProcessOs,
  type ProcessSave,
  type SavedPipe,
} from '../../../lib/uprm/processSaves';

function Pill({ children, bg, fg }: { children: React.ReactNode; bg: string; fg: string }) {
  return (
    <span className="pill" style={{ background: bg, color: fg }}>
      <span className="dot" />
      {children}
    </span>
  );
}

function KindIcon({ kind }: { kind: RequestKind }) {
  if (kind === 'Language') return <Languages size={16} />;
  if (kind === 'Bundle') return <Scissors size={16} />;
  if (kind === 'Recorded') return <FileText size={16} />;
  return <Video size={16} />;
}

function RequestFeedCard({
  row,
  active,
  busy,
  onSelect,
  onAccept,
  tasks,
  mfCode,
}: {
  row: TaskRequest;
  active: boolean;
  busy: boolean;
  onSelect: () => void;
  onAccept: () => void;
  tasks: TaskCard[];
  mfCode: string;
}) {
  const accepted = taskAcceptedInDashboard(tasks, row.id);
  const pipelineTask = tasks.find((t) => t.id === row.id || t.displayId === row.id);
  const studioHref =
    accepted && pipelineTask && mfCode
      ? pipelineOsHref(5, {
          mfCode,
          taskId: pipelineTask.id,
          videoId: pipelineTask.videoId,
          projectRef: pipelineTask.projectRef,
        })
      : '';
  const tone = kindTone(row.kind);
  const iconBg = row.kind === 'Language' ? 'rgba(139,92,246,.22)' : 'rgba(16,185,129,.22)';
  const iconFg = row.kind === 'Language' ? '#C4B5FD' : '#34D399';
  return (
    <article className={`glass request-card p-4 transition ${active ? 'ring-2 ring-[#8FFF4A]' : ''}`}>
      <button type="button" className="w-full text-left" onClick={onSelect}>
        <div className="flex items-start justify-between gap-3">
          <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full" style={{ background: iconBg, color: iconFg }}>
            <KindIcon kind={row.kind} />
          </span>
          <span className="rounded-full px-2.5 py-1 text-[10px] font-extrabold tracking-wider" style={{ background: 'rgba(255,230,0,.16)', color: '#FFE600' }}>
            {row.id}
          </span>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="rounded-full px-2 py-0.5 text-[9px] font-extrabold tracking-wider uppercase" style={{ background: tone.bg, color: tone.fg }}>
            {row.kind}
          </span>
          {row.urgent ? (
            <span className="rounded-full px-2 py-0.5 text-[9px] font-extrabold tracking-wider" style={{ background: 'rgba(255,80,80,.18)', color: '#FF8A8A' }}>
              URGENT
            </span>
          ) : null}
        </div>
        <h3 className="font-head mt-2 text-[15px] font-bold leading-snug [overflow-wrap:anywhere]">{row.title}</h3>
        <p className="mt-1 flex items-center gap-1 text-xs text-[#B9B0D6]">
          <MapPin size={12} className="flex-none" />
          {row.loc} · Language: {row.language}
        </p>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="request-panel">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#8E86AD]">Hours needed</p>
            <p className="mt-1 text-sm font-bold">{row.hours}</p>
          </div>
          <div className="request-panel">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#8E86AD]">Pros needed</p>
            <p className="mt-1 text-sm font-bold">{row.pros}</p>
          </div>
          <div className="request-panel">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#8E86AD]">Quality target</p>
            <p className="mt-1 text-xs font-semibold leading-snug">{row.quality}</p>
          </div>
          <div className="request-panel">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#8E86AD]">Duration per clip</p>
            <p className="mt-1 text-sm font-bold">{row.duration}</p>
          </div>
        </div>

        <div className="request-panel mt-3">
          <p className="text-[10px] font-extrabold tracking-wider text-[#00E5C0]">CAPTURE SPEC</p>
          <p className="mt-1 text-xs leading-snug text-[#F6F3FF]">{row.spec}</p>
          <p className="mt-2 text-[11px] leading-snug text-[#FF8A8A]">{row.dont}</p>
        </div>
        <div className="request-panel mt-2">
          <p className="text-[10px] font-extrabold tracking-wider text-[#C4B5FD]">SAMPLE LABELS</p>
          <ul className="mt-1 space-y-1">
            {row.labels.map((l) => (
              <li key={l} className="text-xs leading-snug text-[#B9B0D6]">
                {l}
              </li>
            ))}
          </ul>
        </div>
        <div className="request-earn mt-3">
          <p className="text-[10px] font-extrabold tracking-wider text-[#0B0B1E]/70">YOU MAKE</p>
          <p className="mt-1 font-head text-lg font-extrabold leading-tight text-[#0B0B1E]">{row.formula}</p>
          <p className="text-xs font-bold text-[#0B0B1E]/80">{row.rate} · {row.mfc}</p>
          <p className="mt-1 text-[11px] font-semibold text-[#0B0B1E]/70">Eligible, spend-only, no cash-out. Paid after QA + Delivery + Release, not after upload.</p>
        </div>
        <p className="mt-3 text-[11px] text-[#8E86AD]">
          Buyer: {row.buyer}
          <br />
          {row.window}
        </p>
        <div className="mt-2">
          <div className="flex justify-between text-[10px] font-bold text-[#8E86AD]">
            <span>Spots filled</span>
            <span>{row.filled}%</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-[#8FFF4A]" style={{ width: `${row.filled}%` }} />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <span className="rounded-full border border-white/12 px-2 py-0.5 text-[10px] font-bold text-[#B9B0D6]">{row.kind}</span>
          <span className="rounded-full border border-white/12 px-2 py-0.5 text-[10px] font-bold text-[#B9B0D6]">{row.loc.split(' + ')[0]}</span>
        </div>
      </button>
      <div className="mt-4 grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={onAccept}
          disabled={busy}
          className="rounded-full bg-[#0B0B1E] px-2 py-2.5 text-center text-[11px] font-extrabold text-white disabled:opacity-50"
        >
          Accept Task
        </button>
        <Link to="/dataset-store/os04" className="rounded-full bg-white px-2 py-2.5 text-center text-[11px] font-extrabold text-[#0B0B1E]">
          View Brief
        </Link>
        {studioHref ? (
          <Link
            to={studioHref}
            className="rounded-full border border-[#8FFF4A]/50 px-2 py-2.5 text-center text-[11px] font-bold text-[#8FFF4A]"
          >
            Open Studio
          </Link>
        ) : (
          <span
            className="rounded-full border border-white/10 px-2 py-2.5 text-center text-[11px] font-bold text-[#8E86AD]"
            title="Accept task first"
          >
            Open Studio
          </span>
        )}
      </div>
    </article>
  );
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

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const DEMO_COMPLETED = [4, 6, 8, 9, 11, 10, 13, 14, 12, 16, 15, 18];
const DEMO_QA = [2, 3, 4, 3, 5, 4, 6, 5, 4, 6, 5, 5];

const DEMO_FUNNEL = [
  { label: 'Task', value: 24, color: '#8B5CF6' },
  { label: 'Accepted', value: 18, color: '#3B82F6' },
  { label: 'Captured', value: 14, color: '#00E5C0' },
  { label: 'QA Passed', value: 11, color: '#8FFF4A' },
  { label: 'Delivered', value: 8, color: '#FFE600' },
];

const DEMO_MIX = [
  { name: 'Capture', value: 14, color: '#8FFF4A' },
  { name: 'QA', value: 5, color: '#00E5C0' },
  { name: 'Packaged', value: 9, color: '#FFE600' },
  { name: 'Delivered', value: 8, color: '#8B5CF6' },
];

const DEMO_FEED = [
  { os: 'OS 04', title: 'TB-1842 • Brief matched', desc: 'Tailor — Aso-Ebi + Agbada, Lagos. Chest-mount spec.', color: '#8B5CF6' },
  { os: 'OS 04', title: 'TB-1847 • Task accepted', desc: 'Mechanic EV — BMS diagnostics, Manchester.', color: '#8B5CF6' },
  { os: 'OS 05', title: 'VID-7102 • Capture uploaded', desc: '2 takes. Hands in view. Audio clear.', color: '#00E5C0' },
  { os: 'OS 05', title: 'VID-7106 • Studio session closed', desc: 'Chef — Jollof service. Version v2.', color: '#00E5C0' },
  { os: 'OS 06', title: 'VID-7102 • HumanQA 94 — pass', desc: 'AutoQA + HumanQA. Eligible for packaging.', color: '#8FFF4A' },
  { os: 'OS 06', title: 'VID-7098 • Reshoot requested', desc: 'Hands out of frame at 00:12. To-Do set.', color: '#FFE600' },
  { os: 'OS 07', title: 'PKG-044 • Package sealed', desc: '12 videos. Manifest checksum stored.', color: '#FF8A00' },
  { os: 'OS 08', title: 'DL-019 • Delivery verified', desc: 'Buyer checksum match. Codes and hashes only.', color: '#3B82F6' },
  { os: 'OS 09', title: 'PAY-331 • Eligible credits held', desc: 'Spend-only. Never guaranteed pay. No cash-out.', color: '#8FFF4A' },
  { os: 'OS 10', title: 'CERT-012 • Legal proof issued', desc: 'Chain verified. Consent travels with the file.', color: '#00E5C0' },
];

const OS_COLOR: Record<string, string> = {
  'OS 04': '#8B5CF6',
  'OS 05': '#00E5C0',
  'OS 06': '#8FFF4A',
  'OS 07': '#FF8A00',
  'OS 08': '#3B82F6',
  'OS 09': '#8FFF4A',
  'OS 10': '#00E5C0',
};

function SavedStageTimeline({ pipes, osFilter }: { pipes: SavedPipe[]; osFilter: string }) {
  const shown =
    osFilter === 'All'
      ? pipes
      : pipes.filter((p) => p.latest.os === osFilter || Boolean(p.byOs[osFilter as ProcessOs]));
  if (!shown.length) {
    return (
      <p className="mt-4 text-sm text-[#8E86AD]">
        No saved stages yet. Open Capture, QA, Packaging, Delivery or Wallet and tap Save — the stage timeline appears here.
      </p>
    );
  }
  return (
    <ul className="mt-4 space-y-4">
      {shown.map((p) => {
        const currentOs = p.latest.os;
        const currentIdx = PIPE_STAGES.findIndex((s) => s.os === currentOs);
        const currentLabel = PIPE_STAGES.find((s) => s.os === currentOs)?.label || p.latest.stage;
        return (
          <li key={p.videoId + p.latest.savedAt} className="rounded-2xl bg-white/5 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold [overflow-wrap:anywhere]">
                  {p.videoId} • {p.latest.stage}
                </p>
                <p className="text-xs text-[#B9B0D6] [overflow-wrap:anywhere]">{p.taskName}</p>
              </div>
              <span className="text-[10px] font-bold tracking-wider text-[#8E86AD]">{fmtSavedAt(p.latest.savedAt)}</span>
            </div>
            <ol className="mt-3 flex gap-1 overflow-x-auto pb-1" aria-label={`Saved stage timeline for ${p.videoId}`}>
              {PIPE_STAGES.map((s, i) => {
                const hit = p.byOs[s.os];
                const isCurrent = s.os === currentOs;
                const reached = i <= currentIdx || Boolean(hit);
                return (
                  <li key={s.os} className="flex min-w-0 flex-1 items-center gap-1">
                    <div
                      className={`flex min-w-[4.6rem] flex-col items-center rounded-xl border px-2 py-2 text-center ${
                        isCurrent ? 'border-[#8FFF4A] bg-[#8FFF4A]/15' : reached ? 'border-white/20 bg-white/10' : 'border-white/8'
                      }`}
                    >
                      {reached ? (
                        <CheckCircle2 size={14} style={{ color: isCurrent ? '#8FFF4A' : OS_COLOR[s.os] }} />
                      ) : (
                        <Circle size={14} className="text-white/25" />
                      )}
                      <span className="mt-1 text-[10px] font-extrabold">{s.label}</span>
                      <span className="text-[9px] font-bold" style={{ color: OS_COLOR[s.os] }}>
                        {s.os}
                      </span>
                      {hit ? (
                        <span className="mt-0.5 text-[9px] text-white/50">{hit.stage}</span>
                      ) : (
                        <span className="mt-0.5 text-[9px] text-white/20">—</span>
                      )}
                    </div>
                    {i < PIPE_STAGES.length - 1 ? <span className="h-px w-2 flex-none bg-white/15" aria-hidden /> : null}
                  </li>
                );
              })}
            </ol>
            <p className="mt-2 text-xs text-[#B9B0D6] [overflow-wrap:anywhere]">{p.latest.desc}</p>
            <p className="mt-1 text-[10px] font-bold tracking-wider" style={{ color: OS_COLOR[currentOs] || '#8FFF4A' }}>
              Saved stage · {currentOs} · {currentLabel}
            </p>
            <Link
              to={p.latest.href}
              className="mt-3 inline-flex rounded-full bg-[#8FFF4A] px-3 py-1.5 text-[11px] font-extrabold text-[#0b0b1e]"
            >
              Resume {currentLabel}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function RollingChart({ completed, inQa }: { completed: number[]; inQa: number[] }) {
  const c = completed.length === MONTHS.length ? completed : [...Array(11).fill(0), completed[0] || 0];
  const q = inQa.length === MONTHS.length ? inQa : [...Array(11).fill(0), inQa[0] || 0];
  const max = Math.max(1, ...c, ...q);
  const w = 640;
  const h = 220;
  const pad = 28;
  const last = MONTHS.length - 1;
  const xs = MONTHS.map((_, i) => pad + (i * (w - pad * 2)) / last);
  const yOf = (v: number) => h - pad - (v / max) * (h - pad * 2);
  const line = (vals: number[]) => vals.map((v, i) => `${i === 0 ? 'M' : 'L'}${xs[i]},${yOf(v)}`).join(' ');
  const area = (vals: number[]) => `${line(vals)} L${xs[last]},${h - pad} L${xs[0]},${h - pad} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-[260px] w-full" role="img" aria-label="Tasks completed versus in QA">
      {[0, 0.5, 1].map((t) => (
        <line key={t} x1={pad} x2={w - pad} y1={yOf(max * t)} y2={yOf(max * t)} stroke="rgba(255,255,255,.08)" />
      ))}
      <path d={area(c)} fill="rgba(59,130,246,.28)" />
      <path d={area(q)} fill="rgba(143,255,74,.28)" />
      <path d={line(c)} fill="none" stroke="#3B82F6" strokeWidth="2.5" />
      <path d={line(q)} fill="none" stroke="#8FFF4A" strokeWidth="2.5" />
      {MONTHS.map((m, i) => (
        <text key={m} x={xs[i]} y={h - 8} fill="#B9B0D6" fontSize="11" textAnchor="middle">
          {m}
        </text>
      ))}
    </svg>
  );
}

export const CONTRIBUTOR_NAV: { id: string; to?: string; hash?: string }[] = [
  { id: 'Dashboard', hash: '#uprm-top' },
  { id: 'Account', to: '/dataset-store/account/profile' },
  { id: 'Tasks', hash: '#tasks' },
  { id: 'Capture Studio', to: '/dataset-store/os05' },
  { id: 'QA', to: '/dataset-store/os06' },
  { id: 'Packaging', to: '/dataset-store/os07' },
  { id: 'Delivery', to: '/dataset-store/os08' },
  { id: 'Wallet', hash: '#uprm-wallet' },
  { id: 'Legal Proof', to: '/dataset-store/os10' },
  { id: 'Certificates', to: '/dataset-store/os10/certificates' },
  { id: 'Memory', to: '/dataset-store/os03?role=contributor' },
];

export default function ContributorDesk({
  dash,
  contributorCode = '',
  onAccept,
  busy,
  walletOpen,
  onWalletOpen,
}: {
  dash: UprmDashboard;
  contributorCode?: string;
  onAccept: (taskId: string) => void;
  busy: boolean;
  walletOpen: boolean;
  onWalletOpen: (open: boolean) => void;
}) {
  const [walletTab, setWalletTab] = useState<'overview' | 'topup' | 'history'>('overview');
  const [feedFilter, setFeedFilter] = useState('All');
  const [feedMode, setFeedMode] = useState<'live' | 'saved'>(() => (loadProcessSaves().length ? 'saved' : 'live'));
  const [saves, setSaves] = useState<ProcessSave[]>(() => loadProcessSaves());
  const [requestFilter, setRequestFilter] = useState<(typeof REQUEST_FILTERS)[number]>('All');
  const [requestSearch, setRequestSearch] = useState('');
  const [selectedRequest, setSelectedRequest] = useState<string | null>(null);

  const mem = dash.memory;
  const welcomeName = mem?.displayName || readSessionCookie()?.displayName || '';
  const wallet = dash.wallet;
  const prod = dash.production;
  const tasks = dash.tasks;
  const polish =
    !tasks.length &&
    !prod.uploaded &&
    !prod.inQa &&
    !prod.packaged &&
    !prod.delivered &&
    !dash.activity.length;
  const progress = polish ? 84 : productionProgress(prod);
  const liveFunnel = [
    { label: 'Task', value: tasks.length, color: '#8B5CF6' },
    { label: 'Accepted', value: tasks.filter((t) => !['Requested', 'Briefed', 'Matched'].includes(t.status)).length, color: '#3B82F6' },
    { label: 'Captured', value: prod.uploaded, color: '#00E5C0' },
    { label: 'QA Passed', value: Math.max(0, prod.packaged + prod.delivered + prod.certified), color: '#8FFF4A' },
    { label: 'Delivered', value: prod.delivered, color: '#FFE600' },
  ];
  const funnel = polish ? DEMO_FUNNEL : liveFunnel;
  const funnelMax = Math.max(1, ...funnel.map((f) => f.value));
  const mix = polish ? DEMO_MIX : [
    { name: 'Capture', value: prod.uploaded, color: '#8FFF4A' },
    { name: 'QA', value: prod.inQa, color: '#00E5C0' },
    { name: 'Packaged', value: prod.packaged, color: '#FFE600' },
    { name: 'Delivered', value: prod.delivered, color: '#8B5CF6' },
  ];
  const mixMax = Math.max(1, ...mix.map((m) => m.value));
  const conversion = polish ? 33 : tasks.length ? Math.round((prod.delivered / Math.max(tasks.length, 1)) * 100) : 0;
  const compliance = polish
    ? '73%'
    : mem?.pdidStatus === 'Verified' && mem?.micaConsent === 'Signed'
      ? '100%'
      : mem?.complete
        ? 'Partial'
        : '—';

  useEffect(() => {
    const refresh = () => setSaves(loadProcessSaves());
    window.addEventListener('storage', refresh);
    window.addEventListener(PROCESS_SAVED_EVENT, refresh);
    const onVis = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener(PROCESS_SAVED_EVENT, refresh);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const feed = useMemo(() => {
    if (polish) return DEMO_FEED;
    return dash.activity.map((a) => ({
      os: osOfActivity(a.label),
      title: a.linkedId ? `${a.linkedId} • ${a.label}` : a.label,
      desc: a.meta,
      color: '#8FFF4A',
    }));
  }, [dash.activity, polish]);

  const filteredFeed = feedFilter === 'All' ? feed : feed.filter((f) => f.os === feedFilter);
  const savedPipes = useMemo(() => groupSavesByTake(saves), [saves]);
  const requestRows = dash.openRequests.length ? dash.openRequests : COMMAND_REQUESTS;
  const liveRequests = dash.openRequests.length > 0;
  const filteredRequests = requestRows.filter((row) => matchesRequestFilter(row, requestFilter, requestSearch));

  return (
    <>
      <FloatingTimelinePad mfCode={contributorCode || mem?.mfCode || readSessionCookie()?.code || ''} />
      <div id="uprm-top" className="mx-auto max-w-[1280px] px-4 pb-16 pt-5 sm:px-6">
        <section id="uprm-wallet" className="grid items-stretch gap-6 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col">
            <div>
              <p className="text-[11px] font-bold tracking-[0.18em] text-white/60">MYFACE • UPRM</p>
              <h1 className="font-head mt-1 text-[clamp(1.4rem,3.4vw,2.15rem)] font-bold leading-tight [overflow-wrap:anywhere]">
                {welcomeName ? `Welcome back, ${welcomeName}` : 'Contributor UPRM'}
              </h1>
              <p className="mt-3 max-w-[420px] text-sm text-[#B9B0D6]">
                Earn is spend-only, no cash-out. Coins are eligible spend credits only, never guaranteed pay.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap gap-2 lg:mt-auto lg:pt-6">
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
          </div>

          <div className="grid grid-rows-[minmax(0,1.15fr)_auto] gap-3">
            <article className="glass flex items-center px-4 py-3.5">
              <div className="flex w-full items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold tracking-tight text-white">MyFace Coin Wallet</p>
                  <p className="text-[10px] font-medium tracking-[0.04em] text-[#8E86AD]">UPRM • live balance • spend across OS</p>
                  <p className="mt-2 text-[clamp(1.6rem,3vw,2.1rem)] font-extrabold leading-none tracking-tight text-[#F6F3FF]">
                    {wallet.balance.toLocaleString()} MFC
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-[#B9B0D6]">{wallet.readyToSpend.toLocaleString()} ready to spend</p>
                </div>
                <span className="grid h-11 w-9 shrink-0 place-items-center rounded-xl bg-[#8FFF4A] text-[#0B0B1E]">
                  <Wallet size={18} />
                </span>
              </div>
            </article>
            <div className="grid grid-cols-2 gap-3">
              {[
                { t: 'Total Earned', v: `${wallet.totalEarned.toLocaleString()} MFC`, s: 'Eligible credits', icon: Coins, color: '#FFE500' },
                { t: 'Spent', v: `${wallet.totalSpent.toLocaleString()} MFC`, s: 'Spend-only', icon: TrendingDown, color: '#C4B5FD' },
                { t: 'In Escrow', v: `${wallet.escrow.toLocaleString()} MFC`, s: 'Held until release', icon: Lock, color: '#FFE500' },
                { t: 'Ready to Spend', v: `${wallet.readyToSpend.toLocaleString()} MFC`, s: 'Live balance', icon: Wallet, color: '#8FFF4A' },
              ].map((c) => (
                <article key={c.t} className="glass px-3 py-2.5" style={{ borderRadius: 16 }}>
                  <div className="flex items-center justify-between gap-2">
                    <c.icon size={13} className="text-[#B9B0D6]" />
                    <span className="text-[9px] font-medium tracking-wide text-[#8E86AD]">{c.s}</span>
                  </div>
                  <p className="mt-1.5 text-[12px] font-semibold leading-tight tracking-tight text-[#F6F3FF]">{c.t}</p>
                  <p className="mt-0.5 text-[16px] font-extrabold leading-none tracking-tight" style={{ color: c.color }}>
                    {c.v}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-6 grid gap-4 lg:grid-cols-3">
          <div className="glass p-5 lg:col-span-2">
            <div className="flex flex-wrap justify-between gap-2">
              <div>
                <h2 className="font-head text-lg font-bold">Tasks Completed / In QA • 12-month rolling</h2>
                <p className="text-xs text-[#8E86AD]">
                  Completed (blue) • In QA (green)
                  {polish ? ' — polish preview until Postgres returns' : ' — current month from Postgres'}
                </p>
              </div>
              <Pill bg={polish ? 'rgba(255,230,0,.16)' : 'rgba(59,130,246,.2)'} fg={polish ? '#FFE600' : '#60A5FA'}>
                {polish ? 'Preview' : 'Live'}
              </Pill>
            </div>
            <div className="mt-4">
              <RollingChart
                completed={polish ? DEMO_COMPLETED : [...Array(11).fill(0), prod.delivered + prod.certified]}
                inQa={polish ? DEMO_QA : [...Array(11).fill(0), prod.inQa]}
              />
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
            <div className="mt-6 rounded-2xl bg-white/5 p-3 text-xs text-[#B9B0D6]">
              {polish
                ? 'Preview mix — Capture leads, QA gates packaging. Replaced by Postgres when REST is up.'
                : 'Capture leads the pipeline — QA is the next gate before packaging.'}
            </div>
          </div>
        </section>

        <section className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { t: 'Industrial Task List', v: polish ? '24 → 18' : String(tasks.length), s: polish ? 'Matched → accepted' : mem?.location || 'Location from onboarding memory' },
            { t: 'Engagement Score', v: `${(progress / 10).toFixed(1)}/10`, s: polish ? 'Preview from production mix' : 'From production progress' },
            { t: 'Compliance Vault', v: compliance, s: polish ? '73% → 100% MICA + PDID' : 'MICA + PDID from memory' },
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
            <p className="text-xs text-[#8E86AD]">
              {funnel[0].value} tasks in funnel{polish ? ' • polish preview' : ''}
            </p>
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
              <Pill bg={polish ? 'rgba(255,230,0,.16)' : 'rgba(143,255,74,.15)'} fg={polish ? '#FFE600' : '#8FFF4A'}>
                {polish ? 'Preview' : 'Live'}
              </Pill>
            </div>
            <div className="mt-3 flex overflow-hidden rounded-full border border-white/12 bg-white/[0.04]" role="group" aria-label="Feed view">
              <button
                type="button"
                onClick={() => setFeedMode('live')}
                className={`flex-1 px-4 py-2 text-xs font-extrabold ${feedMode === 'live' ? 'bg-white text-black' : 'text-white/70'}`}
              >
                Live
              </button>
              <button
                type="button"
                onClick={() => setFeedMode('saved')}
                className={`flex-1 px-4 py-2 text-xs font-extrabold ${feedMode === 'saved' ? 'bg-[#8FFF4A] text-[#0b0b1e]' : 'text-white/70'}`}
              >
                Saved timeline{saves.length ? ` · ${saves.length}` : ''}
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {['All', 'OS 04', 'OS 05', 'OS 06', 'OS 07', 'OS 08', 'OS 09', 'OS 10'].map((f) => (
                <button key={f} type="button" onClick={() => setFeedFilter(f)} className={`rounded-full px-3 py-1.5 text-xs font-bold ${feedFilter === f ? 'bg-white text-black' : 'border border-white/15 text-white/70'}`}>
                  {f}
                </button>
              ))}
            </div>
            {feedMode === 'saved' ? (
              <SavedStageTimeline pipes={savedPipes} osFilter={feedFilter} />
            ) : (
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
            )}
          </div>
        </section>

        <section id="tasks" className="mt-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-head text-[clamp(1.35rem,2.6vw,1.85rem)] font-bold">Task Request Feeds — System Requests for You</h2>
              <p className="mt-1 text-sm text-[#B9B0D6]">
                New tasks matched to your trades · Accept to start · Pay is eligible, spend-only, no cash-out
              </p>
            </div>
            <span className="rounded-full px-3 py-1.5 text-[11px] font-extrabold tracking-wider" style={{ background: 'rgba(143,255,74,.16)', color: '#8FFF4A' }}>
              {filteredRequests.length} OPEN REQUESTS
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <label className="flex min-w-[220px] flex-1 items-center gap-2 rounded-full border border-white/12 bg-white/5 px-4 py-2.5 text-sm">
              <Search size={15} className="text-[#8E86AD]" />
              <input
                value={requestSearch}
                onChange={(e) => setRequestSearch(e.target.value)}
                placeholder="Search tasks…"
                className="w-full bg-transparent outline-none placeholder:text-[#8E86AD]"
              />
            </label>
            <Link to="/dataset-store/os04" className="rounded-full border border-white/15 px-4 py-2.5 text-sm font-bold">
              All Categories
            </Link>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {REQUEST_FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setRequestFilter(f)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${requestFilter === f ? 'bg-white text-black' : 'border border-white/15 text-white/70'}`}
              >
                {f}
              </button>
            ))}
          </div>

          <p className="mt-3 text-xs text-[#8E86AD]">
            Tap a card to highlight. CTAs open the live OS floor — View Brief → OS 04, Open Studio → OS 05.
            {liveRequests ? ' Live from admin command center.' : ' Preview until command-center briefs land in Postgres.'}
          </p>

          {filteredRequests.length === 0 ? (
            <div className="glass mt-4 p-5 text-sm text-[#B9B0D6]">
              No matching requests —{' '}
              <button type="button" onClick={() => { setRequestFilter('All'); setRequestSearch(''); }} className="font-bold text-[#8FFF4A]">
                Clear filters
              </button>
            </div>
          ) : (
            <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredRequests.map((row) => (
                <RequestFeedCard
                  key={row.id}
                  row={row}
                  active={selectedRequest === row.id}
                  busy={busy}
                  onSelect={() => setSelectedRequest(selectedRequest === row.id ? null : row.id)}
                  onAccept={() => onAccept(row.id)}
                  tasks={tasks}
                  mfCode={mem?.mfCode || ''}
                />
              ))}
            </div>
          )}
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
