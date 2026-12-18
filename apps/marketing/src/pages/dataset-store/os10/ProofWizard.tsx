import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bot, Check, ChevronRight, CircleAlert, CircleCheck, HelpCircle, ShieldCheck, Sparkles, X } from 'lucide-react';
import type { EvidenceCert } from '../../../lib/os10/evidenceCert';
import type { LegalHandoff } from '../../../lib/os10/legalHandoff';
import { GENESIS, type LegalCertificate, type LegalProof, type Os10ProofType } from '../../../lib/os10/schema';
import ProcessAnalysisPanel from '../shared/ProcessAnalysisPanel';
import SaveProgressButton from '../shared/SaveProgressButton';
import { COPY, LANGS, type Lang } from './legalCopy';

type Stage = 'permission' | 'chain' | 'verify' | 'ticks' | 'issue' | 'done';

const PIPE = ['Capture', 'QA', 'Packaging', 'Delivery', 'Payment', 'Legal Proof'];
const STEPS: Os10ProofType[] = ['Consent', 'Capture', 'QA', 'Package', 'Delivery', 'Payment'];

type Props = {
  taskName: string;
  packageCode: string;
  contributorCode: string;
  chain: LegalProof[];
  cert: LegalCertificate | null;
  lang: Lang;
  busy: boolean;
  receivedFromPay: boolean;
  preview: boolean;
  handoff: LegalHandoff | null;
  onLang: (l: Lang) => void;
  onVerify: () => Promise<{ verified: boolean; failures: string[] }>;
  onIssue: () => Promise<EvidenceCert>;
};

