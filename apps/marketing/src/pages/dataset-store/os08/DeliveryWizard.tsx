import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, Check, ChevronRight, HelpCircle, ShieldCheck, Sparkles, Truck, X } from 'lucide-react';
import type { BuyerDelivery } from '../../../lib/os08/schema';
import type { DigitalBlueprint } from '../../../lib/os08/blueprint';
import ProcessAnalysisPanel from '../shared/ProcessAnalysisPanel';
import SaveProgressButton from '../shared/SaveProgressButton';
import { fmt } from '../os05/captureCopy';
import { CHECK_LABELS, COPY, LANGS, type Lang } from './deliverCopy';

type Stage = 'permission' | 'pack' | 'checks' | 'confirm' | 'issue' | 'done';
type CheckRow = { key: string; label: string; pass: boolean; detail: string };

type Props = {
  delivery: BuyerDelivery;
  videoId: string;
  lang: Lang;
  busy: boolean;
  receivedFromPack: boolean;
  hideBuyer: boolean;
  qaScore: number;
  durationSec: number;
  checksum: string;
  onLang: (l: Lang) => void;
  onVerify: () => Promise<CheckRow[]>;
  onConfirm: () => Promise<void>;
  onIssue: () => Promise<DigitalBlueprint>;
};

export default function DeliveryWizard({
  delivery,
  videoId,
  lang,
  busy,
  receivedFromPack,
  hideBuyer,
  qaScore,
  durationSec,
  checksum,
  onLang,
  onVerify,
  onConfirm,
  onIssue,
}: Props) {
  const tr = COPY[lang];
  const [stage, setStage] = useState<Stage>('permission');
  const [permission, setPermission] = useState<null | 'yes' | 'no'>(null);
  const [ticks, setTicks] = useState([false, false, false, false]);
  const [checks, setChecks] = useState<CheckRow[]>([]);
  const [checking, setChecking] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [err, setErr] = useState('');
  const [blueprint, setBlueprint] = useState<DigitalBlueprint | null>(null);
  const [issuing, setIssuing] = useState(false);
  const allTicks = ticks.every(Boolean);
  const allPass = checks.length > 0 && checks.every((c) => c.pass);
  const ranChecks = useRef(false);

  useEffect(() => {
    setStage('permission');
    setPermission(null);
    setTicks([false, false, false, false]);
    setChecks([]);
    setErr('');
    setBlueprint(null);
    ranChecks.current = false;
  }, [delivery.deliveryId, videoId]);

  const start = () => {
    setPermission('yes');
    setStage('pack');
  };

  const runChecks = async () => {
    setChecking(true);
    setErr('');
    setChecks([]);
    try {
      const rows = await onVerify();
      let n = 0;
      const iv = window.setInterval(() => {
        n += 1;
        setChecks(rows.slice(0, n));
        if (n >= rows.length) window.clearInterval(iv);
      }, 220);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Could not verify.');
    }
    setChecking(false);
  };

  useEffect(() => {
    if (stage !== 'checks' || ranChecks.current) return;
    ranChecks.current = true;
    void runChecks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const confirm = async () => {
    setErr('');
    try {
      await onConfirm();
      setStage('issue');
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Could not confirm.');
    }
  };

  const issue = async () => {
    setErr('');
    setIssuing(true);
    try {
      const bp = await onIssue();
      setBlueprint(bp);
      setStage('done');
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Could not issue certificate.');
    }
    setIssuing(false);
  };

  const stepIdx = stage === 'permission' ? 0 : stage === 'pack' ? 1 : stage === 'checks' ? 2 : stage === 'confirm' ? 3 : stage === 'issue' ? 4 : 5;
  const ownFiles = delivery.files.filter((f) => f.videoId === videoId) || delivery.files.slice(0, 1);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold tracking-[0.18em] text-white/60">OS 08 · DELIVERY WIZARD</p>
          <h2 className="font-head mt-1 text-2xl font-extrabold leading-tight [overflow-wrap:anywhere]">{delivery.taskName}</h2>
          <p className="mt-1 text-sm text-[#B9B0D6]">
            {delivery.deliveryId} · {videoId} · QA {qaScore}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {receivedFromPack ? <span className="rounded-full bg-[#8FFF4A] px-3 py-1 text-[11px] font-extrabold text-[#0b0b1e]">Received from Packaging</span> : null}
          <div className="flex overflow-hidden rounded-full border border-white/12 bg-white/[0.04]" role="group" aria-label="Language">
            {LANGS.map((l) => (
              <button key={l.id} type="button" onClick={() => onLang(l.id)} className={`px-2.5 py-1.5 text-[11px] font-extrabold ${lang === l.id ? 'bg-[#8FFF4A] text-[#0b0b1e]' : 'text-white/60'}`}>
                {l.label}
              </button>
            ))}
          </div>
          <SaveProgressButton
            snapshot={{
              os: 'OS 08',
              stage,
              title: `${videoId} • Delivery ${stage}`,
              desc: `${delivery.taskName}. ${delivery.deliveryId}. Checks + blueprint in progress.`,
              videoId,
              taskName: delivery.taskName,
              contributorCode: delivery.files.find((f) => f.videoId === videoId)?.contributorCode || delivery.files[0]?.contributorCode || '',
              href: '/dataset-store/os08',
            }}
          />
          <button type="button" onClick={() => setHelpOpen(true)} className="grid h-10 w-10 place-items-center rounded-full border border-white/15" aria-label="Help">
            <HelpCircle size={18} />
          </button>
        </div>
      </div>

      <section className="mt-4">
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {['Capture', 'QA', 'Packaging', 'Delivery', 'Payment', 'Legal Proof'].map((s, i) => (
            <div
              key={s}
              className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-[13px] font-bold ${i === 3 ? 'border-[#8FFF4A] bg-[#8FFF4A] text-[#0b0b1e]' : i < 3 ? 'border-white/20 bg-white/10' : 'border-white/10 bg-white/[0.04] text-[#8E86AD]'}`}
            >
              <span className="grid h-5 w-5 place-items-center rounded-full bg-black/20 text-[11px]">{i < 3 ? '✓' : i + 1}</span>
              {s}
              {i === 3 ? ' — You are here' : ''}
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
              <span className="rounded-full border border-[#8FFF4A]/40 bg-[#8FFF4A]/10 px-2 py-0.5 text-[11px] font-extrabold text-[#8FFF4A]">DELIVERY COMPANION</span>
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
          <h3 className="font-head text-lg font-extrabold">{tr.pack}</h3>
          <p className="mt-1 text-sm text-[#B9B0D6]">
            {delivery.packageCode} · {delivery.licence} · {hideBuyer ? 'Buyer hidden' : delivery.buyerCompany || '[Buyer]'}
          </p>
          <div className="mt-3">
            <ProcessAnalysisPanel
              kind="delivery"
              title={videoId}
              subtitle={`${delivery.packageCode} · from Packaging`}
              rows={[
                { k: 'QA score', v: `${qaScore}/100`, ok: qaScore >= 85 },
                { k: 'Duration', v: fmt(durationSec) },
                { k: 'Checksum', v: checksum.slice(0, 22) + '…' },
                { k: 'Status', v: delivery.status, ok: delivery.status === 'Confirmed' || delivery.status === 'Ready' },
              ]}
            />
          </div>
          <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
            <div className="rounded-xl bg-white/5 p-3">
              <dt className="text-[11px] font-bold text-[#8E86AD]">QA SCORE</dt>
              <dd className="font-extrabold text-[#8FFF4A]">{qaScore}/100</dd>
            </div>
            <div className="rounded-xl bg-white/5 p-3">
              <dt className="text-[11px] font-bold text-[#8E86AD]">DURATION</dt>
              <dd className="font-extrabold">{fmt(durationSec)}</dd>
            </div>
            <div className="rounded-xl bg-white/5 p-3 sm:col-span-2">
              <dt className="text-[11px] font-bold text-[#8E86AD]">CHECKSUM</dt>
              <dd className="mt-1 font-mono2 text-[11px] [overflow-wrap:anywhere]">{checksum}</dd>
            </div>
          </dl>
          {stage === 'pack' && (
            <button type="button" className="btn-lime mt-4 w-full px-4 py-3" onClick={() => setStage('checks')}>
              {tr.next}
            </button>
          )}
        </section>
      )}

      {(stage === 'checks' || stage === 'confirm' || stage === 'issue' || stage === 'done') && (
        <section className="glass card mt-4 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-head text-lg font-extrabold">{tr.checks}</h3>
            <ShieldCheck className="text-[#8FFF4A]" size={20} />
          </div>
          <div className="mt-4 space-y-2">
            {(checks.length ? checks : CHECK_LABELS.map((c) => ({ key: c.key, label: c.label, pass: false, detail: checking ? 'Checking…' : 'Waiting…' }))).map((c) => (
              <div key={c.key} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm">
                {checks.length ? (
                  c.pass ? (
                    <Check className="mt-0.5 shrink-0 text-[#8FFF4A]" size={18} />
                  ) : (
                    <X className="mt-0.5 shrink-0 text-red-400" size={18} />
                  )
                ) : (
                  <span className="mt-1 h-3 w-3 shrink-0 rounded-full bg-white/20" />
                )}
                <div>
                  <p className="font-bold">{c.label}</p>
                  <p className="text-xs text-[#8E86AD]">{c.detail}</p>
                </div>
              </div>
            ))}
          </div>
          {stage === 'checks' && (
            <div className="mt-4 flex gap-2">
              <button type="button" className="btn-ghost flex-1 px-4 py-3" onClick={() => setStage('pack')}>
                {tr.back}
              </button>
              <button type="button" className="btn-lime flex-1 px-4 py-3" disabled={!allPass} onClick={() => setStage('confirm')}>
                {tr.next}
              </button>
            </div>
          )}
        </section>
      )}

      {(stage === 'confirm' || stage === 'issue' || stage === 'done') && (
        <section className="glass card mt-4 p-4 sm:p-5">
          <h3 className="font-head text-lg font-extrabold">{tr.confirm}</h3>
          <p className="mt-2 text-sm text-[#B9B0D6]">Your take stays in the sealed pack. Contributor view never shows a signed buyer download.</p>
          <div className="mt-4 space-y-2">
            {[tr.tickChecksum, tr.tickLicence, tr.tickOriginal, tr.tickPay].map((label, i) => (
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
          {stage === 'confirm' && (
            <button type="button" className="btn-lime mt-4 w-full px-4 py-3" disabled={!allTicks || busy} onClick={() => void confirm()}>
              {busy ? 'Saving…' : tr.confirmDel}
            </button>
          )}
          {err && stage === 'confirm' && <p className="mt-3 text-sm font-bold text-red-300">{err}</p>}
        </section>
      )}

      {(stage === 'issue' || stage === 'done') && (
        <section className="glass card mt-4 p-4 sm:p-5">
          <h3 className="font-head flex items-center gap-2 text-lg font-extrabold">
            <Sparkles size={18} className="text-[#FFE600]" /> {tr.issue}
          </h3>
          <p className="mt-2 text-sm text-[#B9B0D6]">MICA writes licence, process data and proof hashes into a workforce-style blueprint — same layout as Account.</p>
          {ownFiles.length ? (
            <p className="mt-2 text-[11px] text-[#8E86AD]">
              {ownFiles.length} file{ownFiles.length === 1 ? '' : 's'} in this delivery for this take.
            </p>
          ) : null}
          {stage === 'issue' && (
            <button type="button" className="btn-lime mt-4 w-full px-4 py-3" disabled={issuing} onClick={() => void issue()}>
              {issuing ? 'Issuing…' : tr.issueCert}
            </button>
          )}
          {err && stage === 'issue' && <p className="mt-3 text-sm font-bold text-red-300">{err}</p>}
        </section>
      )}

      {stage === 'done' && blueprint && (
        <section className="glass card mt-4 p-6 text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#8FFF4A] text-[#0b0b1e]">
            <Sparkles size={28} />
          </div>
          <h3 className="font-head mt-4 text-2xl font-extrabold">{tr.done}</h3>
          <p className="mt-2 text-sm text-[#B9B0D6]">
            {blueprint.certificateId} · {videoId} · evidence record only, not a court guarantee.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link to={`${blueprint.verifyPath}&user=${encodeURIComponent(blueprint.contributorCode)}`} className="btn-lime inline-flex items-center gap-2 px-5 py-3">
              <Truck size={16} /> {tr.viewCert}
            </Link>
            <Link to={`/dataset-store/os09?id=pay-handoff&user=${encodeURIComponent(blueprint.contributorCode)}`} className="btn-lime px-5 py-3">
              Open Payment — MICA will build the invoice
            </Link>
            <Link to="/dataset-store/os07" className="btn-ghost px-5 py-3">
              Back to Packaging
            </Link>
          </div>
        </section>
      )}

      <p className="mt-6 flex flex-wrap gap-3 text-xs text-[#8E86AD]">
        <span className="flex items-center gap-1">
          <ShieldCheck size={14} /> Original is never changed
        </span>
        <span>Contributor view — MF-XXXX only</span>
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
