import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, Check, ChevronRight, HelpCircle, ShieldCheck, Sparkles, Wallet, X } from 'lucide-react';
import type { EligibleInvoice } from '../../../lib/os09/invoiceStore';
import type { PayHandoff } from '../../../lib/os09/payHandoff';
import type { BuyerPayment } from '../../../lib/os09/schema';
import { hoursFromSec } from '../../../lib/os09/schema';
import ProcessAnalysisPanel from '../shared/ProcessAnalysisPanel';
import SaveProgressButton from '../shared/SaveProgressButton';
import { fmt } from '../os05/captureCopy';
import { COPY, LANGS, type Lang } from './payCopy';

type Stage = 'permission' | 'hours' | 'draft' | 'ticks' | 'issue' | 'done';

type Props = {
  payment: BuyerPayment;
  handoff: PayHandoff | null;
  lang: Lang;
  busy: boolean;
  receivedFromDelivery: boolean;
  onLang: (l: Lang) => void;
  onBuild: () => Promise<EligibleInvoice>;
};

function hoursLabel(sec: number, hours: number) {
  if (hours < 0.1) return `${Math.round(sec || hours * 3600)} sec · ${hours}h eligible`;
  return `${hours} eligible hours`;
}

export default function InvoiceWizard({ payment, handoff, lang, busy, receivedFromDelivery, onLang, onBuild }: Props) {
  const tr = COPY[lang];
  const [stage, setStage] = useState<Stage>('permission');
  const [permission, setPermission] = useState<null | 'yes' | 'no'>(null);
  const [ticks, setTicks] = useState([false, false, false, false]);
  const [helpOpen, setHelpOpen] = useState(false);
  const [err, setErr] = useState('');
  const [invoice, setInvoice] = useState<EligibleInvoice | null>(null);
  const allTicks = ticks.every(Boolean);
  const hours = handoff?.eligibleHours || hoursFromSec(handoff?.durationSec || 90) || payment.eligibleHours;
  const durationSec = handoff?.durationSec || Math.round(hours * 3600);
  const videoId = handoff?.videoId || payment.contributors[0]?.contributorCode || payment.packageCode;

  useEffect(() => {
    setStage('permission');
    setPermission(null);
    setTicks([false, false, false, false]);
    setErr('');
    setInvoice(null);
  }, [payment.paymentId, handoff?.videoId]);

  const start = () => {
    setPermission('yes');
    setStage('hours');
  };

  const build = async () => {
    setErr('');
    try {
      const inv = await onBuild();
      setInvoice(inv);
      setStage('done');
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Could not build invoice.');
    }
  };

  const stepIdx = stage === 'permission' ? 0 : stage === 'hours' ? 1 : stage === 'draft' ? 2 : stage === 'ticks' ? 3 : stage === 'issue' ? 4 : 5;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold tracking-[0.18em] text-white/60">OS 09 · INVOICE WIZARD</p>
          <h2 className="font-head mt-1 text-2xl font-extrabold leading-tight [overflow-wrap:anywhere]">{payment.taskName}</h2>
          <p className="mt-1 text-sm text-[#B9B0D6]">
            {payment.paymentId} · {handoff?.videoId || payment.packageCode} · {hoursLabel(durationSec, hours)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {receivedFromDelivery ? <span className="rounded-full bg-[#8FFF4A] px-3 py-1 text-[11px] font-extrabold text-[#0b0b1e]">Received from Delivery</span> : null}
          <div className="flex overflow-hidden rounded-full border border-white/12 bg-white/[0.04]" role="group" aria-label="Language">
            {LANGS.map((l) => (
              <button key={l.id} type="button" onClick={() => onLang(l.id)} className={`px-2.5 py-1.5 text-[11px] font-extrabold ${lang === l.id ? 'bg-[#8FFF4A] text-[#0b0b1e]' : 'text-white/60'}`}>
                {l.label}
              </button>
            ))}
          </div>
          <SaveProgressButton
            snapshot={{
              os: 'OS 09',
              stage,
              title: `${videoId} • Invoice ${stage}`,
              desc: `${payment.taskName}. ${hoursLabel(durationSec, hours)}. Eligible hours only — spend-only.`,
              videoId,
              taskName: payment.taskName,
              contributorCode: handoff?.contributorCode || payment.contributors[0]?.contributorCode || '',
              href: '/dataset-store/os09',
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
              className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-[13px] font-bold ${i === 4 ? 'border-[#8FFF4A] bg-[#8FFF4A] text-[#0b0b1e]' : i < 4 ? 'border-white/20 bg-white/10' : 'border-white/10 bg-white/[0.04] text-[#8E86AD]'}`}
            >
              <span className="grid h-5 w-5 place-items-center rounded-full bg-black/20 text-[11px]">{i < 4 ? '✓' : i + 1}</span>
              {s}
              {i === 4 ? ' — You are here' : ''}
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
              <span className="rounded-full border border-[#8FFF4A]/40 bg-[#8FFF4A]/10 px-2 py-0.5 text-[11px] font-extrabold text-[#8FFF4A]">INVOICE COMPANION</span>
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
          <h3 className="font-head text-lg font-extrabold">{tr.hours}</h3>
          <p className="mt-1 text-sm text-[#B9B0D6]">Hours ledger — MICA reads duration from Delivery. Not a quote and not money owed.</p>
          <div className="mt-3">
            <ProcessAnalysisPanel
              kind="wallet"
              title={handoff?.videoId || videoId}
              subtitle={`${payment.packageCode} · from Delivery`}
              rows={[
                { k: 'Eligible hours', v: hoursLabel(durationSec, hours), ok: hours > 0 },
                { k: 'Duration', v: fmt(durationSec) },
                { k: 'Licence', v: payment.licence },
                { k: 'Pay rule', v: 'Spend-only MFC · never owed' },
              ]}
            />
          </div>
          <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
            <div className="rounded-xl bg-white/5 p-3">
              <dt className="text-[11px] font-bold text-[#8E86AD]">ELIGIBLE HOURS</dt>
              <dd className="font-extrabold text-[#8FFF4A]">{hoursLabel(durationSec, hours)}</dd>
            </div>
            <div className="rounded-xl bg-white/5 p-3">
              <dt className="text-[11px] font-bold text-[#8E86AD]">DURATION</dt>
              <dd className="font-extrabold">{fmt(durationSec)}</dd>
            </div>
            <div className="rounded-xl bg-white/5 p-3 sm:col-span-2">
              <dt className="text-[11px] font-bold text-[#8E86AD]">PAY RULE</dt>
              <dd className="mt-1 text-sm">Eligible MFC only — spend-only, never guaranteed, no cash-out.</dd>
            </div>
          </dl>
          {stage === 'hours' && (
            <button type="button" className="btn-lime mt-4 w-full px-4 py-3" onClick={() => setStage('draft')}>
              {tr.next}
            </button>
          )}
        </section>
      )}

      {(stage === 'draft' || stage === 'ticks' || stage === 'issue' || stage === 'done') && (
        <section className="glass card mt-4 p-4 sm:p-5">
          <h3 className="font-head text-lg font-extrabold">{tr.draft}</h3>
          <p className="mt-1 text-sm text-[#B9B0D6]">MICA filled these lines from Delivery. Buyer company is hidden.</p>
          <div className="wizard-script mt-4 space-y-2 rounded-2xl p-4 text-sm">
            {[
              ['Invoice', payment.paymentId],
              ['Take', handoff?.videoId || '—'],
              ['Task', payment.taskName],
              ['Pack', payment.packageCode],
              ['Delivery', payment.deliveryId || handoff?.deliveryId || '—'],
              ['Licence', `${payment.licence} · ${handoff?.licenceScope || 'AI training'}`],
              ['Eligible hours', String(hours)],
              ['Buyer', '[Buyer]'],
              ['Status', payment.status === 'Unpaid' ? 'Draft / waiting for buyer settlement' : payment.status],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-black/10 py-2 last:border-0">
                <span className="font-bold text-[#8E86AD]">{k}</span>
                <span className="max-w-[60%] text-right font-extrabold [overflow-wrap:anywhere]">{v}</span>
              </div>
            ))}
          </div>
          {stage === 'draft' && (
            <div className="mt-4 flex gap-2">
              <button type="button" className="btn-ghost flex-1 px-4 py-3" onClick={() => setStage('hours')}>
                {tr.back}
              </button>
              <button type="button" className="btn-lime flex-1 px-4 py-3" onClick={() => setStage('ticks')}>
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
            {[tr.tickHours, tr.tickSpend, tr.tickCash, tr.tickOriginal].map((label, i) => (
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
              <button type="button" className="btn-ghost flex-1 px-4 py-3" onClick={() => setStage('draft')}>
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
            <Wallet size={18} className="text-[#FFE600]" /> {tr.issue}
          </h3>
          <p className="mt-2 text-sm text-[#B9B0D6]">MICA writes eligible hours into a contributor invoice. Buyer settlement is separate. This is not cash.</p>
          {stage === 'issue' && (
            <button type="button" className="btn-lime mt-4 w-full px-4 py-3" disabled={busy} onClick={() => void build()}>
              {busy ? 'Building…' : tr.build}
            </button>
          )}
          {err && <p className="mt-3 text-sm font-bold text-red-300">{err}</p>}
        </section>
      )}

      {stage === 'done' && invoice && (
        <section className="glass card mt-4 p-6 text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#8FFF4A] text-[#0b0b1e]">
            <Sparkles size={28} />
          </div>
          <h3 className="font-head mt-4 text-2xl font-extrabold">{tr.done}</h3>
          <p className="mt-2 text-sm text-[#B9B0D6]">
            {invoice.invoiceId} · {hours} eligible hours · never guaranteed.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link to={`${invoice.verifyPath}&user=${encodeURIComponent(invoice.contributorCode)}`} className="btn-lime inline-flex items-center gap-2 px-5 py-3">
              <Wallet size={16} /> {tr.view}
            </Link>
            <Link to="/dataset-store/os10" className="btn-ghost px-5 py-3">
              Legal Proof
            </Link>
          </div>
        </section>
      )}

      <p className="mt-6 flex flex-wrap gap-3 text-xs text-[#8E86AD]">
        <span className="flex items-center gap-1">
          <ShieldCheck size={14} /> Eligible hours only — spend-only
        </span>
        <span>No cash-out · never owed</span>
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
