import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  Eye,
  Hand,
  Inbox,
  Lock,
  Minus,
  Package,
  Pause,
  Play,
  Route,
  Save,
  Scale,
  Send,
  ShieldCheck,
  Sparkles,
  Sun,
  Truck,
  UserCheck,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import {
  fetchPipelineMy,
  fetchPipelineTimeline,
  pipelineSave,
  type PipelineMyRow,
  type PipelineTimeline,
} from '../../lib/pipeline/api';
import './floating-timeline-pad.css';

function fmt(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

const STAGE_ICONS = [Send, Inbox, UserCheck, Camera, ClipboardCheck, Package, Truck, Wallet, Scale];

type PadMode = 'closed' | 'open' | 'aside';

export default function FloatingTimelinePad({ mfCode }: { mfCode: string }) {
  const nav = useNavigate();
  const [pad, setPad] = useState<PadMode>('closed');
  const [list, setList] = useState<PipelineMyRow[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [timeline, setTimeline] = useState<PipelineTimeline | null>(null);
  const [stageSel, setStageSel] = useState<number | null>(null);
  const [checked, setChecked] = useState<string[]>([]);
  const [saveMsg, setSaveMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  const refreshList = useCallback(async () => {
    if (!mfCode) {
      setList([]);
      setLoading(false);
      return;
    }
    setErr('');
    try {
      const rows = await fetchPipelineMy();
      setList(rows);
      if (rows.length && !selectedId) setSelectedId(rows[0].id);
      if (selectedId && !rows.find((r) => r.id === selectedId) && rows[0]) setSelectedId(rows[0].id);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not load pipelines');
      setList([]);
    } finally {
      setLoading(false);
    }
  }, [mfCode, selectedId]);

  useEffect(() => {
    void refreshList();
  }, [refreshList]);

  useEffect(() => {
    if (!selectedId || pad === 'closed') return;
    let cancelled = false;
    (async () => {
      try {
        const t = await fetchPipelineTimeline(selectedId);
        if (!cancelled) {
          setTimeline(t);
          setChecked([]);
        }
      } catch (e) {
        if (!cancelled) setErr(e instanceof Error ? e.message : 'Could not load timeline');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedId, pad]);

  const count = list.length;
  const pipe = timeline;
  const recSec = pipe?.recorded_seconds ?? 0;
  const targetSec = (pipe?.target_minutes ?? 18) * 60;
  const pct = pipe?.minutes.pct ?? 0;
  const detailStage = stageSel ?? pipe?.stage_index ?? 0;

  async function onSaveLater() {
    if (!pipe) return;
    setSaving(true);
    setSaveMsg('');
    try {
      await pipelineSave(pipe.id, {
        recorded_seconds: recSec,
        paused_at_seconds: recSec,
        paused_label: `Paused at ${fmt(recSec)}`,
        status: pipe.stage_now.includes('capture') ? 'capture_paused' : pipe.stage_now,
        stage: pipe.stage_now,
        done_items: pipe.done,
        left_items: pipe.left_to_do,
        preview_info: pipe.preview_info,
        editing_notes: pipe.editing,
      });
      setSaveMsg('Saved. You can close this pad and continue later from the same place.');
      await refreshList();
      const t = await fetchPipelineTimeline(pipe.id);
      setTimeline(t);
    } catch {
      setSaveMsg('Could not save yet — check connection and tap Save again.');
    } finally {
      setSaving(false);
    }
  }

  function onContinue() {
    if (!pipe?.next_action.enabled || !pipe.next_action.route) return;
    nav(pipe.next_action.route);
    setPad('aside');
  }

  const stageDetail = useMemo(() => {
    if (!pipe) return null;
    return pipe.stages[detailStage] || pipe.stages[pipe.stage_index];
  }, [pipe, detailStage]);

  if (!mfCode) return null;

  return (
    <div className="mf-journey-pad">
      {count === 0 && !loading ? (
        <p className="fixed bottom-6 right-4 z-30 max-w-[min(100vw-2rem,20rem)] rounded-2xl border border-white/15 bg-[#0a2238]/95 px-4 py-3 text-sm text-[#a9c4c9] shadow-lg sm:right-8">
          No task in pipeline yet. Accept a task to start.
        </p>
      ) : null}

      {pad === 'closed' && count > 0 ? (
        <button
          type="button"
          onClick={() => setPad('open')}
          className="rise-in fixed bottom-6 right-4 z-40 flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-full bg-[#14b8a6] py-4 pl-5 pr-6 text-base font-extrabold text-[#04241f] shadow-[0_16px_40px_rgba(0,0,0,0.5)] sm:right-8 sm:text-lg"
        >
          <Route className="h-6 w-6 shrink-0" />
          My Journey
          <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-[#04241f] px-1.5 text-base font-extrabold text-white">
            {count}
          </span>
        </button>
      ) : null}

      {pad === 'aside' && count > 0 ? (
        <button
          type="button"
          onClick={() => setPad('open')}
          aria-label="Reopen My Journey pad"
          className="rise-in fixed right-0 top-1/3 z-40 flex items-center gap-2 rounded-l-2xl bg-[#14b8a6] px-2.5 py-4 font-extrabold text-[#04241f] shadow-[0_16px_40px_rgba(0,0,0,0.5)]"
        >
          <span className="vertical-tab text-base tracking-wide">
            My Journey · {count} in pipeline
          </span>
          <Route className="h-5 w-5" />
        </button>
      ) : null}

      {pad === 'open' ? (
        <div className="fixed inset-0 z-50 overflow-y-auto overflow-x-hidden bg-black/60 px-3 pb-6 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6">
          <div className="mx-auto flex min-h-full w-full max-w-[600px] items-end justify-center sm:items-center sm:justify-end">
            <section
              aria-label="Floating Timeline Pad"
              className="rise-in w-full max-w-[600px] rounded-[26px] border border-[var(--mf-pad-line,#ffffff22)] bg-[#0a2238] text-[#f2f8f7] shadow-[0_30px_80px_rgba(0,0,0,0.6)]"
              style={{ ['--mf-pad-line' as string]: 'rgba(169,196,201,0.22)' }}
            >
              <div className="flex items-start gap-3 p-5 pb-0">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#14b8a6] text-[#04241f]">
                  <Sparkles className="h-6 w-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-xl font-extrabold leading-snug">
                    {pipe?.mica_opener || "Hi, I'm MICA. This is where you stopped."}
                  </h2>
                  <p className="text-base text-[#a9c4c9]">One step at a time. No rush.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPad('aside')}
                  className="flex shrink-0 items-center gap-1 rounded-full border border-white/20 px-3 py-2 text-sm font-bold"
                >
                  <Minus className="h-4 w-4" /> Put aside
                </button>
                <button
                  type="button"
                  onClick={() => setPad('closed')}
                  aria-label="Close pad"
                  className="shrink-0 rounded-full border border-white/20 p-2"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex gap-2 overflow-x-auto p-5 pb-1" role="tablist" aria-label="Your pipelines">
                {list.map((p) => {
                  const active = p.id === selectedId;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setSelectedId(p.id);
                        setStageSel(null);
                      }}
                      className={`shrink-0 rounded-2xl border px-4 py-3 text-left ${
                        active ? 'border-[#14b8a6] bg-[#12334e]' : 'border-white/15 bg-[#0e2a42] opacity-80'
                      }`}
                    >
                      <span className="block text-base font-extrabold">
                        {p.task_id} · {p.trade || 'Task'}
                      </span>
                      <span className="block text-sm text-[#a9c4c9]">{p.status}</span>
                    </button>
                  );
                })}
              </div>

              {err ? <p className="px-5 text-sm text-[#f5b942]">{err}</p> : null}

              {pipe ? (
                <div className="space-y-5 p-5 pt-3">
                  <div>
                    <h3 className="text-[clamp(1.2rem,5vw,1.7rem)] font-extrabold leading-tight [overflow-wrap:anywhere]">
                      {pipe.code} — {pipe.title}
                    </h3>
                    <p className="mt-1 text-base text-[#a9c4c9]">
                      {pipe.role} · {pipe.mount} · Stage now:{' '}
                      <strong className="text-white">{pipe.stage_now}</strong>
                    </p>
                    <div className="mt-4 rounded-[20px] bg-[#0e2a42] p-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-lg font-bold">
                          <Clock3 className="mr-1.5 inline h-5 w-5 text-[#14b8a6]" />
                          {fmt(recSec)} recorded
                        </p>
                        <p className="text-base text-[#a9c4c9]">
                          Target {pipe.target_minutes}:00 · {pct}%
                        </p>
                      </div>
                      <div
                        className="mt-3 h-3.5 overflow-hidden rounded-full bg-[#07182b]"
                        role="progressbar"
                        aria-valuenow={pct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <div className="h-full rounded-full bg-[#14b8a6] transition-all" style={{ width: `${pct}%` }} />
                      </div>
                      <p className="mt-3 flex items-start gap-2 text-base">
                        <Pause className="mt-0.5 h-5 w-5 shrink-0 text-[#f5b942]" />
                        <span>{pipe.paused_label || 'Not paused'}</span>
                      </p>
                      <p className="mt-1.5 text-base text-[#a9c4c9]">
                        {pipe.saved_label || '—'} · Save &amp; continue later is on.
                      </p>
                    </div>
                  </div>

                  <div className="rounded-[20px] border border-[#14b8a6]/50 bg-[#0e2a42] p-4">
                    <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#14b8a6]">Next to do</p>
                    <p className="mt-1.5 text-lg leading-relaxed">{pipe.next_action.reason || pipe.next_action.label}</p>
                    <div className="mt-4 flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        disabled={!pipe.next_action.enabled}
                        onClick={onContinue}
                        className="flex min-w-[140px] flex-1 items-center justify-center gap-2 rounded-full bg-[#22c55e] px-5 py-3.5 text-lg font-extrabold text-[#052e12] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Play className="h-5 w-5" />
                        {pipe.next_action.label}
                      </button>
                      <button
                        type="button"
                        onClick={() => void onSaveLater()}
                        disabled={saving}
                        className="flex items-center justify-center gap-2 rounded-full border border-white/20 px-5 py-3.5 text-lg font-bold disabled:opacity-60"
                      >
                        <Save className="h-5 w-5" /> {saving ? 'Saving…' : 'Save & continue later'}
                      </button>
                    </div>
                    {saveMsg ? (
                      <p className="mt-3 text-base font-semibold text-[#14b8a6]" role="status">
                        {saveMsg}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <h4 className="text-lg font-extrabold">Your journey in the pipeline</h4>
                    <ol className="relative mt-4 space-y-1 before:absolute before:bottom-4 before:left-[21px] before:top-4 before:w-0.5 before:bg-white/10">
                      {pipe.stages.map((s, i) => {
                        const locked = s.state === 'locked';
                        const Icon = STAGE_ICONS[i] || Send;
                        return (
                          <li key={s.key} className="relative">
                            <button
                              type="button"
                              disabled={locked}
                              onClick={() => setStageSel(i)}
                              className={`flex w-full items-center gap-3.5 rounded-2xl px-2 py-2 text-left ${
                                locked ? 'cursor-not-allowed opacity-50' : 'hover:bg-[#0e2a42]'
                              }`}
                            >
                              <span
                                className={`z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 ${
                                  s.state === 'done'
                                    ? 'border-[#22c55e] bg-[#22c55e] text-[#052e12]'
                                    : s.state === 'current'
                                      ? 'pulse-now border-[#14b8a6] bg-[#14b8a6] text-[#04241f]'
                                      : s.state === 'next'
                                        ? 'border-[#f5b942] bg-[#0a2238] text-[#f5b942]'
                                        : 'border-white/15 bg-[#0a2238] text-[#a9c4c9]'
                                }`}
                              >
                                {s.state === 'done' ? <Check className="h-5 w-5" /> : locked ? <Lock className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-lg font-bold leading-snug">
                                  {s.name} <span className="text-sm font-semibold text-[#a9c4c9]">{s.code}</span>
                                </span>
                                <span className="block text-sm font-semibold text-[#a9c4c9]">
                                  {s.state === 'done'
                                    ? 'Done'
                                    : s.state === 'current'
                                      ? 'You are here'
                                      : s.state === 'next'
                                        ? 'Next — opens from the pipeline'
                                        : 'Locked — no pipeline information yet'}
                                </span>
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                    {stageDetail ? (
                      <div className="mt-3 rounded-[20px] bg-[#0e2a42] p-4">
                        <p className="text-lg font-bold">
                          {stageDetail.name} ({stageDetail.code})
                        </p>
                        <p className="mt-1 text-base leading-relaxed text-[#a9c4c9]">{stageDetail.detail}</p>
                      </div>
                    ) : null}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-[20px] bg-[#0e2a42] p-4">
                      <h4 className="text-lg font-extrabold">What you&apos;ve done</h4>
                      <ul className="mt-2.5 space-y-2">
                        {pipe.done.map((d) => (
                          <li key={d} className="flex items-start gap-2 text-base leading-relaxed">
                            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#22c55e]" /> {d}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-[20px] bg-[#0e2a42] p-4">
                      <h4 className="text-lg font-extrabold">What is left</h4>
                      <ul className="mt-2.5 space-y-2">
                        {pipe.left_to_do.map((item) => {
                          const on = checked.includes(item.id);
                          return (
                            <li key={item.id}>
                              <label className="flex cursor-pointer items-start gap-2.5 text-base leading-relaxed">
                                <input
                                  type="checkbox"
                                  checked={on}
                                  onChange={() =>
                                    setChecked((c) => (on ? c.filter((x) => x !== item.id) : [...c, item.id]))
                                  }
                                  className="mt-1 h-5 w-5 shrink-0 accent-[#14b8a6]"
                                />
                                <span className={on ? 'text-[#a9c4c9] line-through' : ''}>{item.label}</span>
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>

                  <div className="rounded-[20px] bg-[#0e2a42] p-4">
                    <h4 className="flex items-center gap-2 text-lg font-extrabold">
                      <Eye className="h-5 w-5 text-[#14b8a6]" /> Preview — what the pipeline sees
                    </h4>
                    <dl className="mt-3 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
                      {[
                        { icon: Camera, k: 'Angle', v: pipe.preview_info.angle },
                        { icon: Video, k: 'Framing', v: pipe.preview_info.framing },
                        { icon: Hand, k: 'Hands', v: pipe.preview_info.hands },
                        { icon: Sun, k: 'Light', v: pipe.preview_info.light },
                      ].map(({ icon: Icon, k, v }) => (
                        <div key={k} className="rounded-2xl bg-[#0a2238] p-3">
                          <dt className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wide text-[#a9c4c9]">
                            <Icon className="h-4 w-4" /> {k}
                          </dt>
                          <dd className="mt-1 text-base font-semibold leading-snug">{v || '—'}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>

                  <p className="flex items-start gap-2 pb-1 text-base leading-relaxed text-[#a9c4c9]">
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#14b8a6]" />
                    Eligible spend-only MCL after delivery — never guaranteed, never owed, no cash-out. The sequence only moves when information moves through the pipeline.
                  </p>
                </div>
              ) : (
                <p className="p-5 text-base text-[#a9c4c9]">Loading your journey…</p>
              )}
            </section>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function PipelineListTeaser({
  pipelines,
  onOpen,
}: {
  pipelines: PipelineMyRow[];
  onOpen: (id: string) => void;
}) {
  if (!pipelines.length) return null;
  return (
    <div>
    <h2 className="mt-8 text-xl font-bold">In your pipeline now</h2>
    <div className="mt-3 space-y-3">
      {pipelines.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => onOpen(p.id)}
          className="flex w-full items-center gap-4 rounded-[20px] border border-white/15 bg-white/5 p-4 text-left transition hover:bg-white/10"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0a2238] text-[#14b8a6]">
            <Video className="h-6 w-6" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-bold [overflow-wrap:anywhere]">
              {p.task_id} · {p.title}
            </span>
            <span className="mt-0.5 block text-base text-[#B9B0D6]">
              {p.trade} · {fmt(p.recorded_seconds)} of {p.target_minutes}:00 recorded
            </span>
            <span className="mt-1 block text-base font-semibold text-[#14b8a6]">{p.status}</span>
          </span>
          <ChevronRight className="h-6 w-6 shrink-0 text-[#B9B0D6]" />
        </button>
      ))}
    </div>
    </div>
  );
}