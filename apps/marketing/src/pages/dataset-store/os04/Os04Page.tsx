import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  Plus,
  RefreshCw,
  Check,
  X,
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  Database,
  Gauge,
  Clock,
  MapPin,
  Wrench,
  Layers,
  Zap,
} from 'lucide-react';
import { loadBuyer } from '../../../lib/mica-b/store';
import {
  briefToUi,
  contributorToUi,
  createTaskBrief,
  getContributorTags,
  getPipeline,
  getTaskBriefs,
  seedIfEmpty,
  updatePipelineVideo,
  videoToUi,
} from '../../../lib/os04/db';
import { runMatching } from '../../../lib/os04/matching';
import { SKILLS, PIPELINE_UI, type Mount, type Os04Contributor, type PipelineVideo, type Skill, type TaskBrief } from '../../../lib/os04/schema';
import { SEED_BRIEFS, SEED_CONTRIBUTORS, SEED_VIDEOS } from '../../../lib/os04/seed';
import SaveProgressButton from '../shared/SaveProgressButton';
import './os04.css';

const STAGES = [...PIPELINE_UI];
const FUNNEL_COLORS = ['#8B5CF6', '#7C6AE8', '#5B7DEF', '#3B82F6', '#00E5C0', '#2EE0A8', '#8FFF4A', '#B8F24A', '#D4E600', '#FFE600', '#FFC400', '#FF8A00'];

