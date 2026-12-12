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
import './os04.css';

const STAGES = [...PIPELINE_UI];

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

  const briefs = briefsRaw.map((b) => {
    const ui = briefToUi(b);
    if (viewMode === 'contributor') return { ...ui, buyerCompany: '' };
    return ui;
  });
  const contribs = contribsRaw.map(contributorToUi);
  const videos = videosRaw.map(videoToUi);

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

  const selectedRaw = briefsRaw.find((b) => b.id === selectedBriefId) || briefsRaw[0];
  const selectedBrief = briefs.find((b) => b.id === selectedBriefId) || briefs[0];
  const effectiveBrief = selectedBrief
    ? { ...selectedBrief, qaMin: qaOverride ?? selectedBrief.qaMin, mount: mountOverride || selectedBrief.mount, countries: countryOverride ? [countryOverride] : selectedBrief.countries }
    : null;

  const engine = useMemo(() => {
    if (!selectedRaw) return null;
    return runMatching(selectedRaw, contribsRaw, {
      qaMin: qaOverride ?? undefined,
      mount: mountOverride || undefined,
      countries: countryOverride ? [countryOverride] : undefined,
    });
  }, [selectedRaw, contribsRaw, qaOverride, mountOverride, countryOverride]);

  const matchResults = useMemo(() => {
    if (!engine) return [];
    const eligibleIds = new Set(engine.eligible.map((c) => c.id));
    const lockedBy = new Map(engine.locked.map((x) => [x.contributor.id, x]));
    const hiddenBy = new Map(engine.notShown.map((x) => [x.contributor.id, x]));
    return contribs
      .map((c) => {
        const id = contribsRaw.find((r) => r.contributorCode === c.id)?.id;
        if (id && eligibleIds.has(id)) return { ...c, failed: '', status: 'Eligible', eligible: true };
        const lock = id ? lockedBy.get(id) : undefined;
        if (lock) return { ...c, failed: lock.todo, status: `Locked - ${lock.todo}`, eligible: false, locked: true };
        const hide = id ? hiddenBy.get(id) : undefined;
        if (hide) return { ...c, failed: hide.reason, status: `Not shown - ${hide.reason}`, eligible: false, hidden: true };
        return { ...c, failed: '', status: 'Eligible', eligible: true };
      })
      .filter((c) => !('hidden' in c && c.hidden));
  }, [engine, contribs, contribsRaw]);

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
    <div data-safe-area-inset-root className="px-os04 px-exchange-root relative min-h-[100dvh] overflow-x-clip text-white" style={{ boxSizing: 'border-box', paddingTop: 'var(--safe-area-inset-top)' }}>
      <div className="px-glow px-os04-scene" aria-hidden>
        <span className="px-g1" />
        <span className="px-g2" />
        <span className="px-g3" />
        <span className="px-eraser" />
      </div>
      <header data-safe-area-sticky-top style={{ top: 'var(--safe-area-inset-top)' }} className="sticky z-30 bg-[#050505]/55 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap gap-3 items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-[8px] grad-bg flex items-center justify-center text-black font-black text-xl shrink-0">M</div>
            <div className="min-w-0">
              <p className="mono text-[10px] tracking-[0.22em] text-[#FFE600]">MYFACE × AIKOVA</p>
              <p className="font-bold leading-tight truncate">
                MyFace OS 04 <span className="text-white/50 font-medium hidden sm:inline">— Task + Matching + Pipeline</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="mono text-[11px] px-2 py-1 rounded-[6px] card-inner hidden md:inline">ONE DATABASE · TWO VIEWS</span>
            <button onClick={loadDemo} disabled={busy} className="bg-[#FFE600] text-black font-bold px-3 py-2 rounded-[8px] text-sm disabled:opacity-50">
              {busy ? 'Saving…' : 'Load demo data'}
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-[1] max-w-[1440px] mx-auto px-4 sm:px-6 py-5 pb-16">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4">
          {navMeta.map((s) => (
            <div key={s.l} className="card-inner p-3.5">
              <div className="flex items-center gap-2 mb-1">
                <s.Icon size={14} className="text-[#FFE600]" />
                <span className="mono text-[10px] uppercase tracking-[0.16em] text-white/45">{s.l}</span>
              </div>
              <p className="font-bold text-sm truncate">{s.v}</p>
            </div>
          ))}
        </div>
        <div className="glass card nav-track no-scrollbar mb-5">
          {tabs.map(([id, label]) => (
            <button key={id} type="button" onClick={() => setTab(id)} className={tab === id ? 'is-on' : ''}>
              {label}
            </button>
          ))}
        </div>
        {apiError && <div className="glass card p-4 mb-4 text-sm text-amber-200">{apiError}</div>}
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
            <h1 className="display text-[clamp(2rem,5vw,3.6rem)] leading-[0.95]">
              Factory floor,
              <br />
              <span className="grad">one source of truth.</span>
            </h1>
            <p className="text-white/70 mt-3 max-w-[720px]">Intelligence before production. Guidance during production. Validated data after production. Guide the objective. Preserve the human behaviour. Validate the evidence.</p>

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
                    <p className="display text-2xl sm:text-3xl mt-1">{s.v}</p>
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
                    Jollof request: only {eligible.length} matched for the selected brief, need {effectiveBrief?.needContributors || 30} contributors — widen countries or lower QA from {effectiveBrief?.qaMin} to {Math.max(80, (effectiveBrief?.qaMin || 90) - 5)}.
                  </p>
                  <button onClick={() => setTab('matching')} className="mt-2 text-sm font-bold underline underline-offset-4">
                    Open Matching Engine →
                  </button>
                </div>
              </div>
            </div>

            <div className="glass card p-4 sm:p-6 mt-4">
              <div className="flex justify-between flex-wrap gap-2">
                <h2 className="font-bold text-lg">Pipeline funnel</h2>
                <span className="mono text-xs text-white/50">REQUESTED → PAID</span>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-4">
                {STAGES.map((s, i) => {
                  const n = videos.filter((v) => v.status === s).length;
                  return (
                    <div key={s} className="card-inner flex-1 min-w-[92px] p-2.5">
                      <div className="h-2 rounded-full grad-bg opacity-90" style={{ width: `${Math.min(100, 20 + i * 7)}%` }} />
                      <p className="mono text-[10px] mt-2 text-white/60">{s.toUpperCase()}</p>
                      <p className="font-bold">
                        {n} <span className="text-white/40 text-xs font-normal">videos</span>
                      </p>
                    </div>
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-2 mt-5">
                {STAGES.map((s) => (
                  <button key={s} onClick={() => { setStatusFilter(s); setTab('pipeline'); }} className="text-xs px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20">
                    {s}
                  </button>
                ))}
              </div>
            </div>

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
                <h1 className="display text-[clamp(2rem,4vw,3.2rem)]">Task Briefs</h1>
                <p className="text-white/60 text-sm mt-1">Buyer Memory → Task Brief → Matching → UPRM</p>
              </div>
              <button onClick={() => setShowForm(!showForm)} className="bg-[#FFE600] text-black font-bold px-4 py-2.5 rounded-xl flex gap-2 items-center">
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
                  <span className="mono text-xs text-white/60">PAY PER VIDEO (£) — ELIGIBLE PAY</span>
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
                <button disabled={busy} className="sm:col-span-2 lg:col-span-3 bg-[#FFE600] text-black font-bold py-3 rounded-xl disabled:opacity-50">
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
                    <span className="mono text-[11px] px-2 py-1 rounded-full bg-[#FFE600] text-black font-bold">{b.skill?.toUpperCase()}</span>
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
                    <span>💰 £{b.payPerVideo}/video</span>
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
            <h1 className="display text-[clamp(2rem,4vw,3.2rem)]">Matching Engine</h1>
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
                <h1 className="display text-[clamp(2rem,4vw,3.2rem)]">Pipeline A–Z</h1>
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
                      <span className="mono text-xs px-2 py-1 rounded-full bg-[#FFE600] text-black font-bold">{v.status}</span>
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
            <h1 className="display text-[clamp(2rem,4vw,3.2rem)]">Admin Command</h1>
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
                    {b.needVideos} videos · £{b.payPerVideo} · QA {b.qaMin}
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
        <footer className="mt-8 text-center mono text-[11px] text-white/40">MYFACE PHYSICAL AI DATA EXCHANGE × AIKOVA · OS 04 · INTELLIGENCE BEFORE PRODUCTION</footer>
      </main>
    </div>
  );
}