export default function ProofWizard({
  taskName,
  packageCode,
  contributorCode,
  chain,
  cert,
  lang,
  busy,
  receivedFromPay,
  preview,
  handoff,
  onLang,
  onVerify,
  onIssue,
}: Props) {
  const tr = COPY[lang];
  const navigate = useNavigate();
  const [stage, setStage] = useState<Stage>('permission');
  const [permission, setPermission] = useState<null | 'yes' | 'no'>(null);
  const [shown, setShown] = useState(0);
  const [ticks, setTicks] = useState([false, false, false, false]);
  const [helpOpen, setHelpOpen] = useState(false);
  const [err, setErr] = useState('');
  const [result, setResult] = useState<{ verified: boolean; failures: string[] } | null>(null);
  const [evidence, setEvidence] = useState<EvidenceCert | null>(null);
  const [checking, setChecking] = useState(false);
  const allTicks = ticks.every(Boolean);
  const ran = useRef(false);
  const videoId = handoff?.videoId || chain[0]?.linkedId || packageCode;
  const ordered = [...chain].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.proofId.localeCompare(b.proofId));
  const byType = Object.fromEntries(ordered.map((p) => [p.proofType, p])) as Partial<Record<Os10ProofType, LegalProof>>;
  const last = ordered[ordered.length - 1];

  useEffect(() => {
    setStage('permission');
    setPermission(null);
    setShown(0);
    setTicks([false, false, false, false]);
    setErr('');
    setResult(null);
    setEvidence(null);
    ran.current = false;
  }, [packageCode, videoId]);

  const start = () => {
    setPermission('yes');
    setStage('chain');
  };

  useEffect(() => {
    if (stage !== 'chain') return;
    setShown(0);
    let n = 0;
    const iv = window.setInterval(() => {
      n += 1;
      setShown(n);
      if (n >= STEPS.length) window.clearInterval(iv);
    }, 180);
    return () => window.clearInterval(iv);
  }, [stage, packageCode]);

  const runVerify = async () => {
    setChecking(true);
    setErr('');
    try {
      const v = await onVerify();
      setResult(v);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Could not verify.');
    }
    setChecking(false);
  };

  useEffect(() => {
    if (stage !== 'verify' || ran.current) return;
    ran.current = true;
    void runVerify();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const issue = async () => {
    setErr('');
    try {
      const row = await onIssue();
      setEvidence(row);
      setStage('done');
      if (row.verifyPath) navigate(row.verifyPath);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Could not prepare certificate.');
    }
  };

  const stepIdx = stage === 'permission' ? 0 : stage === 'chain' ? 1 : stage === 'verify' ? 2 : stage === 'ticks' ? 3 : stage === 'issue' ? 4 : 5;
  const verified = result?.verified ?? (ordered.length > 0 && ordered.every((p) => p.status === 'Verified') && ordered[0]?.previousHash === GENESIS);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold tracking-[0.18em] text-white/60">OS 10 · LEGAL PROOF WIZARD</p>
          <h2 className="font-head mt-1 text-2xl font-extrabold leading-tight [overflow-wrap:anywhere]">{taskName}</h2>
          <p className="mt-1 text-sm text-[#B9B0D6]">
            {packageCode} · {contributorCode} · {ordered.length} proofs
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {receivedFromPay ? <span className="rounded-full bg-[#8FFF4A] px-3 py-1 text-[11px] font-extrabold text-[#0b0b1e]">Received from Payment</span> : null}
          {preview ? (
            <span className="rounded-full px-3 py-1 text-[11px] font-extrabold" style={{ background: 'rgba(255,230,0,.16)', color: '#FFE600' }}>
              Preview
            </span>
          ) : null}
          <div className="flex overflow-hidden rounded-full border border-white/12 bg-white/[0.04]" role="group" aria-label="Language">
            {LANGS.map((l) => (
              <button key={l.id} type="button" onClick={() => onLang(l.id)} className={`px-2.5 py-1.5 text-[11px] font-extrabold ${lang === l.id ? 'bg-[#8FFF4A] text-[#0b0b1e]' : 'text-white/60'}`}>
                {l.label}
              </button>
            ))}
          </div>
          <SaveProgressButton
            snapshot={{
              os: 'OS 10',
              stage,
              title: `${videoId} • Legal ${stage}`,
              desc: `${taskName}. ${packageCode}. Hashes and codes only.`,
              videoId,
              taskName,
              contributorCode,
              href: '/dataset-store/os10',
            }}
          />
          <button type="button" onClick={() => setHelpOpen(true)} className="grid h-10 w-10 place-items-center rounded-full border border-white/15" aria-label="Help">
            <HelpCircle size={18} />
          </button>
        </div>
      </div>

      <section className="mt-4">
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {PIPE.map((s, i) => (
            <div
              key={s}
              className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-[13px] font-bold ${i === 5 ? 'border-[#8FFF4A] bg-[#8FFF4A] text-[#0b0b1e]' : i < 5 ? 'border-white/20 bg-white/10' : 'border-white/10 bg-white/[0.04] text-[#8E86AD]'}`}
            >
              <span className="grid h-5 w-5 place-items-center rounded-full bg-black/20 text-[11px]">{i < 5 ? '✓' : i + 1}</span>
              {s}
              {i === 5 ? ' — You are here' : ''}
              {i < 5 && <ChevronRight size={14} className="opacity-60" />}
            </div>
          ))}
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-black/40">
          <div className="h-full rounded-full bg-[#8FFF4A] transition-all" style={{ width: `${Math.max(12, stepIdx * 18)}%` }} />
        </div>
      </section>

      <section className="glass card mt-5 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#8FFF4A] text-[#0b0b1e]">
            <Bot size={24} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-head text-xl font-extrabold">MICA</h3>
              <span className="rounded-full border border-[#8FFF4A]/40 bg-[#8FFF4A]/10 px-2 py-0.5 text-[11px] font-extrabold text-[#8FFF4A]">LEGAL COMPANION</span>
            </div>
            <p className="mt-1 text-[16px] font-semibold leading-snug [overflow-wrap:anywhere]">{tr.title}</p>
          </div>
        </div>
        {permission === null && (
          <div className="wizard-script mt-4 rounded-2xl p-4">
            <p className="text-[16px] leading-relaxed">{tr.body}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button type="button" className="btn-lime px-4 py-3" onClick={start}>
                {tr.yes}
              </button>
              <button type="button" className="btn-ghost px-4 py-3 text-[#0b0b1e]" onClick={() => setPermission('no')}>
                {tr.no}
              </button>
            </div>
          </div>
        )}
        {permission === 'no' && (
          <div className="mt-4 space-y-3">
            <div className="wizard-script rounded-2xl p-4 font-semibold">{tr.waiting}</div>
            <button type="button" className="btn-lime px-4 py-3" onClick={start}>
              {tr.start}
            </button>
          </div>
        )}
        {permission === 'yes' && <div className="wizard-script mt-4 rounded-2xl p-4 font-semibold leading-relaxed">{tr.thanks}</div>}
      </section>

      {stage !== 'permission' && (
        <section className="glass card mt-4 p-4 sm:p-5">
          <h3 className="font-head text-lg font-extrabold">{tr.chain}</h3>
          <p className="mt-1 text-sm text-[#B9B0D6]">Consent → Payment. Hashes and codes only. Buyer hidden.</p>
          <div className="mt-3">
            <ProcessAnalysisPanel
              kind="legal"
              title="Chain analysis"
              subtitle="No video playback on Legal Proof."
              rows={[
                { k: 'Proofs', v: String(ordered.length) },
                { k: 'Latest', v: last?.proofId || '—' },
                { k: 'Chain', v: verified ? 'Verified' : 'Not verified', ok: verified },
                { k: 'Certificate', v: cert?.certificateId || evidence?.certificateId || 'Not issued' },
              ]}
            />
          </div>
          <ol className="mt-4 space-y-2">
            {STEPS.slice(0, Math.max(shown, 1)).map((step, i) => {
              const hit = byType[step];
              const ok = hit?.status === 'Verified';
              return (
                <li key={step} className={`flex items-start gap-3 rounded-2xl border p-3 ${ok ? 'border-[#8FFF4A]/40 bg-[#8FFF4A]/8' : hit ? 'border-red-400/30 bg-red-500/10' : 'border-white/10 bg-white/5'}`}>
                  <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full ${ok ? 'bg-[#8FFF4A] text-[#0b0b1e]' : 'bg-white/10'}`}>{ok ? <Check size={16} /> : i + 1}</span>
                  <span className="min-w-0">
                    <span className="block text-sm font-extrabold">{step}</span>
                    <span className="block text-[11px] text-[#B9B0D6]">{hit ? `${hit.proofId} · ${hit.status}` : 'Awaiting this stage'}</span>
                    {hit ? <span className="mt-1 block font-mono2 text-[10px] text-white/45 hash">{hit.hash.slice(0, 28)}…</span> : null}
                  </span>
                </li>
              );
            })}
          </ol>
          {stage === 'chain' && (
            <button type="button" className="btn-lime mt-4 w-full px-4 py-3" onClick={() => setStage('verify')}>
              {tr.next}
            </button>
          )}
        </section>
      )}

      {(stage === 'verify' || stage === 'ticks' || stage === 'issue' || stage === 'done') && (
        <section className="glass card mt-4 p-4 sm:p-5">
          <h3 className="font-head text-lg font-extrabold">{tr.verify}</h3>
          <p className="mt-1 text-sm text-[#B9B0D6]">Previous hash matches · checksum matches · timestamps in order · no tamper.</p>
          {checking && <p className="mt-3 text-sm text-[#B9B0D6]">MICA is reading the chain…</p>}
          {result && (
            <div className={`mt-3 rounded-2xl border p-3 ${result.verified ? 'border-[#8FFF4A]/50 bg-[#8FFF4A]/10' : 'border-red-500/50 bg-red-500/10'}`}>
              <div className="flex items-center gap-2 font-bold">
                {result.verified ? <CircleCheck className="text-[#8FFF4A]" /> : <CircleAlert className="text-red-400" />}
                {result.verified ? 'Verified — chain holds' : 'Not verified'}
              </div>
              {result.failures.length > 0 && <p className="mt-1 text-sm">{result.failures.join(' · ')}</p>}
              <p className="font-mono2 mt-1 text-[10px] hash text-white/50">{ordered.map((p) => p.hash.slice(0, 8)).join(' → ')}</p>
            </div>
          )}
          {stage === 'verify' && (
            <div className="mt-4 flex gap-2">
              <button type="button" className="btn-ghost flex-1 px-4 py-3" onClick={() => setStage('chain')}>
                {tr.back}
              </button>
              <button type="button" className="btn-lime flex-1 px-4 py-3" disabled={!result} onClick={() => setStage('ticks')}>
                {tr.next}
              </button>
            </div>
          )}
        </section>
      )}

      {(stage === 'ticks' || stage === 'issue' || stage === 'done') && (
        <section className="glass card mt-4 p-4 sm:p-5">
          <h3 className="font-head text-lg font-extrabold">{tr.ticks}</h3>
          <div className="mt-4 space-y-2">
            {[tr.tickHash, tr.tickCourt, tr.tickPay, tr.tickPii].map((label, i) => (
              <button
                key={label}
                type="button"
                onClick={() => setTicks((p) => p.map((v, j) => (j === i ? !v : v)))}
                className={`flex min-h-[52px] w-full items-center gap-3 rounded-2xl border-2 px-4 text-left text-sm font-bold ${ticks[i] ? 'border-[#8FFF4A] bg-[#8FFF4A] text-[#0b0b1e]' : 'border-white/12 bg-white/5'}`}
              >
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${ticks[i] ? 'bg-[#0b0b1e] text-[#8FFF4A]' : 'border border-white/20'}`}>{ticks[i] && <Check size={16} />}</span>
                {label}
              </button>
            ))}
          </div>
          {stage === 'ticks' && (
            <div className="mt-4 flex gap-2">
              <button type="button" className="btn-ghost flex-1 px-4 py-3" onClick={() => setStage('verify')}>
                {tr.back}
              </button>
              <button type="button" className="btn-lime flex-1 px-4 py-3" disabled={!allTicks} onClick={() => setStage('issue')}>
                {tr.next}
              </button>
            </div>
          )}
        </section>
      )}

      {(stage === 'issue' || stage === 'done') && (
        <section className="glass card mt-4 p-4 sm:p-5">
          <h3 className="font-head flex items-center gap-2 text-lg font-extrabold">
            <ShieldCheck size={18} className="text-[#FFE600]" /> {tr.issue}
          </h3>
          <p className="mt-2 text-sm text-[#B9B0D6]">MICA writes the full digital certificate (QR, hashes, licences) and sends the completed task to main system admin for final review and eligible-hours allocation.</p>
          {stage === 'issue' && (
            <button type="button" className="btn-lime mt-4 w-full px-4 py-3" disabled={busy || !result} onClick={() => void issue()}>
              {busy ? 'Preparing…' : tr.build}
            </button>
          )}
          {err && <p className="mt-3 text-sm font-bold text-red-300">{err}</p>}
        </section>
      )}

      {stage === 'done' && evidence && (
        <section className="glass card mt-4 p-6 text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#8FFF4A] text-[#0b0b1e]">
            <Sparkles size={28} />
          </div>
          <h3 className="font-head mt-4 text-2xl font-extrabold">{tr.done}</h3>
          <p className="mt-2 text-sm text-[#B9B0D6]">
            {evidence.certificateId} · sent to main system admin · evidence only.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link to={evidence.verifyPath} className="btn-lime inline-flex items-center gap-2 px-5 py-3">
              <ShieldCheck size={16} /> {tr.view}
            </Link>
            <Link to="/dataset-store/os10/certificates" className="btn-ghost px-5 py-3">
              Saved certs
            </Link>
          </div>
        </section>
      )}

      <p className="mt-6 flex flex-wrap gap-3 text-xs text-[#8E86AD]">
        <span className="flex items-center gap-1">
          <ShieldCheck size={14} /> Evidence record — not a court guarantee
        </span>
        <span>Eligible hours only · no cash-out · buyer hidden</span>
      </p>

      {helpOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Help">
          <div className="flex min-h-full items-center justify-center">
            <div className="w-full max-w-[560px] rounded-3xl bg-[#F6F3FF] p-6 text-[#0b0b1e]">
              <div className="flex items-start justify-between gap-3">
                <div className="flex gap-3">
                  <span className="grid h-12 w-12 place-items-center rounded-full bg-[#8FFF4A] font-black">M</span>
                  <div>
                    <h2 className="font-head text-2xl font-extrabold">{tr.helpTitle}</h2>
                    <ol className="mt-3 list-decimal space-y-2 pl-5 text-[15px]">
                      <li>{tr.help1}</li>
                      <li>{tr.help2}</li>
                      <li>{tr.help3}</li>
                      <li>{tr.help4}</li>
                    </ol>
                  </div>
                </div>
                <button type="button" onClick={() => setHelpOpen(false)} className="grid h-10 w-10 place-items-center rounded-full border border-black/15" aria-label="Close help">
                  <X />
                </button>
              </div>
              <button type="button" className="btn-lime mt-5 w-full py-3" onClick={() => setHelpOpen(false)}>
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