function PipelineFunnel({
  videos,
  onOpen,
}: {
  videos: { status: string }[];
  onOpen: (stage: string) => void;
}) {
  const at = STAGES.map((s) => videos.filter((v) => v.status === s).length);
  const reached = STAGES.map((_, i) => at.slice(i).reduce((sum, n) => sum + n, 0));
  const maxAt = Math.max(1, ...at);
  const maxReached = Math.max(1, reached[0] || 0);
  const total = at.reduce((sum, n) => sum + n, 0);
  const paidKeep = total ? Math.round((at[at.length - 1] / maxReached) * 100) : 0;

  return (
    <article className="glass card mt-4 overflow-hidden p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-head text-xl">Pipeline funnel</h2>
          <p className="mt-1 text-xs text-[#8E86AD]">Requested → Paid · bar height is videos in that stage · click to open Pipeline</p>
        </div>
        <div className="text-right">
          <p className="font-head text-2xl leading-none">{total}</p>
          <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#8E86AD]">{paidKeep}% held through to Paid</p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-12">
        {STAGES.map((s, i) => {
          const n = at[i];
          const h = Math.max(n ? 12 : 4, Math.round((n / maxAt) * 112));
          return (
            <button key={s} type="button" onClick={() => onOpen(s)} className="group flex min-w-0 flex-col items-center gap-2">
              <span className="text-sm font-extrabold tabular-nums">{n}</span>
              <span className="flex h-28 w-full items-end justify-center rounded-2xl bg-white/[0.04] px-1 pb-1">
                <span
                  className="w-full rounded-xl transition-[height] duration-300 group-hover:opacity-90"
                  style={{ height: h, background: FUNNEL_COLORS[i] }}
                />
              </span>
              <span className="min-h-[2.2rem] text-center text-[10px] font-bold leading-tight text-[#B9B0D6]">{s}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-6 space-y-1.5">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8E86AD]">Reached this stage or later</p>
        {STAGES.map((s, i) => {
          const pct = Math.max(6, (reached[i] / maxReached) * 100);
          const keep = i === 0 ? 100 : Math.round((reached[i] / Math.max(reached[i - 1], 1)) * 100);
          return (
            <button key={s} type="button" onClick={() => onOpen(s)} className="flex w-full items-center gap-3 text-left">
              <span className="w-[5.75rem] flex-none text-[11px] font-bold text-[#B9B0D6]">{s}</span>
              <span className="funnel-bar min-w-0 flex-1">
                <span className="funnel-fill" style={{ width: `${pct}%`, background: FUNNEL_COLORS[i] }}>
                  {reached[i]}
                </span>
              </span>
              <span className="w-10 flex-none text-right text-[11px] font-bold text-white/70">{keep}%</span>
            </button>
          );
        })}
      </div>
    </article>
  );
}

export default function Os04Page() {
  const [sp] = useSearchParams();
  const [tab, setTab] = useState('overview');
  const [briefsRaw, setBriefsRaw] = useState<TaskBrief[]>([]);
  const [contribsRaw, setContribsRaw] = useState<Os04Contributor[]>([]);
  const [videosRaw, setVideosRaw] = useState<PipelineVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ saved: number; remaining: number; error: string | null; reloadError: string | null } | null>(null);
  const [selectedBriefId, setSelectedBriefId] = useState('TB-001');
  const [qaOverride, setQaOverride] = useState<number | null>(null);
  const [mountOverride, setMountOverride] = useState('');
  const [countryOverride, setCountryOverride] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [showSchema, setShowSchema] = useState(false);
  const [search, setSearch] = useState('');
  const [skillFilter, setSkillFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const roleFromUrl = sp.get('role') === 'contributor' ? 'contributor' : 'buyer';
  const [viewMode, setViewMode] = useState<'buyer' | 'contributor'>(roleFromUrl);
  useEffect(() => {
    setViewMode(roleFromUrl);
  }, [roleFromUrl]);
  const [rejectFor, setRejectFor] = useState('');
  const [rejectReason, setRejectReason] = useState('Hands not visible at 01:23');
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState({
    taskName: '',
    skill: 'Cooking',
    mount: 'Chest',
    resolution: '1080p',
    fps: 60,
    payPerVideo: 40,
    needVideos: 50,
    needContributors: 15,
    deadline: '14 days',
    qaMin: 90,
    levelMin: 3,
    countries: 'Nigeria, UK',
    environment: 'Kitchen',
  });

  const polish = briefsRaw.length === 0 && videosRaw.length === 0;
  const briefSrc = polish ? SEED_BRIEFS : briefsRaw;
  const contribSrc = polish ? SEED_CONTRIBUTORS : contribsRaw;
  const videoSrc = polish ? SEED_VIDEOS : videosRaw;
  const briefs = briefSrc.map((b) => {
    const ui = briefToUi(b);
    if (viewMode === 'contributor') return { ...ui, buyerCompany: '' };
    return ui;
  });
  const contribs = contribSrc.map(contributorToUi);
  const videos = videoSrc.map(videoToUi);

  async function reloadRecords() {
    const [b, c, v] = await Promise.all([getTaskBriefs(), getContributorTags(), getPipeline()]);
    setBriefsRaw(b);
    setContribsRaw(c);
    setVideosRaw(v);
    if (b[0] && !b.some((x) => x.id === selectedBriefId)) setSelectedBriefId(b[0].id);
  }

  useEffect(() => {
    (async () => {
      try {
        await reloadRecords();
      } catch (e: unknown) {
        setApiError(e instanceof Error ? e.message : 'Records unavailable — apply supabase/os04.sql then reload.');
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadDemo() {
    setBusy(true);
    try {
      const r = await seedIfEmpty();
      await reloadRecords();
      setResult({
        saved: r.seeded ? r.briefs + r.contributors + r.videos : 0,
        remaining: r.seeded ? 0 : r.briefs,
        error: r.seeded ? null : 'Tables already had data — seed skipped.',
        reloadError: null,
      });
    } catch (e: unknown) {
      setResult({ saved: 0, remaining: 0, error: e instanceof Error ? e.message : String(e), reloadError: null });
    }
    setBusy(false);
  }

  async function createBrief(e: FormEvent) {
    e.preventDefault();
    const buyer = loadBuyer();
    const deadline =
      /^\d+\s*days?$/i.test(form.deadline)
        ? new Date(Date.now() + parseInt(form.deadline, 10) * 86400000).toISOString().slice(0, 10)
        : form.deadline;
    setBusy(true);
    try {
      const { brief, matched } = await createTaskBrief({
        taskName: form.taskName,
        skill: form.skill as Skill,
        techSpec: {
          resolution: form.resolution as '720p' | '1080p' | '4K',
          fps: (Number(form.fps) === 120 ? 120 : Number(form.fps) === 30 ? 30 : 60) as 30 | 60 | 120,
          codec: form.resolution === '4K' ? 'H.265' : 'H.264',
          mount: form.mount as Mount,
          angle: '45° down',
          fov: 'Standard',
        },
        environment: form.environment as TaskBrief['environment'],
        countries: form.countries.split(',').map((s) => s.trim()).filter(Boolean),
        levelMin: `L${form.levelMin}` as TaskBrief['levelMin'],
        qaMin: Number(form.qaMin),
        needVideos: Number(form.needVideos),
        needContributors: Number(form.needContributors),
        payPerVideo: Number(form.payPerVideo),
        deadline,
        licence: 'Non-exclusive',
        buyerId: buyer?.id,
        buyerCompany: buyer?.company.legalName || '',
      });
      await reloadRecords();
      setSelectedBriefId(brief.id);
      setShowForm(false);
      setNotice(`Brief created: ${brief.taskName} — matching ran against ${matched} eligible contributor tags.`);
    } catch (err: unknown) {
      setNotice(`Could not save brief: ${err instanceof Error ? err.message : String(err)}`);
    }
    setBusy(false);
  }

  async function updateVideo(v: ReturnType<typeof videoToUi>, patch: Record<string, unknown>) {
    if (!v.recordId) {
      setNotice('This video is not saved yet — load demo data first.');
      return;
    }
    setBusy(true);
    const actor = { role: viewMode === 'contributor' ? ('contributor' as const) : viewMode === 'buyer' ? ('buyer' as const) : ('admin' as const), id: 'os04-ui' };
    try {
      const reason = typeof patch.rejectReason === 'string' ? patch.rejectReason : undefined;
      let status = typeof patch.status === 'string' ? patch.status : v.status;
      if (patch.buyerDecision === 'Rejected') status = 'Capturing';
      const admin = patch.status === 'Packaged' && tab === 'admin' ? { role: 'buyer' as const, id: 'os04-ui' } : actor;
      await updatePipelineVideo(v.recordId, status, admin, reason);
      await reloadRecords();
      setNotice(`${v.videoId} updated to ${patch.status || v.status}. Both views read the same record.`);
    } catch (err: unknown) {
      setNotice(`Could not update: ${err instanceof Error ? err.message : String(err)}`);
    }
    setBusy(false);
  }

  async function doReject(v: ReturnType<typeof videoToUi>) {
    const reason = rejectReason.trim() || 'Hands not visible at 01:23';
    await updateVideo(v, { status: 'Capturing', buyerDecision: 'Rejected', rejectReason: reason });
    setRejectFor('');
  }

  async function rerunMatching() {
    setNotice('Matching re-run — filters re-evaluated against current specs and contributor tags.');
  }

  const selectedRaw = briefSrc.find((b) => b.id === selectedBriefId) || briefSrc[0];
  const selectedBrief = briefs.find((b) => b.id === selectedBriefId) || briefs[0];
  const effectiveBrief = selectedBrief
    ? { ...selectedBrief, qaMin: qaOverride ?? selectedBrief.qaMin, mount: mountOverride || selectedBrief.mount, countries: countryOverride ? [countryOverride] : selectedBrief.countries }
    : null;

  const engine = useMemo(() => {
    if (!selectedRaw) return null;
    return runMatching(selectedRaw, contribSrc, {
      qaMin: qaOverride ?? undefined,
      mount: mountOverride || undefined,
      countries: countryOverride ? [countryOverride] : undefined,
    });
  }, [selectedRaw, contribSrc, qaOverride, mountOverride, countryOverride]);

  const matchResults = useMemo(() => {
    if (!engine) return [];
    const eligibleIds = new Set(engine.eligible.map((c) => c.id));
    const lockedBy = new Map(engine.locked.map((x) => [x.contributor.id, x]));
    const hiddenBy = new Map(engine.notShown.map((x) => [x.contributor.id, x]));
    return contribs
      .map((c) => {
        const id = contribSrc.find((r) => r.contributorCode === c.id)?.id;
        if (id && eligibleIds.has(id)) return { ...c, failed: '', status: 'Eligible', eligible: true };
        const lock = id ? lockedBy.get(id) : undefined;
        if (lock) return { ...c, failed: lock.todo, status: `Locked - ${lock.todo}`, eligible: false, locked: true };
        const hide = id ? hiddenBy.get(id) : undefined;
        if (hide) return { ...c, failed: hide.reason, status: `Not shown - ${hide.reason}`, eligible: false, hidden: true };
        return { ...c, failed: '', status: 'Eligible', eligible: true };
      })
      .filter((c) => !('hidden' in c && c.hidden));
  }, [engine, contribs, contribSrc]);

  const funnel = engine ? engine.funnel.map((s) => s.countAfter) : [contribs.length];
  const eligible = matchResults.filter((m) => m.eligible);
  const filteredBriefs = briefs.filter((b) => (skillFilter === 'All' || b.skill === skillFilter) && (b.taskName || '').toLowerCase().includes(search.toLowerCase()));
  const filteredVideos = videos.filter(
    (v) =>
      (statusFilter === 'All' || v.status === statusFilter) &&
      ((v.videoId || '').toLowerCase().includes(search.toLowerCase()) || (v.contributorIdAnonymised || '').toLowerCase().includes(search.toLowerCase())),
  );
  const delivered = videos.filter((v) => ['Delivered', 'Paid', 'Packaged'].includes(v.status)).length;
  const inQA = videos.filter((v) => String(v.status).includes('QA')).length;
  const accepted = videos.filter((v) => v.buyerDecision === 'Accepted').length;
  const acceptanceRate = videos.length ? Math.round((accepted / videos.length) * 100) : 0;
  const qaAvg = videos.filter((v) => v.qaScore > 0).length
    ? Math.round(videos.filter((v) => v.qaScore > 0).reduce((s, v) => s + v.qaScore, 0) / videos.filter((v) => v.qaScore > 0).length)
    : 0;
  const todos = videos
    .filter((v) => (v.buyerDecision === 'Rejected' || v.buyerDecision === 'Reshoot') && v.rejectReason)
    .map((v) => ({ videoId: v.videoId, task: briefs.find((b) => b.id === v.taskId)?.taskName || v.taskId, text: `Reshoot — ${v.rejectReason}`, to: v.contributorIdAnonymised }));

  const tabs: [string, string][] = [
    ['overview', 'Overview'],
    ['briefs', 'Task Briefs'],
    ['matching', 'Matching Engine'],
    ['pipeline', 'Pipeline A–Z'],
    ['admin', 'Admin Command'],
  ];

  const navMeta: { l: string; v: string; Icon: typeof Layers }[] = [
    { l: 'Layer', v: 'OS 04', Icon: Layers },
    { l: 'Briefs', v: String(briefs.length), Icon: Database },
    { l: 'Pipeline', v: String(videos.length), Icon: Gauge },
    { l: 'Eligible', v: String(eligible.length), Icon: Zap },
  ];

  return (
    <div className="px-os04 relative">
      <main className="mx-auto max-w-[1280px] px-4 pb-16 pt-6 sm:px-6">
        <p className="text-[11px] font-bold tracking-[0.18em] text-white/60">OS 04 · TASKS · MATCHING + PIPELINE</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-head text-[clamp(1.6rem,3.4vw,2.35rem)] leading-tight">Task floor</h1>
            <p className="mt-1 max-w-xl text-sm text-[#B9B0D6]">
              One database, two views. Accept a brief, then open studio. Eligible credits only — spend-only, no cash-out.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SaveProgressButton
              snapshot={{
                os: 'OS 04',
                stage: 'brief',
                title: `${selectedBriefId} • Brief saved`,
                desc: `${selectedBrief?.taskName || 'Task'} — ${(selectedBrief?.countries || []).join(', ') || 'location open'}. ${selectedBrief?.environment || 'Brief in progress'}.`,
                videoId: selectedBriefId,
                taskName: selectedBrief?.taskName || 'Task brief',
                contributorCode: '',
                href: '/dataset-store/os04',
              }}
            />
            {polish ? (
              <span className="rounded-full px-3 py-1.5 text-[11px] font-extrabold tracking-wider" style={{ background: 'rgba(255,230,0,.16)', color: '#FFE600' }}>
                Preview
              </span>
            ) : (
              <span className="hidden rounded-full border border-white/12 px-3 py-1.5 text-[11px] font-bold text-white/55 md:inline">Live · one record · two views</span>
            )}
            <button type="button" onClick={loadDemo} disabled={busy} className="btn-ghost px-4 py-2 text-sm disabled:opacity-50">
              {busy ? 'Saving…' : polish ? 'Save preview to Postgres' : 'Load demo data'}
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {navMeta.map((s) => (
            <div key={s.l} className="glass card p-4">
              <div className="mb-1 flex items-center gap-2">
                <s.Icon size={14} className="text-[#8FFF4A]" />
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8E86AD]">{s.l}</span>
              </div>
              <p className="truncate text-sm font-bold">{s.v}</p>
            </div>
          ))}
        </div>
        <div className="glass card nav-track no-scrollbar mt-4 mb-5">
          {tabs.map(([id, label]) => (
            <button key={id} type="button" onClick={() => setTab(id)} className={tab === id ? 'is-on' : ''}>
              {label}
            </button>
          ))}
        </div>
        {apiError && (
          <div className="glass card mb-4 p-4 text-sm text-amber-200">
            {polish ? 'Postgres REST unavailable — showing seed preview so the floor is fully populated. ' : ''}
            {apiError}
          </div>
        )}
        {notice && (
          <div className="glass card p-4 mb-4 flex justify-between gap-3 text-sm">
            <span>{notice}</span>
            <button onClick={() => setNotice('')} className="text-white/60">
              Dismiss
            </button>
          </div>
        )}
        {result && (
          <div className="glass card p-4 mb-4 text-sm">
            Demo load: <b>{result.saved} saved</b> · {result.remaining} remaining{result.error ? ` · ${result.error}` : ''}
            {result.reloadError ? ` · Reload: ${result.reloadError}` : ''}
          </div>
        )}
        {loading && <p className="text-white/60 text-sm">Loading saved records…</p>}

        {tab === 'overview' && (
          <>
            <h2 className="font-head mt-2 text-[clamp(1.35rem,2.6vw,1.85rem)] leading-tight">
              One source of truth
            </h2>
            <p className="mt-2 max-w-[720px] text-sm text-[#B9B0D6]">Guide the objective. Preserve the human behaviour. Validate the evidence. Buyer and contributor read the same record.</p>

            <div className="glass card p-4 sm:p-5 mt-6">
              <h2 className="font-bold mb-3">Floor summary</h2>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                {[
                  { l: 'Active requests', v: String(briefs.length), sub: 'Task Briefs live' },
                  { l: 'Videos needed', v: String(briefs.reduce((s, b) => s + (b.needVideos || 0), 0)), sub: 'Across briefs' },
                  { l: 'Matched contributors', v: String(eligible.length), sub: 'Eligible for selected brief' },
                  { l: 'In pipeline', v: String(videos.length), sub: 'Videos tracked' },
                  { l: 'In QA', v: String(inQA), sub: 'Auto + Human + Buyer' },
                  { l: 'Delivered', v: String(delivered), sub: 'Packaged + Delivered + Paid' },
                  { l: 'Acceptance rate', v: `${acceptanceRate}%`, sub: 'Buyer Accepted' },
                  { l: 'Avg QA', v: qaAvg ? String(qaAvg) : '—', sub: 'Scored videos' },
                ].map((s, i) => (
                  <div key={s.l} className="card-inner p-3.5 slide" style={{ animationDelay: `${i * 40}ms` }}>
                    <p className="mono text-[10px] uppercase tracking-[0.14em] text-white/45">{s.l}</p>
                    <p className="font-head text-2xl sm:text-3xl mt-1">{s.v}</p>
                    <p className="text-xs text-white/45 mt-1">{s.sub}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="card-hero p-4 sm:p-5 mt-4 border-l-4 border-l-[#FFE600]">
              <div className="flex gap-3">
                <AlertTriangle className="text-[#FFE600] shrink-0" />
                <div>
                  <p className="font-bold">Bottleneck alert</p>
                  <p className="text-sm text-white/70">
                    {effectiveBrief?.taskName || 'Selected brief'}: {eligible.length} matched, need {effectiveBrief?.needContributors || 30} contributors — widen countries or lower QA from {effectiveBrief?.qaMin} to {Math.max(80, (effectiveBrief?.qaMin || 90) - 5)}.
                  </p>
                  <button onClick={() => setTab('matching')} className="mt-2 text-sm font-bold underline underline-offset-4">
                    Open Matching Engine →
                  </button>
                </div>
              </div>
            </div>

            <PipelineFunnel
              videos={videos}
              onOpen={(s) => {
                setStatusFilter(s);
                setTab('pipeline');
              }}
            />

            <div className="grid md:grid-cols-2 gap-4 mt-4">
              <div className="glass card p-5">
                <h3 className="font-bold flex gap-2">
                  <Layers size={18} /> How one record prevents two truths
                </h3>
                <p className="text-sm text-white/70 mt-2">
                  If Buyer says Rejected and Contributor says Accepted, the factory is lying. Every video is one record in <span className="mono">pipeline_videos</span>. Buyer and Contributor views read the same record — an Accept or Reject updates both at once.
                </p>
              </div>
              <div className="glass card p-5">
                <h3 className="font-bold flex gap-2">
                  <Gauge size={18} /> Reshoot To-Dos from rejections
                </h3>
                {todos.length === 0 ? (
                  <p className="text-sm text-white/60 mt-2">No rejected videos with a reason yet. Reject a video in Pipeline with a reason to create a contributor To-Do.</p>
                ) : (
                  todos.map((t) => (
                    <p key={t.videoId} className="text-sm mt-2">
                      • <b>{t.text}</b> — {t.videoId} → {t.to}
                    </p>
                  ))
                )}
              </div>
            </div>
          </>
        )}

        {tab === 'briefs' && (
          <>
            <div className="flex flex-wrap justify-between gap-3 items-end">
              <div>
                <h2 className="font-head text-[clamp(1.35rem,2.6vw,1.85rem)]">Task Briefs</h2>
                <p className="text-white/60 text-sm mt-1">Buyer Memory → Task Brief → Matching → UPRM</p>
              </div>
              <button onClick={() => setShowForm(!showForm)} className="btn-lime flex items-center gap-2 px-4 py-2.5 text-sm">
                <Plus size={18} /> New Task Brief
              </button>
            </div>

            {showForm && (
              <form onSubmit={createBrief} className="glass card p-5 mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-3 slide">
                <label className="sm:col-span-2 lg:col-span-3">
                  <span className="mono text-xs text-white/60">TASK NAME</span>
                  <input required value={form.taskName} onChange={(e) => setForm({ ...form, taskName: e.target.value })} placeholder="e.g. Replace Brake Pads — Ford Focus 2018" />
                </label>
                <label>
                  <span className="mono text-xs text-white/60">SKILL</span>
                  <select value={form.skill} onChange={(e) => setForm({ ...form, skill: e.target.value })}>
                    {SKILLS.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="mono text-xs text-white/60">MOUNT</span>
                  <select value={form.mount} onChange={(e) => setForm({ ...form, mount: e.target.value })}>
                    <option>Chest</option>
                    <option>Head</option>
                  </select>
                </label>
                <label>
                  <span className="mono text-xs text-white/60">SPEC</span>
                  <select value={form.resolution} onChange={(e) => setForm({ ...form, resolution: e.target.value })}>
                    <option>1080p</option>
                    <option>4K</option>
                    <option>720p</option>
                  </select>
                </label>
                <label>
                  <span className="mono text-xs text-white/60">ELIGIBLE MFC PER CLIP — SPEND-ONLY</span>
                  <input type="number" min={1} value={form.payPerVideo} onChange={(e) => setForm({ ...form, payPerVideo: Number(e.target.value) })} />
                </label>
                <label>
                  <span className="mono text-xs text-white/60">QA MIN</span>
                  <input type="number" min={70} max={100} value={form.qaMin} onChange={(e) => setForm({ ...form, qaMin: Number(e.target.value) })} />
                </label>
                <label>
                  <span className="mono text-xs text-white/60">LEVEL MIN</span>
                  <input type="number" min={1} max={5} value={form.levelMin} onChange={(e) => setForm({ ...form, levelMin: Number(e.target.value) })} />
                </label>
                <label>
                  <span className="mono text-xs text-white/60">NEED VIDEOS</span>
                  <input type="number" value={form.needVideos} onChange={(e) => setForm({ ...form, needVideos: Number(e.target.value) })} />
                </label>
                <label>
                  <span className="mono text-xs text-white/60">NEED CONTRIBUTORS</span>
                  <input type="number" value={form.needContributors} onChange={(e) => setForm({ ...form, needContributors: Number(e.target.value) })} />
                </label>
                <label>
                  <span className="mono text-xs text-white/60">COUNTRIES (comma separated)</span>
                  <input value={form.countries} onChange={(e) => setForm({ ...form, countries: e.target.value })} />
                </label>
                <label>
                  <span className="mono text-xs text-white/60">ENVIRONMENT</span>
                  <input value={form.environment} onChange={(e) => setForm({ ...form, environment: e.target.value })} />
                </label>
                <label>
                  <span className="mono text-xs text-white/60">DEADLINE</span>
                  <input value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
                </label>
                <button disabled={busy} className="btn-lime sm:col-span-2 lg:col-span-3 py-3 disabled:opacity-50">
                  {busy ? 'Saving…' : 'Create brief & auto-run matching'}
                </button>
              </form>
            )}

            <div className="flex flex-wrap gap-2 mt-4">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="absolute left-3 top-3 text-white/40" size={18} />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search briefs…" className="!pl-10" />
              </div>
              <select value={skillFilter} onChange={(e) => setSkillFilter(e.target.value)} className="!w-auto">
                <option>All</option>
                {SKILLS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>

            {filteredBriefs.length === 0 && <p className="mt-6 text-white/60 text-sm">No briefs yet. Load demo data or create a brief.</p>}
            <div className="grid lg:grid-cols-3 gap-4 mt-4">
              {filteredBriefs.map((b) => (
                <article key={b.id} onClick={() => { setSelectedBriefId(b.id); setTab('matching'); }} className="glass card p-5 cursor-pointer hover:border-[#FFE600]/60 slide">
                  <div className="flex justify-between gap-2">
                    <span className="rounded-full px-2.5 py-1 text-[10px] font-extrabold tracking-wider" style={{ background: 'rgba(255,230,0,.16)', color: '#FFE600' }}>{b.skill?.toUpperCase()}</span>
                    <span className="mono text-xs text-white/50">{b.id}</span>
                  </div>
                  <h3 className="font-bold text-lg mt-3 leading-snug">{b.taskName}</h3>
                  <div className="grid grid-cols-2 gap-2 text-sm mt-3 text-white/80">
                    <span className="flex gap-1">
                      <Wrench size={15} /> {b.mount} · {b.resolution}
                      {b.fps}
                    </span>
                    <span className="flex gap-1">
                      <MapPin size={15} /> {(b.countries || []).join(' / ')}
                    </span>
                    <span>{b.payPerVideo} MFC eligible / clip</span>
                    <span>
                      🎯 L{b.levelMin}+ · QA {b.qaMin}
                    </span>
                    <span>🎬 Need {b.needVideos} videos</span>
                    <span>👥 {b.needContributors} contributors</span>
                    <span className="flex gap-1">
                      <Clock size={15} /> {b.deadline}
                    </span>
                    <span>{b.licence}</span>
                  </div>
                  <p className="text-xs text-white/60 mt-3">
                    <b className="text-white">Must Show:</b> {(b.mustShow || []).join(' · ')}
                  </p>
                  <p className="text-xs text-white/60">
                    <b className="text-white">Must NOT Show:</b> {(b.mustNotShow || []).join(' · ')}
                  </p>
                  <p className="text-sm font-bold mt-4 flex gap-1 items-center">
                    View spec + matches <ArrowRight size={16} />
                  </p>
                </article>
              ))}
            </div>

            {selectedBrief && (
              <div className="glass card p-5 mt-4">
                <h3 className="font-bold">Detail — {selectedBrief.taskName}</h3>
                <p className="text-sm text-white/70 mt-2">Steps: {(selectedBrief.steps || []).map((s: string, i: number) => `${i + 1}. ${s}`).join(' → ')}</p>
                <p className="text-sm text-white/70 mt-1">
                  Environment: {selectedBrief.environment} · Angle: {selectedBrief.angle} · Codec: {selectedBrief.codec} · Start stage: Requested · End stage: Paid
                </p>
              </div>
            )}
          </>
        )}

        {tab === 'matching' && (
          <>
            <h2 className="font-head text-[clamp(1.35rem,2.6vw,1.85rem)]">Matching Engine</h2>
            <p className="text-white/60 text-sm mt-1">7 filters, in order. Adjust the Buyer Spec and watch the pool update instantly.</p>
            <div className="glass card nav-track no-scrollbar mt-4">
              {briefs.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setSelectedBriefId(b.id);
                    setQaOverride(null);
                    setMountOverride('');
                    setCountryOverride('');
                  }}
                  className={selectedBriefId === b.id ? 'is-on' : ''}
                >
                  {b.taskName}
                </button>
              ))}
            </div>

            <div className="glass card p-5 mt-4 grid md:grid-cols-3 gap-3">
              <label className="card-inner p-3">
                <span className="mono text-xs text-white/60 flex justify-between">
                  QA MIN <b className="text-[#FFE600]">{effectiveBrief?.qaMin}</b>
                </span>
                <input type="range" min={70} max={98} value={effectiveBrief?.qaMin || 90} onChange={(e) => setQaOverride(Number(e.target.value))} />
              </label>
              <label className="card-inner p-3">
                <span className="mono text-xs text-white/60">MOUNT</span>
                <select value={mountOverride || effectiveBrief?.mount || 'Chest'} onChange={(e) => setMountOverride(e.target.value)}>
                  <option>Chest</option>
                  <option>Head</option>
                </select>
              </label>
              <label className="card-inner p-3">
                <span className="mono text-xs text-white/60">COUNTRY FOCUS</span>
                <select value={countryOverride} onChange={(e) => setCountryOverride(e.target.value)}>
                  <option value="">All brief countries</option>
                  {['Nigeria', 'UK', 'Ghana'].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <div className="md:col-span-3 flex flex-wrap gap-2">
                <button onClick={rerunMatching} className="bg-white text-black font-bold px-4 py-2 rounded-xl flex gap-2 items-center">
                  <RefreshCw size={16} /> Re-run matching
                </button>
                <button
                  onClick={() => {
                    setQaOverride(null);
                    setMountOverride('');
                    setCountryOverride('');
                  }}
                  className="bg-white/10 px-4 py-2 rounded-xl font-semibold"
                >
                  Reset spec
                </button>
                <span className="text-sm text-white/60 self-center">
                  Selected: {effectiveBrief?.taskName} · Need {effectiveBrief?.needContributors} contributors · Eligible now: {eligible.length}
                </span>
              </div>
            </div>

            <div className="glass card p-5 mt-4 overflow-x-auto">
              <p className="font-bold">Live funnel — {contribs.length} contributor tags</p>
              <div className="flex items-end gap-2 mt-4 min-w-[640px]">
                {funnel.map((n, i) => (
                  <div key={i} className="flex-1 text-center">
                    <div className="grad-bg rounded-t-xl mx-auto" style={{ height: `${Math.max(12, (n / Math.max(1, contribs.length)) * 120)}px`, width: '100%' }} />
                    <p className="font-bold mt-2">{n}</p>
                    <p className="mono text-[10px] text-white/50">{i === 0 ? 'START' : `AFTER F${i}`}</p>
                  </div>
                ))}
              </div>
              <p className="mono text-xs text-white/50 mt-3">F1 Legal · F2 Skill · F3 Environment · F4 Equipment · F5 Quality · F6 Availability+Location · F7 Price+Preference</p>
            </div>

            <div className="glass card p-3 mt-4 space-y-2">
              {matchResults.map((c) => (
                <div key={c.id} className="card-inner p-4 flex flex-wrap gap-3 items-center justify-between">
                  <div className="min-w-0">
                    <p className="font-bold mono">
                      {c.id} · L{c.level} · QA {c.quality?.practicalQA}
                    </p>
                    <p className="text-xs text-white/60 [overflow-wrap:anywhere]">
                      Tags: {(c.skills || []).join(', ')} · {(c.environments || []).join(', ')} · {(c.availability?.countries || []).join(', ')} · {c.equipment?.maxResolution}
                      {c.equipment?.maxFps} · Chest {c.equipment?.chestMount ? '✓' : '✗'}
                    </p>
                    {c.failed && <p className="text-xs text-amber-300 mt-1">{c.failed}</p>}
                  </div>
                  <span className={`text-xs font-bold px-3 py-1.5 rounded-full shrink-0 ${c.eligible ? 'bg-[#8FFF4A] text-black' : 'bg-white/10'}`}>{c.status}</span>
                </div>
              ))}
              {contribs.length === 0 && <p className="text-white/60 text-sm">No contributor tags saved yet. Load demo data.</p>}
            </div>
          </>
        )}

        {tab === 'pipeline' && (
          <>
            <div className="flex flex-wrap justify-between gap-3 items-end">
              <div>
                <h2 className="font-head text-[clamp(1.35rem,2.6vw,1.85rem)]">Pipeline A–Z</h2>
                <p className="text-white/60 text-sm mt-1">One record. Two views. Same truth.</p>
              </div>
              <div className="glass card nav-track no-scrollbar">
                <button type="button" onClick={() => setViewMode('buyer')} className={viewMode === 'buyer' ? 'is-on' : ''}>
                  Buyer view
                </button>
                <button type="button" onClick={() => setViewMode('contributor')} className={viewMode === 'contributor' ? 'is-on' : ''}>
                  Contributor view
                </button>
              </div>
            </div>

            <div className="glass card p-4 mt-4 text-sm">
              {viewMode === 'buyer' ? (
                <p>
                  <b>Buyer sees:</b> “Video #1234: In Buyer QA, 15 pending your review” — review each video below and Accept / Reject with reason.
                </p>
              ) : (
                <p>
                  <b>Contributor sees:</b> “Your video: In Buyer QA” — the same record, from your side. A rejection becomes your To-Do.
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2 mt-4">
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search Video ID or contributor…" className="!w-[260px]" />
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="!w-auto">
                <option>All</option>
                {STAGES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>

            <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3 mt-4">
              {filteredVideos.map((v) => {
                const brief = briefs.find((b) => b.id === v.taskId);
                const contrib = contribs.find((c) => c.id === v.contributorIdAnonymised);
                const idx = STAGES.indexOf(v.status as (typeof STAGES)[number]);
                return (
                  <article key={v.videoId} className="glass card p-4 slide">
                    <div className="flex justify-between">
                      <span className="mono font-bold">{v.videoId}</span>
                      <span className="rounded-full px-2 py-1 text-[10px] font-extrabold tracking-wider" style={{ background: 'rgba(255,230,0,.16)', color: '#FFE600' }}>{v.status}</span>
                    </div>
                    <p className="font-semibold mt-2 leading-snug">{brief?.taskName || v.taskId}</p>
                    <p className="text-sm text-white/60 mt-1">
                      {viewMode === 'buyer'
                        ? `Contributor ${v.contributorIdAnonymised} · L${contrib?.level || '?'} · QA ${contrib?.quality?.practicalQA || '—'}`
                        : `Your video · ${v.contributorIdAnonymised} · L${contrib?.level || '?'}`}
                    </p>
                    <p className="text-sm mt-2">
                      QA score: <b>{v.qaScore > 0 ? v.qaScore : '—'}</b> · Buyer: <b>{v.buyerDecision}</b> · v{v.version}
                    </p>
                    {(v.rejectReason || v.reshootTodo) && <p className="text-sm text-amber-300 mt-1">To-Do: {v.reshootTodo || `Reshoot — ${v.rejectReason}`}</p>}
                    <div className="flex flex-wrap gap-2 mt-3">
                      <button
                        disabled={busy || idx >= STAGES.length - 1}
                        onClick={() => updateVideo(v, { status: STAGES[idx + 1], buyerDecision: v.status === 'Buyer QA' ? 'Accepted' : v.buyerDecision })}
                        className="bg-[#8FFF4A] text-black text-xs font-bold px-3 py-2 rounded-lg flex gap-1 items-center disabled:opacity-40"
                      >
                        <Check size={14} /> Approve / Next
                      </button>
                      {v.status === 'Buyer QA' && (
                        <button onClick={() => setRejectFor(v.videoId)} className="bg-[#FF8A00] text-black text-xs font-bold px-3 py-2 rounded-lg flex gap-1 items-center">
                          <X size={14} /> Reject with reason
                        </button>
                      )}
                      <button disabled={busy || idx <= 0} onClick={() => updateVideo(v, { status: STAGES[idx - 1] })} className="bg-white/10 text-xs font-bold px-3 py-2 rounded-lg">
                        ← Back
                      </button>
                      <Link
                        to={`/dataset-store/os05?task=${encodeURIComponent(v.taskId)}&video=${encodeURIComponent(v.recordId)}&contributor=${encodeURIComponent(v.contributorCode || v.contributorId)}`}
                        className="bg-white/10 text-xs font-bold px-3 py-2 rounded-lg"
                      >
                        Open Studio
                      </Link>
                      <Link to={`/dataset-store/os06?video=${encodeURIComponent(v.videoId)}`} className="bg-white/10 text-xs font-bold px-3 py-2 rounded-lg">
                        Open QA
                      </Link>
                      <Link to={`/dataset-store/os07?video=${encodeURIComponent(v.videoId)}`} className="bg-white/10 text-xs font-bold px-3 py-2 rounded-lg">
                        Open Packaging
                      </Link>
                    </div>
                    {rejectFor === v.videoId && (
                      <div className="mt-3 space-y-2">
                        <label className="mono text-xs text-white/60">REJECT REASON — BECOMES CONTRIBUTOR TO-DO</label>
                        <input value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
                        <div className="flex gap-2">
                          <button onClick={() => doReject(v)} className="bg-red-500 text-white text-xs font-bold px-3 py-2 rounded-lg">
                            Confirm reject → Capturing
                          </button>
                          <button onClick={() => setRejectFor('')} className="bg-white/10 text-xs px-3 py-2 rounded-lg">
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
            {filteredVideos.length === 0 && <p className="text-white/60 text-sm mt-4">No videos match. Load demo data or change filters.</p>}
          </>
        )}

        {tab === 'admin' && (
          <>
            <h2 className="font-head text-[clamp(1.35rem,2.6vw,1.85rem)]">Admin Command</h2>
            <div className="grid sm:grid-cols-3 gap-3 mt-5">
              <button onClick={rerunMatching} className="glass card p-5 text-left hover:border-[#FFE600]/60">
                <RefreshCw />
                <p className="font-bold mt-2">Re-run matching</p>
                <p className="text-sm text-white/60">Re-evaluate all 7 filters against current specs.</p>
              </button>
              <button onClick={() => setTab('matching')} className="glass card p-5 text-left hover:border-[#FFE600]/60">
                <SlidersHorizontal />
                <p className="font-bold mt-2">Adjust spec</p>
                <p className="text-sm text-white/60">Change QA, mount, country and see the pool update.</p>
              </button>
              <button onClick={() => setTab('pipeline')} className="glass card p-5 text-left hover:border-[#FFE600]/60">
                <Zap />
                <p className="font-bold mt-2">Unblock</p>
                <p className="text-sm text-white/60">Open stuck videos in Buyer QA and Pipeline.</p>
              </button>
            </div>
            <div className="grid lg:grid-cols-2 gap-4 mt-4">
              <div className="glass card p-5">
                <h3 className="font-bold">Review queue — Buyer QA</h3>
                {videos.filter((v) => v.status === 'Buyer QA').map((v) => (
                  <div key={v.videoId} className="card-inner flex flex-wrap justify-between gap-2 p-3 mt-2">
                    <span className="text-sm">
                      {v.videoId} · {v.contributorIdAnonymised} · QA {v.qaScore}
                    </span>
                    <span className="flex gap-2">
                      <button onClick={() => updateVideo(v, { status: 'Packaged', buyerDecision: 'Accepted' })} className="text-xs bg-[#8FFF4A] text-black font-bold px-3 py-1.5 rounded-lg">
                        Approve
                      </button>
                      <button
                        onClick={() => {
                          setRejectReason('Hands not visible at 01:23');
                          setTab('pipeline');
                          setRejectFor(v.videoId);
                        }}
                        className="text-xs bg-white/10 px-3 py-1.5 rounded-lg"
                      >
                        Reject with reason
                      </button>
                    </span>
                  </div>
                ))}
                {videos.filter((v) => v.status === 'Buyer QA').length === 0 && <p className="text-sm text-white/60 mt-2">No videos in Buyer QA.</p>}
              </div>
              <div className="glass card p-5">
                <h3 className="font-bold">Stuck videos & bottlenecks</h3>
                <p className="text-sm text-white/70 mt-2">
                  • Jollof: {eligible.length} eligible vs {effectiveBrief?.needContributors} needed — widen countries or lower QA.
                </p>
                <p className="text-sm text-white/70">• {videos.filter((v) => v.status === 'Capturing').length} videos in Capturing — check To-Dos from rejections.</p>
                <p className="text-sm text-white/70">
                  • {inQA} videos in QA — {videos.filter((v) => v.status === 'Buyer QA').length} need buyer review.
                </p>
              </div>
            </div>
            <div className="glass card p-5 mt-4">
              <h3 className="font-bold">All requests</h3>
              {briefs.map((b) => (
                <p key={b.id} className="card-inner text-sm p-3 mt-2 flex justify-between gap-2">
                  <span>{b.taskName}</span>
                  <span className="text-white/50">
                    {b.needVideos} videos · {b.payPerVideo} MFC eligible · QA {b.qaMin}
                  </span>
                </p>
              ))}
            </div>
          </>
        )}

        <section className="mt-8">
          <button onClick={() => setShowSchema(!showSchema)} className="w-full glass card p-4 flex justify-between items-center text-left">
            <span className="font-bold flex gap-2 items-center">
              <Database size={18} /> Schema — one database, two views {showSchema ? <ChevronUp /> : <ChevronDown />}
            </span>
            <span className="mono text-xs text-white/50">task_briefs · contributors · pipeline_videos</span>
          </button>
          {showSchema && (
            <div className="glass card p-5 mt-2 overflow-x-auto">
              <pre className="mono text-[12px] leading-relaxed text-white/80 [overflow-wrap:anywhere]">{`TaskBrief { id, taskName, skill, techSpec { resolution, fps, codec, mount, angle }, steps[], mustShow[], mustNotShow[], environment, countries[], levelMin, qaMin, needVideos, needContributors, payPerVideo, deadline, licence }
ContributorTag { contributorId, skills[], environments[], equipment { chestMount, headMount, maxResolution, maxFps, stabilisation }, legal { licenceVersion, workplacePermission, ageVerified }, quality { practicalQA, trainingPassed, last10Avg }, availability { hoursPerWeek, countries, travel }, level }
PipelineVideo { videoId, taskId, contributorIdAnonymised, status, qaScore, buyerDecision, rejectReason, version }`}</pre>
              <p className="text-xs text-white/50 mt-3">Saved in Supabase collections os04_task_briefs, os04_contributors, os04_pipeline_videos. Buyer never sees legalName.</p>
            </div>
          )}
        </section>
        <p className="mt-8 text-center text-xs text-[#8E86AD]">
          OS 04 task floor · one record, two views. Eligible credits only — spend-only, no cash-out.
        </p>
      </main>
    </div>
  );
}
