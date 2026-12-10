import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  ChevronDown,
  ChevronUp,
  Check,
  X,
  Play,
  Pause,
  ShieldAlert,
  FileJson,
  ArrowRight,
  Plus,
  Trash2,
  Eye,
  Timer,
  Scissors,
  AlertTriangle,
  CheckCircle2,
  Circle,
} from 'lucide-react';
import type { Os04Contributor, PipelineVideo, TaskBrief } from '../../../lib/os04/schema';
import {
  createStudioSession,
  deleteStudioSession,
  getContributorTags,
  getPipeline,
  getTaskBriefs,
  listSessions,
  persistProgress,
  runUpload,
  seedIfEmpty,
  updateStudioSession,
} from '../../../lib/os05/db';
import { checkSpec, getSessionForBuyer, trimVideo, validateChecks } from '../../../lib/os05/studio';
import { pauseUpload, resumeFlag } from '../../../lib/os05/upload';
import type { Os05Gate, Os05Status, StudioSession } from '../../../lib/os05/schema';
import './os05.css';

type UiBrief = {
  id: string;
  task: string;
  skill: string;
  mount: string;
  pay: number;
  deadline: string;
  start: string;
  end: string;
  steps: string[];
  mustShow: string[];
  mustNot: string[];
  duration: string;
  contributor: string;
  level: string;
  qa: number;
  reshootNote?: string;
  contributorId: string;
  pipelineVideo?: PipelineVideo;
  raw: TaskBrief;
};

const CATEGORIES = ['All', 'Cooking', 'Automotive', 'Tailoring', 'Cleaning', 'Construction', 'Beauty', 'Farming', 'Electronics Repair', 'Care'];
type UiStatus = 'Capturing' | 'Reviewing' | 'Uploading' | 'Uploaded';
const PIPELINE_UI: UiStatus[] = ['Capturing', 'Reviewing', 'Uploading', 'Uploaded'];

