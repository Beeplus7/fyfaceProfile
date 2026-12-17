import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { applyDecision, getQAQueue, saveHumanQA, updateQAReview } from '../../../lib/os06/db';
import { emptyBuyerDecision, emptyGate, emptyHumanQa, passGates, timeInQa, type QaReview } from '../../../lib/os06/schema';
import { SEED_REVIEWS } from '../../../lib/os06/seed';
import { DEMO_PLAYLIST, loadCaptureHandoff, resolvePlaybackSources, type CaptureHandoff } from '../../../lib/os05/captureHandoff';
import { packHandoffFromQa, savePackHandoff } from '../../../lib/os06/packHandoff';
import { fmt } from '../os05/captureCopy';
import QaWizard, { type WizardReview } from './QaWizard';
import type { Lang } from './qaCopy';
import { pipelineHandoffFromUrl } from '../../../lib/pipeline/handoffFromUrl';
import PipelineTaskGate from '../shared/PipelineTaskGate';
import SystemPipelineRibbon from '../shared/SystemPipelineRibbon';
import './os06.css';

const ACTOR = { role: 'admin' as const, id: 'os06-ui' };

function fromHandoff(h: CaptureHandoff): WizardReview {
  const now = new Date().toISOString();
  return {
    id: 'qa-handoff',
    pipelineVideoId: 'pipe-demo',
    videoId: 'VID-DEMO',
    taskId: h.taskId,
    taskName: h.taskName,
    contributorId: h.contributorCode,
    contributorCode: h.contributorCode,
    studioSessionId: '',
    autoQa: {
      framing: 20,
      completeness: 20,
      handTool: 15,
      clarity: 10,
      stability: 10,
      lighting: 5,
      technical: 10,
      metadata: 5,
      adherence: 0,
      total: 95,
      verdict: 'Review',
      autoNotes: 'Received from Capture Wizard. Playable AI demo take.',
    },
    qaMin: 90,
    mandatoryGates: {
      privacy: emptyGate('Fail', 'Bystander face visible in the take — blur or re-film that part.'),
      safety: emptyGate('Pass', 'No unsafe action observed.'),
      integrity: emptyGate('Pass', 'No staging found.'),
      commercialPermissions: emptyGate('Pass', 'Permissions confirmed.'),
    },
    humanQa: emptyHumanQa(),
    buyerDecision: emptyBuyerDecision(),
    status: 'AutoQA',
    version: 1,
    meta: {
      resolution: '1920 × 1080',
      fps: 30,
      codec: 'H.264',
      duration: fmt(h.durationSec || 90),
      checksum: 'DEMO',
    },
    createdAt: h.filmedAt || now,
    updatedAt: now,
    playbackUrl: h.videoUrl,
  };
}

