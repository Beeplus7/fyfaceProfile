import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  ShieldCheck,
  ShieldAlert,
  Play,
  CheckCircle2,
  XCircle,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Eye,
  Lock,
  ArrowRight,
  Clock3,
  FileCheck2,
  AlertTriangle,
  Sparkles,
  PackageCheck,
} from 'lucide-react';
import { isSupabaseConfigured } from '../../../lib/supabase';
import {
  applyDecision,
  getQAQueue,
  saveHumanQA,
  seedIfEmpty,
  sendToBuyerQA,
  updateQAReview,
} from '../../../lib/os06/db';
import { checkGates, runAutoQA } from '../../../lib/os06/qa';
import { timeInQa, type Os06GateStatus, type QaReview } from '../../../lib/os06/schema';
import './os06.css';

const PARTS: { key: keyof QaReview['autoQa']; label: string; max: number; hint: string }[] = [
  { key: 'framing', label: 'Framing', max: 20, hint: 'Subject, hands and tool stay in frame' },
  { key: 'completeness', label: 'Completeness', max: 20, hint: 'All brief steps present in order' },
  { key: 'handTool', label: 'Hands + Tool', max: 15, hint: 'Hands and tool visible during key action' },
  { key: 'clarity', label: 'Clarity', max: 10, hint: 'Focus and legibility' },
  { key: 'stability', label: 'Stability', max: 10, hint: 'Camera movement controlled' },
  { key: 'lighting', label: 'Lighting', max: 5, hint: 'Even, usable light' },
  { key: 'technical', label: 'Technical', max: 10, hint: 'Exposure, audio, no artefacts' },
  { key: 'metadata', label: 'Metadata', max: 5, hint: 'Brief, time and file fields match' },
  { key: 'adherence', label: 'Adherence', max: 5, hint: 'Method matches brief' },
];
const GATE_LABELS: { key: keyof QaReview['mandatoryGates']; label: string; desc: string }[] = [
  { key: 'privacy', label: 'Privacy', desc: 'No unconsented faces, documents or private spaces' },
  { key: 'safety', label: 'Safety', desc: 'No unsafe act, hazard or harmful instruction' },
  { key: 'integrity', label: 'Integrity', desc: 'No staging, duplication or misleading edit' },
  { key: 'commercialPermissions', label: 'Commercial Permissions', desc: 'Location, brand and consent permissions on file' },
];
const STAGES = ['Uploaded', 'AutoQA', 'HumanQA', 'BuyerQA', 'Packaged'];

function uiDecision(d: QaReview['buyerDecision']['decision']): '' | 'Accept' | 'Reject' | 'Reshoot' {
  if (d === 'Accepted') return 'Accept';
  if (d === 'Rejected') return 'Reject';
  if (d === 'Reshoot') return 'Reshoot';
  return '';
}