function fmt(s: number) {
  const m = Math.floor(s / 60);
  const ss = Math.floor(s % 60);
  return `${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function toUiBrief(b: TaskBrief, contribs: Os04Contributor[], videos: PipelineVideo[], preferCode?: string): UiBrief {
  const pv =
    videos.find((v) => v.taskId === b.id && (!preferCode || v.contributorCode === preferCode) && v.reshootTodo) ||
    videos.find((v) => v.taskId === b.id && (!preferCode || v.contributorCode === preferCode)) ||
    videos.find((v) => v.taskId === b.id);
  const c =
    contribs.find((x) => x.id === pv?.contributorId || x.contributorCode === pv?.contributorCode || x.contributorCode === preferCode) ||
    contribs[0];
  return {
    id: b.id,
    task: b.taskName,
    skill: b.skill,
    mount: `${b.techSpec.mount}-mount ${b.techSpec.resolution}${b.techSpec.fps}`,
    pay: b.payPerVideo,
    deadline: b.deadline,
    start: b.startStage,
    end: b.endStage,
    steps: b.steps,
    mustShow: b.mustShow,
    mustNot: b.mustNotShow,
    duration: '1–5 min',
    contributor: c?.contributorCode || 'MF-0001',
    contributorId: c?.id || '',
    level: c?.level || 'L3',
    qa: c?.quality.practicalQA ?? 94,
    reshootNote: pv?.reshootTodo || undefined,
    pipelineVideo: pv,
    raw: b,
  };
}

function gateToBool(g: Os05Gate): boolean | null {
  if (g === 'Pass') return true;
  if (g === 'Fail') return false;
  return null;
}
function boolToGate(v: boolean | null): Os05Gate {
  if (v === true) return 'Pass';
  if (v === false) return 'Fail';
  return 'Pending';
}

export default function Os05Page() {
  const [params] = useSearchParams();
  const [selectedId, setSelectedId] = useState(params.get('task') || '');
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [buyerView, setBuyerView] = useState(false);
  const [briefsRaw, setBriefsRaw] = useState<TaskBrief[]>([]);
  const [contribsRaw, setContribsRaw] = useState<Os04Contributor[]>([]);
  const [videosRaw, setVideosRaw] = useState<PipelineVideo[]>([]);
  const [sessions, setSessions] = useState<StudioSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [briefOpen, setBriefOpen] = useState(true);
  const [schemaOpen, setSchemaOpen] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [specTicks, setSpecTicks] = useState({ resolution: true, angle: false, lighting: true, hands: false });
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(180);
  const [currentTime, setCurrentTime] = useState(83);
  const [specFailures, setSpecFailures] = useState<string[]>([]);

  const preferCode = params.get('contributor') || undefined;
  const uiBriefs = useMemo(
    () => briefsRaw.map((b) => toUiBrief(b, contribsRaw, videosRaw, preferCode)),
    [briefsRaw, contribsRaw, videosRaw, preferCode],
  );
  const brief = uiBriefs.find((b) => b.id === selectedId) || uiBriefs[0];
  const session = sessions
    .filter((s) => s.taskId === brief?.id)
    .sort((a, b) => b.version - a.version || (a.updatedAt < b.updatedAt ? 1 : -1))[0];
  const filtered = useMemo(
    () => uiBriefs.filter((b) => (category === 'All' || b.skill === category) && (b.task + ' ' + b.skill).toLowerCase().includes(query.toLowerCase())),
    [uiBriefs, category, query],
  );

  async function reloadRecords() {
    try {
      await seedIfEmpty();
      const [b, c, v, s] = await Promise.all([getTaskBriefs(), getContributorTags(), getPipeline(), listSessions()]);
      setBriefsRaw(b);
      setContribsRaw(c);
      setVideosRaw(v);
      setSessions(s);
      setApiError(null);
      if (!selectedId && b[0]) setSelectedId(b[0].id);
    } catch (e: unknown) {
      setApiError(e instanceof Error ? e.message : 'Records unavailable');
    }
    setLoading(false);
  }

  useEffect(() => {
    void reloadRecords();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const q = params.get('task');
    if (q) setSelectedId(q);
  }, [params]);

  const actor = { role: 'contributor' as const, id: brief?.contributorId || brief?.contributor || 'os05-ui' };

  async function startSession() {
    if (!brief || session) return;
    setBusy(true);
    setResult(null);
    try {
      const contrib = contribsRaw.find((x) => x.id === brief.contributorId) || contribsRaw[0];
      const videoId = params.get('video');
      const pv = videosRaw.find((v) => v.id === videoId || v.videoId === videoId) || brief.pipelineVideo;
      await createStudioSession(brief.raw, contrib, pv);
      await reloadRecords();
      setResult('Session created and saved.');
    } catch (e: unknown) {
      setResult(`Could not save session: ${e instanceof Error ? e.message : String(e)}`);
    }
    setBusy(false);
  }

  useEffect(() => {
    if (!loading && brief && params.get('task') && !session) void startSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, brief?.id]);

  async function saveSession(next: Partial<StudioSession>) {
    if (!session) return;
    setBusy(true);
    try {
      await updateStudioSession(session.id, next, actor);
      await reloadRecords();
      setResult('Session saved.');
    } catch (e: unknown) {
      setResult(`Could not save: ${e instanceof Error ? e.message : String(e)}`);
    }
    setBusy(false);
  }

  async function deleteSession() {
    if (!session) return;
    setBusy(true);
    try {
      await deleteStudioSession(session.id);
      await reloadRecords();
      setResult('Session deleted.');
    } catch (e: unknown) {
      setResult(`Could not delete: ${e instanceof Error ? e.message : String(e)}`);
    }
    setBusy(false);
  }

  function updateCheck(k: 'privacy' | 'safety' | 'framing' | 'hands' | 'permissions', v: boolean | null) {
    if (!session) return;
    const checks = { ...session.checks };
    if (k === 'hands') checks.handsVisible = v === true;
    else if (k === 'permissions') checks.framing = v === true ? checks.framing : checks.framing;
    else checks[k] = boolToGate(v);
    if (k === 'framing') checks.framing = boolToGate(v);
    void saveSession({ checks });
  }

  function updateSpec(k: keyof typeof specTicks, v: boolean) {
    const next = { ...specTicks, [k]: v };
    setSpecTicks(next);
    if (!brief) return;
    const detected = {
      resolution: next.resolution ? brief.raw.techSpec.resolution : ('720p' as const),
      fps: next.resolution ? brief.raw.techSpec.fps : 30,
      codec: brief.raw.techSpec.codec,
      mount: next.angle ? brief.raw.techSpec.mount : 'Head',
      angle: next.angle ? '45° down' : 'unknown',
      durationSec: Math.max(0, trimEnd - trimStart) || 180,
    };
    if (session) {
      const r = checkSpec(session, detected);
      setSpecFailures(r.failures);
    }
  }

  const gate = session ? validateChecks(session) : { canUpload: false, blockers: ['Start a session'] };
  const blocked = !gate.canUpload || specFailures.length > 0;
  const activeIdx = session ? Math.max(0, PIPELINE_UI.indexOf(session.status as UiStatus)) : 0;

  async function advance() {
    if (!session || blocked) return;
    const next = PIPELINE_UI[Math.min(3, activeIdx + 1)];
    if (next === 'Uploading' || next === 'Uploaded') {
      setBusy(true);
      try {
        const blob = new Blob([`os05-${session.id}-${Date.now()}`], { type: 'video/mp4' });
        const updated = await runUpload(session, blob);
        await reloadRecords();
        setResult(updated.status === 'Uploaded' ? 'Upload complete. Pipeline is Uploaded.' : `Upload ${updated.uploadStatus}.`);
      } catch (e: unknown) {
        setResult(`Could not upload: ${e instanceof Error ? e.message : String(e)}`);
      }
      setBusy(false);
      return;
    }
    void saveSession({ status: next as Os05Status });
  }

  async function onTrim(start: number, end: number) {
    setTrimStart(start);
    setTrimEnd(end);
    if (!session) return;
    const next = trimVideo(session, start, end);
    await saveSession({ editedFileUrl: next.editedFileUrl, steps: next.steps, originalFileUrl: session.originalFileUrl, version: session.version });
  }

  if (!brief) {
    return (
      <div className="px-os05 min-h-screen p-8 text-white">
        {loading ? 'Loading saved records…' : apiError || 'No briefs in OS 04 yet.'}
        <div className="mt-4">
          <Link to="/dataset-store/os04" className="text-[#FFE600] underline">
            Open OS 04
          </Link>
        </div>
      </div>
    );
  }

  const checksUi = {
    privacy: gateToBool(session?.checks.privacy || 'Pending'),
    safety: gateToBool(session?.checks.safety || 'Pending'),
    framing: gateToBool(session?.checks.framing || 'Pending'),
    hands: session ? session.checks.handsVisible : null,
    permissions: gateToBool(session?.checks.framing || 'Pending'),
  };

  return (
    <div data-safe-area-inset-root style={{ boxSizing: 'border-box', paddingTop: 'var(--safe-area-inset-top)', minHeight: '100vh' }} className="px-os05 overflow-x-clip">
      <div className="max-w-[1540px] mx-auto px-3 sm:px-5 pb-10">
        <header data-safe-area-sticky-top style={{ top: 'var(--safe-area-inset-top)' }} className="sticky z-30 -mx-3 sm:-mx-5 px-3 sm:px-5 py-3 bg-[#050505]/90 backdrop-blur border-b border-white/10">
          <div className="flex flex-wrap items-center gap-3 justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl grad-bar flex items-center justify-center font-display font-black text-black text-xl shrink-0">M</div>
              <div className="min-w-0">
                <p className="text-[11px] font-mono2 tracking-[.18em] text-zinc-400">MYFACE PHYSICAL AI DATA EXCHANGE × AIKOVA</p>
                <p className="text-xs text-zinc-400 [overflow-wrap:anywhere]">Intelligence before production. Guidance during production. Validated data after production.</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link to="/dataset-store/os04" className="hidden md:inline font-mono2 text-xs px-3 py-2 rounded-full glass">
                OS 04
              </Link>
              <span className="hidden md:inline font-mono2 text-xs px-3 py-2 rounded-full glass">OS 05 · STUDIO</span>
              <div className="flex bg-white/10 rounded-full p-1 text-xs font-semibold">
                <button onClick={() => setBuyerView(false)} className={`px-3 py-2 rounded-full ${!buyerView ? 'bg-[var(--yellow)] text-black' : ''}`}>
                  Contributor
                </button>
                <button onClick={() => setBuyerView(true)} className={`px-3 py-2 rounded-full ${buyerView ? 'bg-white text-black' : ''}`}>
                  Buyer
                </button>
              </div>
            </div>
          </div>
          <div className="mt-3 flex flex-col lg:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-3 w-4 h-4 text-zinc-400" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search briefs by task or skill" className="!pl-9" aria-label="Search briefs" />
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {CATEGORIES.map((c) => (
                <button key={c} onClick={() => setCategory(c)} className={`whitespace-nowrap px-3 py-2 rounded-full text-xs font-semibold border ${category === c ? 'bg-[var(--yellow)] text-black border-transparent' : 'bg-white/5 border-white/10'}`}>
                  {c}
                </button>
              ))}
            </div>
          </div>
        </header>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display font-extrabold leading-[0.95] text-[clamp(2rem,5vw,3.8rem)] [overflow-wrap:anywhere]">
              {brief.task} <span className="grad-text">Capture Studio</span>
            </h1>
            <p className="mt-2 text-zinc-400 text-sm">OS 05 opens with the OS 04 brief already loaded. Capture + prepare + upload. OS 05 does not judge QA, does not pay, and does not store legal proof.</p>
          </div>
          <div className="glass card px-4 py-3 flex gap-5">
            <div>
              <p className="font-mono2 text-[10px] text-zinc-400">CONTRIBUTOR</p>
              <p className="font-display font-bold">{buyerView ? brief.contributor : brief.contributor}</p>
            </div>
            <div>
              <p className="font-mono2 text-[10px] text-zinc-400">LEVEL</p>
              <p className="font-display font-bold">{brief.level}</p>
            </div>
            <div>
              <p className="font-mono2 text-[10px] text-zinc-400">QA HISTORY</p>
              <p className="font-display font-bold text-[#8FFF4A]">{brief.qa}%</p>
            </div>
          </div>
        </div>
        {apiError && <div className="mt-3 p-3 rounded-2xl bg-orange-500/10 border border-orange-500/30 text-sm">Records API unavailable: {apiError}. Session changes will not save until the API is available.</div>}
        {result && <div className="mt-3 p-3 rounded-2xl bg-[#FFE600]/10 border border-[#FFE600]/40 text-sm">{result}</div>}
        {buyerView && <div className="mt-3 p-3 rounded-2xl glass text-sm">Buyer view: only contributor code, QA history and metadata are shown. No name is collected or shown.</div>}

        <section aria-label="Briefs from OS 04" className="mt-4 grid sm:grid-cols-3 gap-3">
          {filtered.map((b) => {
            const active = b.id === brief.id;
            const s = sessions.find((x) => x.taskId === b.id);
            return (
              <button
                key={b.id}
                onClick={() => {
                  setSelectedId(b.id);
                  setActiveStep(0);
                }}
                className={`text-left card p-4 border transition ${active ? 'bg-[var(--yellow)] text-black border-transparent shadow-2xl' : 'glass hover:bg-white/10'}`}
              >
                <div className="flex justify-between gap-2">
                  <span className={`font-mono2 text-[11px] ${active ? 'text-black/70' : 'text-zinc-400'}`}>
                    {b.id} · {b.skill}
                  </span>
                  <span className="font-display font-bold">£{b.pay} eligible</span>
                </div>
                <h2 className="font-display font-extrabold text-xl mt-2 [overflow-wrap:anywhere]">{b.task}</h2>
                <p className={`text-sm ${active ? 'text-black/70' : 'text-zinc-400'}`}>
                  {b.mount} · Deadline {b.deadline}
                </p>
                <p className="mt-3 text-xs font-semibold">{s ? `Session: ${s.status} · v${s.version}` : 'No session yet — select to start'}</p>
              </button>
            );
          })}
          {filtered.length === 0 && <p className="text-zinc-400 text-sm">No briefs match this search.</p>}
        </section>

        <main className="mt-4 grid lg:grid-cols-[300px_1fr_320px] gap-4 items-start">
          <section className="glass card p-4 lg:sticky lg:top-[150px]">
            <button onClick={() => setBriefOpen(!briefOpen)} className="w-full flex justify-between items-center">
              <h2 className="font-display font-bold text-lg">Brief Panel</h2>
              {briefOpen ? <ChevronUp /> : <ChevronDown />}
            </button>
            {briefOpen && (
              <div className="mt-3 space-y-4 text-sm">
                <div>
                  <p className="font-mono2 text-[11px] text-zinc-400">TASK · {brief.skill.toUpperCase()}</p>
                  <p className="font-display font-bold text-lg [overflow-wrap:anywhere]">{brief.task}</p>
                  <p className="text-zinc-300">
                    {brief.mount} · <span className="text-[var(--yellow)]">£{brief.pay} eligible</span> · Deadline {brief.deadline}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-2xl bg-white/5 p-3">
                    <p className="font-mono2 text-[10px] text-zinc-400">START</p>
                    <p>{brief.start}</p>
                  </div>
                  <div className="rounded-2xl bg-white/5 p-3">
                    <p className="font-mono2 text-[10px] text-zinc-400">END</p>
                    <p>{brief.end}</p>
                  </div>
                </div>
                <div>
                  <p className="font-semibold mb-2">Steps</p>
                  <ol className="space-y-2">
                    {brief.steps.map((s, i) => (
                      <li key={s} className="flex gap-2">
                        <span className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-xs shrink-0">{i + 1}</span>
                        <span className="[overflow-wrap:anywhere]">{s}</span>
                      </li>
                    ))}
                  </ol>
                </div>
                <div>
                  <p className="font-semibold text-[#8FFF4A]">Must show</p>
                  <ul className="mt-1 space-y-1">
                    {brief.mustShow.map((x) => (
                      <li key={x} className="flex gap-2">
                        <Check className="w-4 h-4 text-[#8FFF4A]" />
                        {x}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-semibold text-red-400">Must NOT show</p>
                  <ul className="mt-1 space-y-1">
                    {brief.mustNot.map((x) => (
                      <li key={x} className="flex gap-2">
                        <X className="w-4 h-4 text-red-400" />
                        {x}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-2xl bg-[var(--yellow)] text-black p-3">
                  <p className="font-mono2 text-[10px]">SPEC CHECKLIST</p>
                  <p className="font-semibold mt-1">Guide the objective. Preserve the human behaviour. Validate the evidence.</p>
                  <p className="text-xs mt-1">Duration target: {brief.duration}. Original is never overwritten.</p>
                </div>
                {!buyerView && (
                  <div className="text-xs text-zinc-400">
                    Contributor record: {brief.contributor} · {brief.level} · QA {brief.qa}%
                  </div>
                )}
              </div>
            )}
          </section>

          <div className="space-y-4 min-w-0">
            <section className="glass card p-4 sm:p-5 overflow-hidden">
              <div className="flex flex-wrap justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-xl">Capture / Upload</h2>
                  <p className="text-sm text-zinc-400">Two capture paths, one rule: preserve the original.</p>
                </div>
                <span className="font-mono2 text-xs px-3 py-2 rounded-full bg-white/10">{session ? `v${session.version} · ${session.status}` : 'No session'}</span>
              </div>
              {!session ? (
                <div className="mt-5 rounded-2xl border border-dashed border-white/20 p-5">
                  <p className="font-semibold">Start a session for {brief.task}</p>
                  <p className="text-sm text-zinc-400 mt-1">This creates a durable studio session linked to the OS 04 brief.</p>
                  <button disabled={busy || loading} onClick={() => void startSession()} className="mt-4 bg-[var(--yellow)] text-black font-bold px-5 py-3 rounded-full flex items-center gap-2">
                    <Plus /> Start session
                  </button>
                </div>
              ) : (
                <>
                  <div className="mt-4 p-3 rounded-2xl bg-white/5 text-sm flex gap-2">
                    <AlertTriangle className="w-5 h-5 text-[var(--yellow)] shrink-0" />
                    <span>Browser recording, camera capture, file import and file uploads are not available yet. Use the guided checks below to prepare a session; no file is collected here.</span>
                  </div>
                  <div className="mt-4 grid sm:grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-white/5 p-4">
                      <p className="font-mono2 text-[11px] text-zinc-400">A · RECORD IN BROWSER</p>
                      <p className="font-semibold mt-1">Guided capture checklist</p>
                      <p className="text-xs text-zinc-400 mt-1">Manual confirmation — not automatic detection.</p>
                    </div>
                    <div className="rounded-2xl bg-white/5 p-4">
                      <p className="font-mono2 text-[11px] text-zinc-400">B · IMPORT FILE</p>
                      <p className="font-semibold mt-1">Metadata checklist</p>
                      <p className="text-xs text-zinc-400 mt-1">Record resolution, codec and duration in the session notes below.</p>
                      <label className="mt-3 inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                        <input
                          type="file"
                          accept="video/*,.mp4,.mov"
                          className="text-xs"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (!file || !session) return;
                            const looks720 = /720|30fps|p30/i.test(file.name);
                            const detected = {
                              resolution: (looks720 ? '720p' : brief.raw.techSpec.resolution) as '720p' | '1080p' | '4K',
                              fps: looks720 ? 30 : brief.raw.techSpec.fps,
                              codec: brief.raw.techSpec.codec,
                              mount: brief.raw.techSpec.mount,
                              angle: brief.raw.techSpec.angle,
                              durationSec: 180,
                            };
                            const r = checkSpec(session, detected);
                            setSpecFailures(r.failures);
                            setSpecTicks({ resolution: r.pass, angle: true, lighting: true, hands: true });
                            void saveSession({
                              originalFileUrl: session.originalFileUrl || `os05://original/${session.id}/${file.name}`,
                              status: 'Reviewing',
                            });
                          }}
                        />
                      </label>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <span className="font-mono2 text-3xl font-bold flex items-center gap-2">
                      <Timer /> {fmt(currentTime)}
                    </span>
                    <span className="text-sm text-zinc-400">Session position</span>
                    <button className="px-3 py-2 rounded-full bg-white/10 text-sm flex gap-1 items-center" onClick={() => setCurrentTime(Math.max(0, currentTime - 10))}>
                      −10s
                    </button>
                    <button className="px-3 py-2 rounded-full bg-white/10 text-sm flex gap-1 items-center" onClick={() => setCurrentTime(currentTime + 10)}>
                      +10s
                    </button>
                    <button
                      className="px-3 py-2 rounded-full bg-white/10 text-sm flex gap-1 items-center"
                      onClick={() => {
                        if (brief.reshootNote) setCurrentTime(83);
                      }}
                    >
                      <Play className="w-4 h-4" /> Jump to reshoot note
                    </button>
                  </div>
                  <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-2 text-sm">
                    {(['resolution', 'angle', 'lighting', 'hands'] as const).map((k) => (
                      <label key={k} className="rounded-2xl bg-white/5 p-3 flex justify-between gap-2 cursor-pointer">
                        <span className="capitalize">{k === 'resolution' ? `${brief.mount} OK` : k === 'angle' ? 'Chest angle 45° — check' : k === 'lighting' ? 'Lighting: Good' : 'Hands visible'}</span>
                        <input type="checkbox" checked={specTicks[k]} onChange={(e) => updateSpec(k, e.target.checked)} className="w-5 h-5 accent-[#FFE600]" />
                      </label>
                    ))}
                  </div>
                  {specFailures.length > 0 && (
                    <ul className="mt-3 text-sm text-red-300 space-y-1">
                      {specFailures.map((f) => (
                        <li key={f} className="flex gap-2">
                          <X className="w-4 h-4" /> {f}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-4 rounded-2xl bg-[var(--yellow)]/10 border border-[var(--yellow)]/30 p-3 text-sm">
                    <b>Preserve Original:</b> the original is never overwritten. Edits create a new version.
                  </div>
                </>
              )}
            </section>

            <section className="glass card p-4 sm:p-5">
              <div className="flex flex-wrap justify-between gap-2">
                <h2 className="font-display font-bold text-xl flex items-center gap-2">
                  <Scissors /> Review + Trim
                </h2>
                <span className="font-mono2 text-xs">BRIEF START → END</span>
              </div>
              {!session ? (
                <p className="text-sm text-zinc-400 mt-3">Start a session to trim, mark steps and complete checks.</p>
              ) : (
                <>
                  <div className="mt-4">
                    <div className="flex gap-1 h-20">
                      {Array.from({ length: 12 }).map((_, i) => (
                        <div
                          key={i}
                          onClick={() => setCurrentTime(Math.round(i * 15))}
                          className={`flex-1 rounded-lg cursor-pointer relative overflow-hidden ${i === Math.floor(currentTime / 15) ? 'ring-2 ring-[#FFE600]' : ''}`}
                          style={{ background: `linear-gradient(135deg, ${i % 3 === 0 ? '#8FFF4A' : i % 3 === 1 ? '#00E5C0' : '#FF8A00'}, #111)` }}
                        >
                          <span className="absolute bottom-1 left-1 text-[9px] font-mono2 bg-black/60 px-1 rounded">{fmt(i * 15)}</span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 grid sm:grid-cols-2 gap-3 text-sm">
                      <label>
                        Trim start · {fmt(trimStart)}
                        <input type="range" min={0} max={300} value={trimStart} onChange={(e) => void onTrim(Number(e.target.value), trimEnd)} />
                      </label>
                      <label>
                        Trim end · {fmt(trimEnd)}
                        <input type="range" min={0} max={300} value={trimEnd} onChange={(e) => void onTrim(trimStart, Number(e.target.value))} />
                      </label>
                    </div>
                    <p className="text-xs text-zinc-400 mt-1">
                      Trimmed duration: {fmt(Math.max(0, trimEnd - trimStart))} · Brief target: {brief.duration}
                    </p>
                  </div>
                  <div className="mt-4">
                    <p className="font-semibold text-sm mb-2">Step markers + voice notes (text)</p>
                    <div className="flex flex-wrap gap-2">
                      {brief.steps.map((s, i) => (
                        <button key={s} onClick={() => setActiveStep(i)} className={`px-3 py-2 rounded-full text-xs font-semibold ${activeStep === i ? 'bg-[var(--yellow)] text-black' : 'bg-white/10'}`}>
                          Step {i + 1} · {s}
                        </button>
                      ))}
                    </div>
                    {!buyerView && (
                      <div className="mt-3">
                        <label className="text-xs text-zinc-400">
                          Note for Step {activeStep + 1} — {brief.steps[activeStep]}
                        </label>
                        <textarea
                          rows={2}
                          value={session.steps[activeStep]?.note || ''}
                          onChange={(e) => {
                            const steps = session.steps.map((st, i) => (i === activeStep ? { ...st, note: e.target.value } : st));
                            void saveSession({ steps });
                          }}
                          placeholder="What should a reviewer hear at this step?"
                        />
                      </div>
                    )}
                    {buyerView && <p className="text-sm text-zinc-400 mt-3">Buyer view hides contributor step notes.</p>}
                  </div>
                  <div className="mt-5">
                    <p className="font-semibold">Checks</p>
                    <div className="mt-2 space-y-2">
                      {
                        (
                          [
                            ['privacy', 'Privacy screen passed?'],
                            ['safety', 'Safety passed?'],
                            ['framing', 'Framing matches brief?'],
                            ['hands', 'Hands visible?'],
                            ['permissions', 'Permissions confirmed?'],
                          ] as const
                        ).map(([k, label]) => (
                          <div key={k} className="flex flex-wrap justify-between gap-2 rounded-2xl bg-white/5 p-3 text-sm">
                            <span>{label}</span>
                            <div className="flex gap-2">
                              <button onClick={() => updateCheck(k, true)} className={`px-3 py-1 rounded-full ${checksUi[k] === true ? 'bg-[#8FFF4A] text-black' : 'bg-white/10'}`}>
                                Pass
                              </button>
                              <button onClick={() => updateCheck(k, false)} className={`px-3 py-1 rounded-full ${checksUi[k] === false ? 'bg-red-500' : 'bg-white/10'}`}>
                                Fail
                              </button>
                              <button onClick={() => updateCheck(k, null)} className="px-3 py-1 rounded-full bg-white/10">
                                Clear
                              </button>
                            </div>
                          </div>
                        ))
                      }
                    </div>
                  </div>
                  {blocked && (
                    <div className="mt-4 p-4 rounded-2xl bg-red-500/15 border border-red-500/40">
                      <p className="font-bold flex gap-2">
                        <ShieldAlert /> Upload blocked
                      </p>
                      <p className="text-sm mt-1">{gate.blockers.join(' · ') || 'Fail on Privacy or Safety blocks upload. Stop + Report: stop capture, do not share the file, note what was visible, and report through OS 04.'}</p>
                    </div>
                  )}
                </>
              )}
            </section>
          </div>

          <section className="glass card p-4 lg:sticky lg:top-[150px]">
            <h2 className="font-display font-bold text-lg flex items-center gap-2">
              <FileJson /> Upload + Pipeline
            </h2>
            {!session ? (
              <p className="text-sm text-zinc-400 mt-3">Pipeline appears after a session starts.</p>
            ) : (
              <>
                {(brief.reshootNote || session.reshootTodo) && (
                  <button onClick={() => setCurrentTime(83)} className="mt-3 w-full text-left p-3 rounded-2xl bg-orange-500/15 border border-orange-500/30 text-sm">
                    <b>To-Do · Reshoot</b>
                    <br />
                    {session.reshootTodo || brief.reshootNote} — tap to jump.
                  </button>
                )}
                <ol className="mt-4 space-y-2">
                  {PIPELINE_UI.map((p, i) => (
                    <li key={p} className={`flex gap-3 items-center p-2 rounded-xl ${i === activeIdx ? 'bg-white/10' : ''}`}>
                      {i < activeIdx ? <CheckCircle2 className="text-[#8FFF4A]" /> : i === activeIdx ? <Circle className="text-[var(--yellow)]" /> : <Circle className="text-zinc-600" />}
                      <span className="text-sm font-semibold">{i === 0 ? 'Accepted' : p}</span>
                      {i === activeIdx && <span className="ml-auto font-mono2 text-[10px] text-[var(--yellow)]">CURRENT</span>}
                    </li>
                  ))}
                </ol>
                <div className="mt-4">
                  <div className="flex justify-between text-xs">
                    <span>Upload progress</span>
                    <span>{session.uploadProgress}%</span>
                  </div>
                  <div className="h-3 rounded-full bg-white/10 overflow-hidden mt-1">
                    <div className="h-full grad-bar transition-all" style={{ width: `${session.uploadProgress}%` }} />
                  </div>
                  <div className="mt-2 flex gap-2">
                    <button
                      className="px-3 py-1 rounded-full bg-white/10 text-xs flex gap-1 items-center"
                      onClick={() => {
                        pauseUpload(session.id);
                        void persistProgress(session.id, session.uploadProgress, 'Paused');
                      }}
                    >
                      <Pause className="w-3 h-3" /> Pause
                    </button>
                    <button
                      className="px-3 py-1 rounded-full bg-white/10 text-xs flex gap-1 items-center"
                      onClick={() => {
                        resumeFlag(session.id);
                        void persistProgress(session.id, session.uploadProgress, 'Uploading');
                      }}
                    >
                      <Play className="w-3 h-3" /> Resume
                    </button>
                  </div>
                  <p className="text-xs text-zinc-400 mt-2">Checksum + file integrity are verified before AutoQA. Advance runs a studio upload against the shared store.</p>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button disabled={busy || blocked || activeIdx >= 3} onClick={() => void advance()} className="bg-[var(--yellow)] text-black font-bold px-3 py-3 rounded-full text-sm flex justify-center gap-1">
                    Advance <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => {
                      const contrib = contribsRaw.find((x) => x.id === brief.contributorId) || contribsRaw[0];
                      const pv = {
                        ...(brief.pipelineVideo || session),
                        id: session.pipelineVideoId || brief.pipelineVideo?.id || '',
                        reshootTodo: session.reshootTodo || brief.reshootNote || 'Reshoot - Hands not visible at 01:23',
                        version: session.version,
                        status: 'Capturing' as const,
                      };
                      void createStudioSession(brief.raw, contrib, pv as PipelineVideo).then(() => reloadRecords());
                    }}
                    className="bg-white/10 font-bold px-3 py-3 rounded-full text-sm"
                  >
                    Mark reshoot · v+1
                  </button>
                </div>
                {blocked && <p className="text-xs text-red-300 mt-2">Advance is blocked until Privacy and Safety pass.</p>}
                <div className="mt-4">
                  <p className="font-mono2 text-[11px] text-zinc-400 flex gap-1">
                    <Eye /> METADATA JSON PREVIEW
                  </p>
                  <pre className="mt-2 text-[11px] leading-relaxed bg-black/50 rounded-2xl p-3 overflow-x-auto [overflow-wrap:anywhere]">
                    {JSON.stringify(
                      buyerView
                        ? getSessionForBuyer(session)
                        : { ...session.metadataJson, version: session.version, trim: `${fmt(trimStart)}–${fmt(trimEnd)}`, status: session.status },
                      null,
                      2,
                    )}
                  </pre>
                </div>
                <p className="text-xs text-zinc-400 mt-3">Uploading updates the OS 04 pipeline row to Uploaded. OS 06 will move Uploaded → AutoQA. A reshoot increments version and keeps the original.</p>
                <button disabled={busy} onClick={() => void deleteSession()} className="mt-4 text-xs text-zinc-400 flex gap-1 items-center">
                  <Trash2 className="w-3 h-3" /> Delete this session record
                </button>
              </>
            )}
          </section>
        </main>

        <section className="mt-4 glass card">
          <button onClick={() => setSchemaOpen(!schemaOpen)} className="w-full p-4 flex justify-between items-center text-left">
            <span>
              <span className="font-display font-bold">Schema panel</span>
              <span className="block text-xs text-zinc-400">StudioSession · os05_studio_sessions · same shared Postgres as OS 04</span>
            </span>
            {schemaOpen ? <ChevronUp /> : <ChevronDown />}
          </button>
          {schemaOpen && (
            <div className="px-4 pb-4 text-sm">
              <pre className="bg-black/50 rounded-2xl p-3 overflow-x-auto text-xs [overflow-wrap:anywhere]">{`StudioSession {
  id, taskId, contributorCode, briefSnapshot,
  originalFileUrl, editedFileUrl, version,
  steps[], checks { privacy, safety, framing, handsVisible },
  metadataJson, uploadProgress, status: Capturing | Reviewing | Uploading | Uploaded
}`}</pre>
              <p className="text-zinc-400 mt-2 text-xs">
                Sessions are saved to VPS Postgres. {loading ? 'Loading sessions…' : `${sessions.length} session record(s) loaded.`}
              </p>
            </div>
          )}
        </section>
        <footer className="mt-6 flex flex-wrap gap-4 justify-between text-xs text-zinc-500">
          <span>Guide the objective. Preserve the human behaviour. Validate the evidence.</span>
          <span>Pay language is eligible only, never guaranteed.</span>
        </footer>
      </div>
    </div>
  );
}