export default function Os06Page() {
  const [params] = useSearchParams();
  const [records, setRecords] = useState<QaReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState(params.get('video') || params.get('id') || '');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [lang, setLang] = useState<Lang>('en');
  const [handoff, setHandoff] = useState<CaptureHandoff | null>(null);
  const [sources, setSources] = useState<string[]>([...DEMO_PLAYLIST]);
  const [local, setLocal] = useState<QaReview[]>([]);

  const polish = records.length === 0;
  const seed = polish ? SEED_REVIEWS : records;
  const received = handoff ? fromHandoff(handoff) : null;
  const all = useMemo(() => {
    const extra = local.length ? local : received ? [received] : [];
    const rest = seed.filter((r) => !extra.some((e) => e.id === r.id || e.videoId === r.videoId));
    return [...extra, ...rest];
  }, [seed, received, local]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((r) => {
      if (filter !== 'All' && r.status !== filter && !(filter === 'Failed' && Object.values(r.mandatoryGates).some((g) => g.status === 'Fail'))) return false;
      if (!q) return true;
      return `${r.videoId} ${r.taskName} ${r.contributorCode}`.toLowerCase().includes(q);
    });
  }, [all, filter, query]);

  const selected = filtered.find((r) => r.id === selectedId) || all.find((r) => r.id === selectedId) || filtered[0] || all[0];

  async function reload() {
    try {
      const q = await getQAQueue(ACTOR);
      setRecords(q.raw);
      setApiError(null);
      if (!selectedId && q.raw[0]) setSelectedId(q.raw[0].id);
    } catch (e: unknown) {
      setApiError(e instanceof Error ? e.message : 'Records unavailable');
    }
    setLoading(false);
  }

  useEffect(() => {
    void reload();
    const h = loadCaptureHandoff();
    setHandoff(h);
    void resolvePlaybackSources(h).then(setSources);
    if (h && !selectedId) setSelectedId('qa-handoff');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const q = params.get('video') || params.get('id');
    if (q) setSelectedId(q);
  }, [params]);

  useEffect(() => {
    if (!selected) return;
    if (selected.id === 'qa-handoff' && handoff) {
      void resolvePlaybackSources(handoff).then(setSources);
    } else {
      setSources([...DEMO_PLAYLIST]);
    }
  }, [selected?.id, handoff]);

  function patchLocal(id: string, next: Partial<QaReview>) {
    const cur = all.find((r) => r.id === id);
    if (!cur) return;
    const merged = { ...cur, ...next, updatedAt: new Date().toISOString() };
    setLocal((prev) => {
      const rest = prev.filter((r) => r.id !== id);
      return [merged, ...rest];
    });
  }

  async function onFixPrivacy() {
    if (!selected) return;
    const gates = { ...selected.mandatoryGates, privacy: emptyGate('Pass', 'Bystander face marked cleared in wizard.') };
    patchLocal(selected.id, { mandatoryGates: gates, status: selected.status === 'AutoQA' ? 'HumanQA' : selected.status });
    if (polish || selected.id === 'qa-handoff') {
      setNotice('Preview — privacy gate marked Pass locally.');
      return;
    }
    setBusy(true);
    try {
      await updateQAReview(selected.id, { mandatoryGates: gates }, ACTOR);
      await reload();
      setNotice('Privacy gate saved.');
    } catch (e: unknown) {
      setNotice(e instanceof Error ? e.message : 'Could not save gate.');
    }
    setBusy(false);
  }

  async function onSaveHuman(input: {
    q1: string;
    q2: string;
    q3: string;
    checkPrivacy: boolean;
    checkSafety: boolean;
    checkBrief: boolean;
    notes: string;
  }) {
    if (!selected) return;
    const notes = [input.notes, input.q1 && `Others in video: ${input.q1}`, input.q2 && `Brief: ${input.q2}`, input.q3].filter(Boolean).join(' · ');
    patchLocal(selected.id, {
      humanQa: { reviewerCode: 'QA-01', score: selected.autoQa.total, notes, confirmedAuto: true, reviewedAt: new Date().toISOString() },
      status: 'HumanQA',
    });
    if (polish || selected.id === 'qa-handoff') {
      setNotice('Preview — human review kept on this screen.');
      return;
    }
    setBusy(true);
    try {
      await saveHumanQA(
        selected.id,
        {
          reviewerCode: 'QA-01',
          score: selected.autoQa.total,
          notes,
          confirmedAuto: true,
          gateOverrides: input.checkPrivacy ? { privacy: { status: 'Pass', reason: 'Human confirmed privacy.' } } : undefined,
        },
        ACTOR,
      );
      await reload();
      setNotice('Human review saved.');
    } finally {
      setBusy(false);
    }
  }

  async function onDecision(d: 'accepted' | 'rejected' | 'reshoot', reason: string) {
    if (!selected) return;
    const mapped = d === 'accepted' ? 'Accept' : d === 'rejected' ? 'Reject' : 'Reshoot';
    const gates = d === 'accepted' ? passGates() : selected.mandatoryGates;
    if (d === 'accepted') {
      savePackHandoff(
        packHandoffFromQa({
          videoId: selected.videoId,
          taskId: selected.taskId,
          taskName: selected.taskName,
          contributorCode: selected.contributorCode,
          qaScore: selected.autoQa.total,
        }),
      );
    }
    patchLocal(selected.id, {
      mandatoryGates: gates,
      buyerDecision: {
        decision: mapped === 'Accept' ? 'Accepted' : mapped === 'Reject' ? 'Rejected' : 'Reshoot',
        reason,
        reshootTodo: mapped === 'Reshoot' ? reason : '',
        decidedAt: new Date().toISOString(),
      },
      status: mapped === 'Accept' ? 'Packaged' : mapped === 'Reject' ? 'Rejected' : 'Reshoot',
    });
    if (polish || selected.id === 'qa-handoff') {
      setNotice(d === 'accepted' ? 'Preview — Accepted and sent to Packaging.' : `Preview — ${mapped} recorded on this screen.`);
      return;
    }
    setBusy(true);
    try {
      if (d === 'accepted' && selected.mandatoryGates.privacy.status === 'Fail') {
        await updateQAReview(selected.id, { mandatoryGates: passGates() }, ACTOR);
      }
      await applyDecision(selected.id, mapped, reason || `${mapped} from QA wizard`, ACTOR);
      if (d === 'accepted') await pipelineHandoffFromUrl(params, 'qa_done');
      await reload();
      setNotice(mapped === 'Accept' ? 'Accepted — Packaged for OS 07.' : mapped === 'Reject' ? 'Rejected.' : 'Reshoot sent back to OS 05.');
    } finally {
      setBusy(false);
    }
  }

  if (!selected) {
    return (
      <div className="px-os06 mx-auto max-w-[1280px] px-4 py-16">
        <p className="font-display text-2xl font-bold">{loading ? 'Opening QA…' : apiError || 'No reviews yet.'}</p>
        <Link to="/dataset-store/os05" className="mt-4 inline-block text-sm font-bold text-[#8FFF4A]">
          Open Capture Studio
        </Link>
      </div>
    );
  }

  const qaMain = (
    <div className="px-os06 relative">
      <div className="mx-auto max-w-[1280px] px-4 pb-16 pt-6 sm:px-6">
        <p className="text-[11px] font-bold tracking-[0.18em] text-white/60">OS 06 · QA + VALIDATION</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-[clamp(1.6rem,3.4vw,2.35rem)] font-extrabold leading-tight">QA Wizard</h1>
            <p className="mt-1 max-w-xl text-sm text-[#B9B0D6]">MICA and AutoQA watch the same playable take. Original is never overwritten.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {polish ? (
              <span className="rounded-full px-3 py-1.5 text-[11px] font-extrabold tracking-wider" style={{ background: 'rgba(255,230,0,.16)', color: '#FFE600' }}>
                Preview
              </span>
            ) : null}
            <Link to="/dataset-store/os05" className="btn-ghost px-3 py-2 text-xs">
              Capture
            </Link>
            <Link to="/dataset-store/os07" className="btn-ghost px-3 py-2 text-xs">
              Packaging
            </Link>
          </div>
        </div>

        {apiError && (
          <div className="mt-3 rounded-2xl border border-orange-500/30 bg-orange-500/10 p-3 text-sm">
            {polish ? 'Postgres REST unavailable — QA is open on seed preview. ' : ''}
            {apiError}
          </div>
        )}
        {notice && <div className="mt-3 rounded-2xl border border-[#FFE600]/40 bg-[#FFE600]/10 p-3 text-sm">{notice}</div>}

        <div className="mt-4 grid gap-4 lg:grid-cols-[280px_1fr] lg:items-start">
          <aside className="space-y-3">
            <div className="flex items-end justify-between">
              <h2 className="font-display text-lg font-extrabold">QA Queue</h2>
              <span className="rounded-full bg-white/10 px-2 py-1 text-[11px] font-bold">{all.length}</span>
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-[#8E86AD]" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search VID / task" className="!pl-9" aria-label="Search reviews" />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['All', 'AutoQA', 'HumanQA', 'BuyerQA', 'Packaged', 'Reshoot', 'Failed'].map((f) => (
                <button key={f} type="button" onClick={() => setFilter(f)} className={`rounded-full border px-3 py-1.5 text-[11px] font-bold ${filter === f ? 'border-transparent bg-white text-black' : 'border-white/10 bg-white/5'}`}>
                  {f}
                </button>
              ))}
            </div>
            <div className="space-y-2">
              {filtered.map((r) => {
                const active = r.id === selected.id;
                const fromCap = r.id === 'qa-handoff';
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedId(r.id)}
                    className={`w-full rounded-2xl p-3 text-left ${active ? 'glass ring-2 ring-[#8FFF4A]' : 'glass hover:bg-white/10'}`}
                  >
                    <div className="flex justify-between gap-2">
                      <span className="font-mono2 text-[11px] text-[#8E86AD]">{r.videoId}</span>
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold">{r.status}</span>
                    </div>
                    <p className="mt-1 text-sm font-semibold [overflow-wrap:anywhere]">{r.taskName}</p>
                    <p className="mt-1 text-[11px] text-[#8E86AD]">
                      {r.contributorCode} · {r.autoQa.total}/100 · {timeInQa(r.createdAt)}
                    </p>
                    {fromCap && <p className="mt-2 text-[11px] font-extrabold text-[#8FFF4A]">Received from Capture</p>}
                  </button>
                );
              })}
              {filtered.length === 0 && <p className="text-sm text-[#8E86AD]">No reviews match this filter.</p>}
            </div>
          </aside>

          <QaWizard
            key={selected.id}
            review={selected}
            sources={sources}
            lang={lang}
            busy={busy}
            receivedFromCapture={selected.id === 'qa-handoff'}
            onLang={setLang}
            onFixPrivacy={() => void onFixPrivacy()}
            onSaveHuman={onSaveHuman}
            onDecision={onDecision}
          />
        </div>

        <p className="mt-8 text-center text-xs text-[#8E86AD]">OS 06 QA Wizard · original is never overwritten. Eligible credits only — spend-only, no cash-out.</p>
      </div>
    </div>
  );

  if (polish) return qaMain;

  return (
    <PipelineTaskGate osNum={6}>
      {(ctx) => (
        <>
          <SystemPipelineRibbon ctx={ctx} osNum={6} />
          {qaMain}
        </>
      )}
    </PipelineTaskGate>
  );
}