export default function Os06Page() {
  const [params] = useSearchParams();
  const [records, setRecords] = useState<QaReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState('');
  const [selectedId, setSelectedId] = useState(params.get('video') || 'qa-1015');
  const [filter, setFilter] = useState('All');
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<'Buyer' | 'Contributor' | 'Admin'>('Admin');
  const [contributorCode, setContributorCode] = useState('MF-0001');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ saved: number; remaining: number; error: string | null } | null>(null);
  const [notice, setNotice] = useState('');
  const [showSchema, setShowSchema] = useState(false);
  const [humanScore, setHumanScore] = useState('');
  const [humanNotes, setHumanNotes] = useState('');
  const [buyerReason, setBuyerReason] = useState('');
  const [reshootTodo, setReshootTodo] = useState('');

  async function reload() {
    if (!isSupabaseConfigured) throw new Error('Postgres REST is not configured');
    const actor =
      role === 'Contributor'
        ? { role: 'contributor' as const, id: contributorCode }
        : role === 'Buyer'
          ? { role: 'buyer' as const, id: 'seed-buyer-kitchen' }
          : { role: 'admin' as const, id: 'os06-ui' };
    const q = await getQAQueue(actor);
    setRecords(q.raw);
    return q.raw;
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setApiError('');
      try {
        const seeded = await seedIfEmpty();
        const list = await reload();
        if (!cancelled && seeded.seeded) {
          setResult({ saved: seeded.reviews, remaining: 0, error: null });
        }
        if (!cancelled && params.get('video')) {
          const hit = list.find((r) => r.videoId === params.get('video') || r.id === params.get('video'));
          if (hit) setSelectedId(hit.id);
        }
      } catch (e) {
        if (!cancelled) setApiError(e instanceof Error ? e.message : 'Records unavailable — apply supabase/os06.sql then reload.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selected = records.find((r) => r.id === selectedId) || records.find((r) => r.videoId === selectedId) || records[0];
  useEffect(() => {
    if (selected) {
      setHumanScore(selected.humanQa.score != null ? String(selected.humanQa.score) : '');
      setHumanNotes(selected.humanQa.notes || '');
      setBuyerReason(selected.buyerDecision.reason || '');
      setReshootTodo(selected.buyerDecision.reshootTodo || '');
    }
  }, [selectedId, records.length]);

  const counts = useMemo(() => {
    const inQa = records.filter((r) => ['AutoQA', 'HumanQA', 'BuyerQA'].includes(r.status));
    return {
      qa: inQa.length,
      auto: records.filter((r) => r.status === 'AutoQA').length,
      human: records.filter((r) => r.status === 'HumanQA').length,
      buyer: records.filter((r) => r.status === 'BuyerQA').length,
      packaged: records.filter((r) => r.status === 'Packaged').length,
      reshoot: records.filter((r) => r.status === 'Reshoot').length,
    };
  }, [records]);

  const filtered = useMemo(() => {
    let list = [...records];
    if (role === 'Contributor') list = list.filter((r) => r.contributorCode === contributorCode);
    const q = query.trim().toLowerCase();
    if (q) list = list.filter((r) => r.videoId.toLowerCase().includes(q) || r.taskName.toLowerCase().includes(q) || r.contributorCode.toLowerCase().includes(q));
    if (filter === 'AutoQA') list = list.filter((r) => r.status === 'AutoQA');
    if (filter === 'HumanQA') list = list.filter((r) => r.status === 'HumanQA');
    if (filter === 'BuyerQA') list = list.filter((r) => r.status === 'BuyerQA');
    if (filter === 'Passed') list = list.filter((r) => r.autoQa.verdict === 'Pass');
    if (filter === 'Failed') list = list.filter((r) => r.autoQa.verdict === 'Fail' || Object.values(r.mandatoryGates).some((g) => g.status === 'Fail'));
    if (filter === 'Reshoot') list = list.filter((r) => r.status === 'Reshoot');
    return list;
  }, [records, filter, query, role, contributorCode]);

  const actor = { role: 'admin' as const, id: 'os06-ui' };

  async function persist(next: QaReview) {
    setBusy(true);
    setNotice('');
    try {
      const saved = await updateQAReview(next.id, next, actor);
      setRecords((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
      setNotice('QA record saved.');
    } catch (e) {
      setNotice(`Save failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  }

  async function onRunAutoQA() {
    if (!selected) return;
    setBusy(true);
    try {
      const auto = runAutoQA(
        { id: selected.pipelineVideoId, videoId: selected.videoId, taskName: selected.taskName, version: selected.version },
        null,
        { qaMin: selected.qaMin, techSpec: { resolution: '1080p', fps: 60, codec: 'H.264', mount: 'Chest', angle: '', fov: '' }, steps: [] },
      );
      const saved = await updateQAReview(selected.id, { autoQa: auto, status: 'HumanQA' }, actor);
      setRecords((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
      setNotice(`AutoQA complete — ${auto.total}/100 · ${auto.verdict}. Moved to HumanQA.`);
    } catch (e) {
      setNotice(`AutoQA failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  }

  async function setGate(key: keyof QaReview['mandatoryGates'], status: Os06GateStatus) {
    if (!selected) return;
    const gates = { ...selected.mandatoryGates, [key]: { ...selected.mandatoryGates[key], status } };
    await persist({ ...selected, mandatoryGates: gates, updatedAt: new Date().toISOString() });
  }

  async function saveHuman() {
    if (!selected) return;
    const score = humanScore === '' ? null : Math.max(0, Math.min(100, Number(humanScore)));
    setBusy(true);
    try {
      const saved = await saveHumanQA(
        selected.id,
        { reviewerCode: 'QA-01', score, notes: humanNotes, confirmedAuto: score === selected.autoQa.total },
        actor,
      );
      setRecords((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
      setNotice('HumanQA saved.');
    } catch (e) {
      setNotice(`Save failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  }

  async function sendToBuyer() {
    if (!selected) return;
    setBusy(true);
    try {
      const saved = await sendToBuyerQA(selected.id, actor);
      setRecords((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
      setNotice('Moved to BuyerQA.');
    } catch (e) {
      setNotice(`Cannot send to BuyerQA: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  }

  async function buyerDecision(decision: 'Accept' | 'Reject' | 'Reshoot') {
    if (!selected) return;
    if (decision !== 'Accept' && !buyerReason.trim()) {
      setNotice('Add a reason for Reject or Reshoot before deciding.');
      return;
    }
    if (decision === 'Reshoot' && !reshootTodo.trim() && !buyerReason.trim()) {
      setNotice('Add a reshoot to-do before sending back to OS 05 Studio.');
      return;
    }
    setBusy(true);
    try {
      const why = decision === 'Reshoot' ? buyerReason.trim() || reshootTodo.trim() : buyerReason.trim();
      const { review } = await applyDecision(selected.id, decision, why, actor);
      setRecords((prev) => prev.map((p) => (p.id === review.id ? review : p)));
      setNotice(
        decision === 'Accept'
          ? 'Accepted — Packaged and ready for OS 07.'
          : decision === 'Reject'
            ? 'Rejected — reason saved.'
            : 'Reshoot created — version +1, back to OS 05 Studio.',
      );
    } catch (e) {
      setNotice(`Blocked: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  }

  if (apiError) {
    return (
      <div className="px-os06 min-h-screen p-8">
        <h1 className="font-head font-extrabold text-2xl">OS 06 — QA + Validation</h1>
        <p className="mt-3 text-red-700">{apiError}</p>
        <Link to="/dataset-store/os05" className="text-sm underline mt-4 inline-block">
          Open OS 05
        </Link>
      </div>
    );
  }

  const d = selected;
  if (loading || !d) {
    return <div className="px-os06 min-h-screen p-8">{loading ? 'Loading saved records…' : 'No QA reviews yet.'}</div>;
  }

  const anyFail = Object.values(d.mandatoryGates).some((g) => g.status === 'Fail');
  const failing = GATE_LABELS.filter((g) => d.mandatoryGates[g.key].status === 'Fail');
  const activeStage = d.status === 'Packaged' ? 4 : d.status === 'Rejected' ? 3 : d.status === 'Reshoot' ? 1 : d.status === 'BuyerQA' ? 3 : d.status === 'HumanQA' ? 2 : 1;
  const effective = d.humanQa.score ?? d.autoQa.total;
  const gates = checkGates(d);
  const inQaLabel = timeInQa(d.createdAt);

  return (
    <div data-safe-area-inset-root style={{ boxSizing: 'border-box', paddingTop: 'var(--safe-area-inset-top)' }} className="px-os06 min-h-screen overflow-x-clip">
      <header data-safe-area-sticky-top style={{ top: 'var(--safe-area-inset-top)' }} className="sticky z-30 bg-[#050505] text-white">
        <div className="max-w-[1560px] mx-auto px-4 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center gap-4">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="w-10 h-10 rounded-[12px] bg-[var(--yellow)] text-black grid place-items-center font-head font-black text-xl">M</div>
            <div>
              <div className="font-mono2 text-[10px] tracking-[0.22em] text-[#FFE600]">MYFACE × AIKOVA</div>
              <div className="font-head font-extrabold leading-none text-lg sm:text-xl">MyFace OS 06 — QA + Validation</div>
            </div>
            <span className="hidden md:inline-flex text-[11px] font-mono2 px-2 py-1 rounded-full bg-white/10 border border-white/20">ON TOP OF OS 04 + OS 05 · SHARED POSTGRES</span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 lg:ml-auto w-full lg:w-auto">
            <Link to="/dataset-store/os04" className="hidden md:inline self-end font-mono2 text-xs px-3 py-2 rounded-xl bg-white/10">
              OS 04
            </Link>
            <Link to="/dataset-store/os05" className="hidden md:inline self-end font-mono2 text-xs px-3 py-2 rounded-xl bg-white/10">
              OS 05
            </Link>
            <label className="text-[11px] font-mono2 text-white/70 flex flex-col gap-1">
              VIEW AS
              <select value={role} onChange={(e) => setRole(e.target.value as typeof role)} className="bg-white text-black rounded-xl px-3 py-2 text-sm font-semibold border-0">
                <option>Admin</option>
                <option>Buyer</option>
                <option>Contributor</option>
              </select>
            </label>
            {role === 'Contributor' && (
              <label className="text-[11px] font-mono2 text-white/70 flex flex-col gap-1">
                CONTRIBUTOR CODE
                <select value={contributorCode} onChange={(e) => setContributorCode(e.target.value)} className="bg-white text-black rounded-xl px-3 py-2 text-sm font-semibold border-0">
                  {Array.from(new Set(records.map((r) => r.contributorCode))).map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            )}
            <button onClick={() => setShowSchema((v) => !v)} className="self-end sm:self-auto bg-[var(--yellow)] text-black font-bold px-4 py-2 rounded-xl text-sm flex items-center gap-2">
              {showSchema ? 'Hide schema' : 'Schema panel'} {showSchema ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
          </div>
        </div>
        <div className="grad-m h-1.5" />
        <div className="max-w-[1560px] mx-auto px-4 sm:px-6 py-3 flex flex-col md:flex-row md:items-center gap-2 justify-between">
          <p className="text-sm text-white/90 font-medium">Intelligence before production. Guidance during production. Validated data after production.</p>
          <p className="text-xs text-white/70">Guide the objective. Preserve the human behaviour. Validate the evidence.</p>
        </div>
      </header>

      {showSchema && (
        <section className="max-w-[1560px] mx-auto px-4 sm:px-6 pt-4">
          <div className="card p-4 sm:p-5 slide-in">
            <div className="flex flex-wrap justify-between gap-2">
              <h2 className="font-head font-extrabold text-lg">
                QAReview — collection <span className="font-mono2 text-sm bg-[var(--yellow)] px-2 py-0.5 rounded">os06_qa_reviews</span>
              </h2>
              <span className="font-mono2 text-xs bg-black text-white px-2 py-1 rounded-full">VPS Postgres · not browser storage</span>
            </div>
            <p className="text-sm text-[var(--muted)] mt-2">
              Buyer sees <strong className="text-black">MF-XXXX only</strong>. No legal name, display name, phone, email or face identifiers are stored in this view. Pay language is eligible only, never guaranteed. OS 06 does not capture, package, deliver, pay, or store legal proof.
            </p>
            <pre className="mt-3 overflow-x-auto bg-[#0B0B0B] text-[#CFFFD0] text-[12px] leading-6 rounded-2xl p-4 [overflow-wrap:anywhere]">{`QAReview { id, pipelineVideoId, videoId, taskId, contributorCode,
  autoQa { framing, completeness, handTool, clarity, stability, lighting,
            technical, metadata, adherence, total, verdict },
  mandatoryGates { privacy, safety, integrity, commercialPermissions },
  humanQa { reviewerCode, score, notes },
  buyerDecision { Accept | Reject | Reshoot, reason, reshootTodo },
  status: AutoQA | HumanQA | BuyerQA | Packaged | Rejected | Reshoot,
  version, createdAt, updatedAt }`}</pre>
          </div>
        </section>
      )}

      {notice && (
        <div className="max-w-[1560px] mx-auto px-4 sm:px-6 pt-4">
          <div className="bg-black text-white rounded-2xl px-4 py-3 text-sm flex gap-2 items-start">
            <CheckCircle2 className="shrink-0 mt-0.5" size={18} />
            <span>{notice}</span>
          </div>
        </div>
      )}
      {result && (
        <div className="max-w-[1560px] mx-auto px-4 sm:px-6 pt-3">
          <div className="text-sm bg-white border rounded-2xl px-4 py-3">
            Seeded: <b>{result.saved} saved</b> · {result.remaining} remaining {result.error ? `· Error: ${result.error}` : ''}
          </div>
        </div>
      )}

      <main className="max-w-[1560px] mx-auto px-4 sm:px-6 py-5">
        <div className="flex flex-col xl:flex-row gap-4 items-start">
          <section className="w-full xl:w-[340px] shrink-0" aria-label="QA queue">
            <div className="flex items-end justify-between gap-2">
              <h1 className="font-head font-extrabold text-[clamp(1.6rem,3vw,2.2rem)] leading-none">QA Queue</h1>
              <span className="font-mono2 text-xs bg-black text-white px-2 py-1 rounded-full">{counts.qa} in QA</span>
            </div>
            <div className="grid grid-cols-3 gap-2 mt-3">
              <div className="card p-3">
                <div className="font-head font-extrabold text-2xl">{counts.auto}</div>
                <div className="text-[11px] font-mono2 text-[var(--muted)]">AUTOQA</div>
              </div>
              <div className="card p-3">
                <div className="font-head font-extrabold text-2xl">{counts.human}</div>
                <div className="text-[11px] font-mono2 text-[var(--muted)]">HUMANQA</div>
              </div>
              <div className="card p-3">
                <div className="font-head font-extrabold text-2xl">{counts.buyer}</div>
                <div className="text-[11px] font-mono2 text-[var(--muted)]">BUYERQA</div>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {['All', 'AutoQA', 'HumanQA', 'BuyerQA', 'Passed', 'Failed', 'Reshoot'].map((f) => (
                <button key={f} onClick={() => setFilter(f)} className={`px-3 py-1.5 rounded-full text-xs font-bold border ${filter === f ? 'bg-black text-white border-black' : 'bg-white border-[var(--line)]'}`}>
                  {f}
                </button>
              ))}
            </div>
            <div className="relative mt-3">
              <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by VID / task" className="w-full bg-white border border-[var(--line)] rounded-2xl pl-9 pr-3 py-2.5 text-sm outline-none focus:ring-2 ring-black" />
            </div>
            <div className="mt-3 space-y-2">
              {filtered.map((x) => {
                const active = x.id === selectedId;
                const blocked = Object.values(x.mandatoryGates).some((g) => g.status === 'Fail');
                return (
                  <button key={x.id} onClick={() => setSelectedId(x.id)} className={`w-full text-left card p-3 slide-in ${active ? '!border-black ring-2 ring-black' : ''}`}>
                    <div className="flex gap-3">
                      <div className="w-[72px] h-[48px] shrink-0 rounded-xl grad-m grid place-items-center relative overflow-hidden">
                        <Play size={18} className="text-black" />
                        <span className="absolute bottom-1 right-1 text-[9px] font-mono2 bg-black text-white px-1 rounded">{x.meta.duration}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex justify-between gap-2">
                          <span className="font-mono2 font-bold text-sm">{x.videoId}</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${x.status === 'Packaged' ? 'bg-green-100 text-green-800' : x.status === 'Rejected' ? 'bg-red-100 text-red-700' : x.status === 'Reshoot' ? 'bg-orange-100 text-orange-800' : 'bg-yellow-100'}`}>{x.status}</span>
                        </div>
                        <p className="text-[13px] font-semibold truncate">{x.taskName}</p>
                        <p className="text-[11px] font-mono2 text-[var(--muted)]">
                          {x.contributorCode} · {x.autoQa.total}/100 · {timeInQa(x.createdAt)} in QA
                        </p>
                      </div>
                    </div>
                    {blocked && (
                      <div className="mt-2 text-[11px] font-bold text-red-700 bg-red-50 rounded-lg px-2 py-1.5 flex gap-1.5">
                        <ShieldAlert size={14} /> BLOCKED — gate fail
                      </div>
                    )}
                  </button>
                );
              })}
              {filtered.length === 0 && <div className="card p-4 text-sm">No videos match this filter.</div>}
            </div>
            <div className="mt-3 text-[11px] font-mono2 text-[var(--muted)] flex gap-3">
              <span>{counts.packaged} Packaged</span>
              <span>{counts.reshoot} Reshoot</span>
              <span>Pay: eligible only</span>
            </div>
          </section>

          <section className="flex-1 min-w-0 w-full">
            {anyFail && (
              <div className="rounded-[24px] bg-[#FF2D2D] text-white p-4 sm:p-5 flex gap-3 items-start slide-in" role="alert">
                <ShieldAlert className="shrink-0" size={28} />
                <div>
                  <h2 className="font-head font-extrabold text-xl leading-tight">BLOCKED — Cannot Accept</h2>
                  <p className="text-sm text-white/90 mt-1">
                    Fail is not a low score. It is a block. {failing.map((g) => g.label).join(', ')} failed. {d.videoId} scores {effective}, but Accept stays disabled until the gate is resolved.
                  </p>
                </div>
              </div>
            )}
            {!anyFail && d.status === 'Packaged' && (
              <div className="rounded-[24px] bg-[#0FA35A] text-white p-4 flex gap-2 items-center">
                <PackageCheck /> Packaged — ready for OS 07.
              </div>
            )}

            <div className="card mt-4 overflow-hidden">
              <div className="p-4 sm:p-5 flex flex-col sm:flex-row gap-4 justify-between">
                <div>
                  <div className="flex flex-wrap gap-2 items-center">
                    <h2 className="font-head font-extrabold text-2xl">{d.videoId}</h2>
                    <span className="font-mono2 text-xs bg-[var(--yellow)] px-2 py-1 rounded-full">
                      {d.status} · v{d.version}
                    </span>
                    <span className="font-mono2 text-xs border px-2 py-1 rounded-full">{d.contributorCode}</span>
                  </div>
                  <p className="font-semibold mt-1 [overflow-wrap:anywhere]">{d.taskName}</p>
                  <p className="text-xs text-[var(--muted)] font-mono2 mt-1">
                    {d.pipelineVideoId} · {d.taskId} · {inQaLabel} in QA
                  </p>
                </div>
                <button onClick={onRunAutoQA} disabled={busy} className="bg-black text-white rounded-2xl px-4 py-3 font-bold text-sm flex items-center gap-2 self-start">
                  <Sparkles size={17} /> Run AutoQA (mock)
                </button>
              </div>
              <div className="mx-4 sm:mx-5 mb-4 rounded-2xl overflow-hidden relative bg-black aspect-[16/7] grid place-items-center">
                <div className="grad-m absolute inset-0 opacity-90" />
                <div className="relative text-center px-4">
                  <div className="w-16 h-16 mx-auto rounded-full bg-white grid place-items-center">
                    <Play size={28} />
                  </div>
                  <p className="font-mono2 text-xs mt-3 bg-black text-white inline-block px-2 py-1 rounded">
                    {d.videoId} · {d.meta.resolution} · {d.meta.duration}
                  </p>
                  <p className="text-[11px] mt-2 font-mono2">Thumbnail mock — no contributor face identifier shown</p>
                </div>
              </div>
              <div className="px-4 sm:px-5 pb-5">
                <div className="flex flex-wrap justify-between gap-2 items-end">
                  <h3 className="font-head font-extrabold text-lg">AutoQA Scorecard</h3>
                  <div className="text-right">
                    <div className="font-head font-black text-3xl">
                      {d.autoQa.total}
                      <span className="text-base text-[var(--muted)]">/100</span>
                    </div>
                    <div className="text-[11px] font-mono2">
                      Brief pass threshold: <b>QA {d.qaMin}</b> · Verdict:{' '}
                      <b className={d.autoQa.verdict === 'Pass' ? 'text-green-700' : d.autoQa.verdict === 'Fail' ? 'text-red-600' : 'text-amber-700'}>{d.autoQa.verdict}</b>
                    </div>
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-x-5 gap-y-3 mt-4">
                  {PARTS.map((p) => {
                    const v = d.autoQa[p.key] as number;
                    return (
                      <div key={p.key}>
                        <div className="flex justify-between text-[13px]">
                          <span className="font-semibold">
                            {p.label} <span className="text-[var(--muted)] font-normal hidden sm:inline">— {p.hint}</span>
                          </span>
                          <span className="font-mono2 font-bold">
                            {v}/{p.max}
                          </span>
                        </div>
                        <div className="bar-track mt-1">
                          <div className="bar-fill" style={{ width: `${(v / p.max) * 100}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-5 bg-[#F7F5EC] rounded-2xl p-3 sm:p-4 grid grid-cols-2 lg:grid-cols-5 gap-3 text-sm">
                  <div>
                    <div className="font-mono2 text-[10px] text-[var(--muted)]">RESOLUTION</div>
                    <b>{d.meta.resolution}</b>
                  </div>
                  <div>
                    <div className="font-mono2 text-[10px] text-[var(--muted)]">FPS</div>
                    <b>{d.meta.fps}</b>
                  </div>
                  <div>
                    <div className="font-mono2 text-[10px] text-[var(--muted)]">CODEC</div>
                    <b>{d.meta.codec}</b>
                  </div>
                  <div>
                    <div className="font-mono2 text-[10px] text-[var(--muted)]">DURATION</div>
                    <b>{d.meta.duration}</b>
                  </div>
                  <div>
                    <div className="font-mono2 text-[10px] text-[var(--muted)]">CHECKSUM</div>
                    <b className="text-green-700 flex gap-1 items-center">
                      <CheckCircle2 size={15} /> {d.meta.checksum}
                    </b>
                  </div>
                </div>
              </div>
            </div>

            <div className="card mt-4 p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <ShieldCheck />
                <h3 className="font-head font-extrabold text-lg">Mandatory Gates</h3>
                <span className="text-xs font-mono2 text-[var(--muted)]">Any Fail blocks Accept</span>
              </div>
              <div className="grid sm:grid-cols-2 gap-3 mt-4">
                {GATE_LABELS.map((g) => {
                  const val = d.mandatoryGates[g.key];
                  return (
                    <div key={g.key} className={`rounded-2xl border p-3 ${val.status === 'Fail' ? 'border-red-300 bg-red-50' : val.status === 'Pass' ? 'border-green-200 bg-green-50' : 'bg-[#F7F5EC]'}`}>
                      <div className="flex justify-between gap-2">
                        <b className="text-sm">{g.label}</b>
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${val.status === 'Fail' ? 'bg-red-600 text-white' : val.status === 'Pass' ? 'bg-green-600 text-white' : 'bg-black text-white'}`}>{val.status}</span>
                      </div>
                      <p className="text-xs text-[var(--muted)] mt-1">{g.desc}</p>
                      <p className="text-[13px] mt-2 [overflow-wrap:anywhere]">{val.reason || '—'}</p>
                      <div className="flex gap-1.5 mt-3">
                        {(['Pass', 'Fail', 'Pending'] as Os06GateStatus[]).map((s) => (
                          <button key={s} disabled={busy} onClick={() => setGate(g.key, s)} className={`flex-1 py-1.5 rounded-lg text-xs font-bold border ${val.status === s ? 'bg-black text-white' : 'bg-white'}`}>
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-3 flex gap-2 text-xs font-mono2">
                <Eye size={14} /> Example: VID-1015 Privacy Fail blocks Accept even at 95.
              </div>
            </div>

            <div className="card mt-4 p-4 sm:p-5">
              <h3 className="font-head font-extrabold">Pipeline timeline</h3>
              <div className="flex items-center gap-1 mt-4 overflow-x-auto pb-1">
                {STAGES.map((s, i) => {
                  const done = i <= activeStage;
                  const isCurrent = i === activeStage && d.status !== 'Packaged';
                  return (
                    <React.Fragment key={s}>
                      <div className="flex flex-col items-center shrink-0">
                        <div className={`w-8 h-8 rounded-full grid place-items-center text-xs font-bold ${done ? 'bg-black text-white' : 'bg-gray-200'}`}>{done ? '✓' : i + 1}</div>
                        <span className={`text-[10px] font-mono2 mt-1 ${isCurrent ? 'font-bold' : 'text-[var(--muted)]'}`}>{s}</span>
                      </div>
                      {i < 4 && <div className={`h-0.5 flex-1 min-w-[18px] ${i < activeStage ? 'bg-black' : 'bg-gray-200'}`} />}
                    </React.Fragment>
                  );
                })}
              </div>
              <p className="text-xs text-[var(--muted)] mt-3">Rejected keeps its reason. Reshoot returns to OS 05 Studio with a to-do and version +1.</p>
            </div>
          </section>

          <aside className="w-full xl:w-[350px] shrink-0 space-y-4">
            <section className="card p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <FileCheck2 />
                <h2 className="font-head font-extrabold text-lg">HumanQA Review</h2>
              </div>
              <p className="text-xs text-[var(--muted)] mt-1">Confirm or override AutoQA. Reviewer sees MF-XXXX only.</p>
              <label className="block mt-4 text-xs font-mono2">
                CONFIRM / OVERRIDE SCORE <input type="number" min={0} max={100} value={humanScore} onChange={(e) => setHumanScore(e.target.value)} placeholder={`AutoQA ${d.autoQa.total}`} className="mt-1 w-full border rounded-xl px-3 py-2.5 text-sm" />
              </label>
              <div className="mt-2 flex gap-2">
                <button onClick={() => setHumanScore(String(d.autoQa.total))} className="flex-1 border rounded-xl py-2 text-xs font-bold">
                  Confirm AutoQA
                </button>
                <button onClick={() => setHumanScore('88')} className="flex-1 border rounded-xl py-2 text-xs font-bold">
                  Use 88 example
                </button>
              </div>
              <label className="block mt-3 text-xs font-mono2">
                NOTES <textarea value={humanNotes} onChange={(e) => setHumanNotes(e.target.value)} rows={3} placeholder="What did you check?" className="mt-1 w-full border rounded-xl px-3 py-2.5 text-sm" />
              </label>
              <button disabled={busy} onClick={saveHuman} className="mt-3 w-full bg-black text-white rounded-xl py-3 font-bold text-sm">
                Save HumanQA
              </button>
              <button disabled={busy} onClick={sendToBuyer} className="mt-2 w-full bg-[var(--yellow)] rounded-xl py-3 font-bold text-sm flex justify-center gap-1 items-center">
                Send to BuyerQA <ArrowRight size={16} />
              </button>
              <p className="text-[11px] text-[var(--muted)] mt-3">
                Saved: reviewer {d.humanQa.reviewerCode || 'QA-01'} · score {d.humanQa.score ?? '—'} · notes {d.humanQa.notes ? 'on file' : 'none'}
              </p>
            </section>

            <section className="card p-4 sm:p-5 border-2 !border-black">
              <h2 className="font-head font-extrabold text-lg">BuyerQA Decision</h2>
              <p className="text-xs text-[var(--muted)] mt-1">Reason required for Reject / Reshoot.</p>
              <label className="block mt-4 text-xs font-mono2">
                REASON <textarea value={buyerReason} onChange={(e) => setBuyerReason(e.target.value)} rows={3} placeholder="e.g. Hands not visible at 01:23" className="mt-1 w-full border rounded-xl px-3 py-2.5 text-sm" />
              </label>
              <label className="block mt-3 text-xs font-mono2">
                RESHOOT TO-DO (for Reshoot) <textarea value={reshootTodo} onChange={(e) => setReshootTodo(e.target.value)} rows={2} placeholder="What must be re-shot?" className="mt-1 w-full border rounded-xl px-3 py-2.5 text-sm" />
              </label>
              {(anyFail || !gates.canAccept) && (
                <div className="mt-3 bg-red-50 border border-red-200 text-red-700 rounded-xl p-3 text-xs font-bold flex gap-2">
                  <AlertTriangle size={15} /> Accept disabled — {gates.blockers[0] || 'a mandatory gate failed.'}
                </div>
              )}
              <div className="grid gap-2 mt-3">
                <button disabled={busy || anyFail || !gates.canAccept || d.status === 'Packaged'} onClick={() => buyerDecision('Accept')} className="bg-[#0FA35A] text-white rounded-xl py-3 font-bold text-sm flex justify-center gap-2">
                  <CheckCircle2 size={18} /> Accept → Packaged
                </button>
                <button disabled={busy} onClick={() => buyerDecision('Reject')} className="bg-[#FF2D2D] text-white rounded-xl py-3 font-bold text-sm flex justify-center gap-2">
                  <XCircle size={18} /> Reject
                </button>
                <button disabled={busy} onClick={() => buyerDecision('Reshoot')} className="bg-black text-white rounded-xl py-3 font-bold text-sm flex justify-center gap-2">
                  <RotateCcw size={18} /> Reshoot → OS 05 · v{d.version + 1}
                </button>
              </div>
              <div className="mt-4 bg-[#F7F5EC] rounded-xl p-3 text-xs">
                <div className="font-mono2 text-[10px] text-[var(--muted)]">CURRENT DECISION</div>
                <b>{uiDecision(d.buyerDecision.decision) || 'Pending'}</b>
                <p className="mt-1 [overflow-wrap:anywhere]">{d.buyerDecision.reason || 'No reason saved yet.'}</p>
                {d.buyerDecision.reshootTodo && (
                  <p className="mt-2">
                    <b>To-do:</b> {d.buyerDecision.reshootTodo}
                  </p>
                )}
              </div>
            </section>

            <section className="rounded-[24px] bg-black text-white p-4 flex gap-3">
              <Lock className="shrink-0 text-[#FFE600]" />
              <div>
                <h3 className="font-head font-bold text-sm">Privacy in this view</h3>
                <p className="text-xs text-white/75 mt-1">Buyer sees contributor code, score and gates only. No legal name, display name, phone, email or face identifier.</p>
                <p className="text-[11px] font-mono2 text-white/60 mt-2 flex gap-1 items-center">
                  <Clock3 size={12} /> {inQaLabel} in QA · Updated {new Date(d.updatedAt).toLocaleDateString()}
                </p>
              </div>
            </section>
          </aside>
        </div>
      </main>
      <footer className="max-w-[1560px] mx-auto px-4 sm:px-6 pb-8 text-xs text-[var(--muted)] flex flex-col sm:flex-row justify-between gap-2">
        <span>MyFace Physical AI Data Exchange × AiKOVA — OS 06 QA + Validation</span>
        <span>Fail is not a low score. It is a block.</span>
      </footer>
    </div>
  );
}
