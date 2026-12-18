import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bot,
  Check,
  ChevronRight,
  HelpCircle,
  Lock,
  Package,
  ShieldCheck,
  Sparkles,
  Truck,
  X,
} from 'lucide-react';
import type { DatasetPackage, PackagedQueueItem } from '../../../lib/os07/schema';
import ProcessAnalysisPanel from '../shared/ProcessAnalysisPanel';
import SaveProgressButton from '../shared/SaveProgressButton';
import { fmt } from '../os05/captureCopy';
import { CHECK_LABELS, COPY, LANGS, type Lang } from './packCopy';

type Stage = 'permission' | 'contents' | 'licence' | 'validate' | 'seal' | 'done';

type CheckRow = { key: string; label: string; pass: boolean; detail: string };

type Props = {
  video: PackagedQueueItem;
  pkg: DatasetPackage | null;
  lang: Lang;
  busy: boolean;
  receivedFromQa: boolean;
  hideBuyer: boolean;
  onLang: (l: Lang) => void;
  onValidate: () => Promise<CheckRow[]>;
  onConfirm: () => Promise<void>;
  onReady: () => Promise<void>;
};

export default function PackagingWizard({
  video,
  pkg,
  lang,
  busy,
  receivedFromQa,
  hideBuyer,
  onLang,
  onValidate,
  onConfirm,
  onReady,
}: Props) {
  const tr = COPY[lang];
  const [stage, setStage] = useState<Stage>('permission');
  const [permission, setPermission] = useState<null | 'yes' | 'no'>(null);
  const [ticks, setTicks] = useState([false, false, false, false]);
  const [checks, setChecks] = useState<CheckRow[]>([]);
  const [checking, setChecking] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [err, setErr] = useState('');
  const allTicks = ticks.every(Boolean);
  const allPass = checks.length > 0 && checks.every((c) => c.pass);
  const ranChecks = useRef(false);

  useEffect(() => {
    setStage('permission');
    setPermission(null);
    setTicks([false, false, false, false]);
    setChecks([]);
    setErr('');
    ranChecks.current = false;
  }, [video.videoId]);

  const start = () => {
    setPermission('yes');
    setStage('contents');
  };

  const runChecks = async () => {
    setChecking(true);
    setErr('');
    setChecks([]);
    try {
      const rows = await onValidate();
      let n = 0;
      const iv = window.setInterval(() => {
        n += 1;
        setChecks(rows.slice(0, n));
        if (n >= rows.length) window.clearInterval(iv);
      }, 220);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Could not validate.');
    }
    setChecking(false);
  };

  useEffect(() => {
    if (stage !== 'validate' || ranChecks.current) return;
    ranChecks.current = true;
    void runChecks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const confirm = async () => {
    setErr('');
    try {
      await onConfirm();
      setStage('done');
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Could not confirm.');
    }
  };

  const stepIdx = stage === 'permission' ? 0 : stage === 'contents' ? 1 : stage === 'licence' ? 2 : stage === 'validate' ? 3 : stage === 'seal' ? 4 : 5;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold tracking-[0.18em] text-white/60">OS 07 · PACKAGING WIZARD</p>
          <h2 className="font-head mt-1 text-2xl font-extrabold leading-tight [overflow-wrap:anywhere]">{video.taskName}</h2>
          <p className="mt-1 text-sm text-[#B9B0D6]">
            {video.videoId} · {video.contributorCode} · QA {video.qaScore}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {receivedFromQa ? <span className="rounded-full bg-[#8FFF4A] px-3 py-1 text-[11px] font-extrabold text-[#0b0b1e]">Received from QA</span> : null}
          <div className="flex overflow-hidden rounded-full border border-white/12 bg-white/[0.04]" role="group" aria-label="Language">
            {LANGS.map((l) => (
              <button key={l.id} type="button" onClick={() => onLang(l.id)} className={`px-2.5 py-1.5 text-[11px] font-extrabold ${lang === l.id ? 'bg-[#8FFF4A] text-[#0b0b1e]' : 'text-white/60'}`}>
                {l.label}
              </button>
            ))}
          </div>
          <SaveProgressButton
            snapshot={{
              os: 'OS 07',
              stage,
              title: `${video.videoId} • Pack ${stage}`,
              desc: `${video.taskName}. QA ${video.qaScore}. Licence + seal in progress.`,
              videoId: video.videoId,
              taskName: video.taskName,
              contributorCode: video.contributorCode,
              href: '/dataset-store/os07',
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
              className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-[13px] font-bold ${i === 2 ? 'border-[#8FFF4A] bg-[#8FFF4A] text-[#0b0b1e]' : i < 2 ? 'border-white/20 bg-white/10' : 'border-white/10 bg-white/[0.04] text-[#8E86AD]'}`}
            >
              <span className="grid h-5 w-5 place-items-center rounded-full bg-black/20 text-[11px]">{i < 2 ? '✓' : i + 1}</span>
              {s}
              {i === 2 ? ' — You are here' : ''}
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
              <span className="rounded-full border border-[#8FFF4A]/40 bg-[#8FFF4A]/10 px-2 py-0.5 text-[11px] font-extrabold text-[#8FFF4A]">PACKAGING COMPANION</span>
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
          <h3 className="font-head text-lg font-extrabold">{tr.contents}</h3>
          <p className="mt-1 text-sm text-[#B9B0D6]">Pack analysis — QA already watched the take. Original is never changed.</p>
          <div className="mt-3">
            <ProcessAnalysisPanel
              kind="pack"
              title={video.videoId}
              subtitle={`${video.taskName} · from QA`}
              rows={[
                { k: 'QA score', v: `${video.qaScore}/100`, ok: video.qaScore >= 85 },
                { k: 'Duration', v: fmt(video.durationSec) },
                { k: 'Checksum', v: video.checksum.slice(0, 22) + '…' },
                { k: 'Gates', v: `${video.gates.filter((g) => g.pass).length}/${video.gates.length} Pass`, ok: video.gates.every((g) => g.pass) },
              ]}
              bars={video.gates.map((g) => (g.pass ? 72 + (video.qaScore % 20) : 18))}
            />
          </div>
          <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
            <div className="rounded-xl bg-white/5 p-3">
              <dt className="text-[11px] font-bold text-[#8E86AD]">QA SCORE</dt>
              <dd className="font-extrabold text-[#8FFF4A]">{video.qaScore}/100</dd>
            </div>
            <div className="rounded-xl bg-white/5 p-3">
              <dt className="text-[11px] font-bold text-[#8E86AD]">DURATION</dt>
              <dd className="font-extrabold">{fmt(video.durationSec)}</dd>
            </div>
            <div className="rounded-xl bg-white/5 p-3 sm:col-span-2">
              <dt className="text-[11px] font-bold text-[#8E86AD]">GATES</dt>
              <dd className="mt-1 flex flex-wrap gap-1.5">
                {video.gates.map((g) => (
                  <span key={g.name} className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${g.pass ? 'bg-[#8FFF4A]/20 text-[#8FFF4A]' : 'bg-red-500/20 text-red-300'}`}>
                    {g.name}: {g.pass ? 'Pass' : 'Fail'}
                  </span>
                ))}
              </dd>
            </div>
          </dl>
          {stage === 'contents' && (
            <button type="button" className="btn-lime mt-4 w-full px-4 py-3" onClick={() => setStage('licence')}>
              {tr.next}
            </button>
          )}
        </section>
      )}

      {(stage === 'licence' || stage === 'validate' || stage === 'seal' || stage === 'done') && (
        <section className="glass card mt-4 p-4 sm:p-5">
          <h3 className="font-head text-lg font-extrabold">{tr.licence}</h3>
          <p className="mt-1 text-sm text-[#B9B0D6]">
            {pkg ? `${pkg.packageId} · ${pkg.licence}` : 'Batch pack'} · {hideBuyer ? 'Buyer hidden in contributor view' : pkg?.buyerCompany || 'Buyer'}
          </p>
          <div className="mt-4 space-y-2">
            {[tr.tickLicence, tr.tickPii, tr.tickOriginal, tr.tickPay].map((label, i) => (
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
          {stage === 'licence' && (
            <div className="mt-4 flex gap-2">
              <button type="button" className="btn-ghost flex-1 px-4 py-3" onClick={() => setStage('contents')}>
                {tr.back}
              </button>
              <button type="button" className="btn-lime flex-1 px-4 py-3" disabled={!allTicks} onClick={() => setStage('validate')}>
                {tr.next}
              </button>
            </div>
          )}
        </section>
      )}

      {(stage === 'validate' || stage === 'seal' || stage === 'done') && (
        <section className="glass card mt-4 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-head text-lg font-extrabold">{tr.validate}</h3>
            <ShieldCheck className="text-[#8FFF4A]" size={20} />
          </div>
          {checks.length === 0 && (
            <button type="button" className="btn-lime mt-4 w-full px-4 py-3" disabled={checking} onClick={() => void runChecks()}>
              {checking ? 'Checking…' : tr.runValidate}
            </button>
          )}
          <div className="mt-4 space-y-2">
            {(checks.length ? checks : CHECK_LABELS.map((c) => ({ key: c.key, label: c.label, pass: false, detail: 'Waiting…' }))).map((c) => (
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
          {stage === 'validate' && (
            <div className="mt-4 flex gap-2">
              <button type="button" className="btn-ghost flex-1 px-4 py-3" onClick={() => setStage('licence')}>
                {tr.back}
              </button>
              <button type="button" className="btn-lime flex-1 px-4 py-3" disabled={!allPass} onClick={() => setStage('seal')}>
                {tr.next}
              </button>
            </div>
          )}
        </section>
      )}

      {(stage === 'seal' || stage === 'done') && (
        <section className="glass card mt-4 p-4 sm:p-5">
          <h3 className="font-head text-lg font-extrabold flex items-center gap-2">
            <Lock size={18} className="text-[#FFE600]" /> {tr.seal}
          </h3>
          <p className="mt-2 text-sm text-[#B9B0D6]">
            {pkg ? `${pkg.packageName} · ${pkg.videoCount}/${pkg.targetCount} videos` : 'Your take will sit in the batch pack.'} Eligible credits only.
          </p>
          {stage === 'seal' && (
            <button type="button" className="btn-lime mt-4 w-full px-4 py-3" disabled={busy} onClick={() => void confirm()}>
              {busy ? 'Saving…' : tr.confirmSeal}
            </button>
          )}
          {err && <p className="mt-3 text-sm font-bold text-red-300">{err}</p>}
        </section>
      )}

      {stage === 'done' && (
        <section className="glass card mt-4 p-6 text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#8FFF4A] text-[#0b0b1e]">
            <Sparkles size={28} />
          </div>
          <h3 className="font-head mt-4 text-2xl font-extrabold">{tr.done}</h3>
          <p className="mt-2 text-sm text-[#B9B0D6]">
            {video.videoId} is in {pkg?.packageId || 'the pack'}. Next is Delivery — OS 07 does not pay or store legal proof.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link to={`/dataset-store/os08?id=del-handoff&video=${encodeURIComponent(video.videoId)}`} className="btn-lime inline-flex items-center gap-2 px-5 py-3" onClick={() => void onReady()}>
              <Truck size={16} /> {tr.ready}
            </Link>
            <Link to="/dataset-store/os06" className="btn-ghost px-5 py-3">
              Back to QA
            </Link>
          </div>
        </section>
      )}

      <p className="mt-6 flex flex-wrap gap-3 text-xs text-[#8E86AD]">
        <span className="flex items-center gap-1">
          <Package size={14} /> Contributor view — MF-XXXX only
        </span>
        <span className="flex items-center gap-1">
          <ShieldCheck size={14} /> Original is never changed
        </span>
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
