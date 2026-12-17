import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { DEMO_PLAYLIST } from '../../../lib/os05/captureHandoff';
import { buildInvoice, saveInvoice, type EligibleInvoice } from '../../../lib/os09/invoiceStore';
import { loadPayHandoff, type PayHandoff } from '../../../lib/os09/payHandoff';
import { saveLegalHandoff } from '../../../lib/os10/legalHandoff';
import { getPayments } from '../../../lib/os09/db';
import { buildSeedPayments } from '../../../lib/os09/seed';
import { emptyPayment, hoursFromSec, type BuyerPayment } from '../../../lib/os09/schema';
import InvoiceWizard from './InvoiceWizard';
import type { Lang } from './payCopy';
import { pipelineHandoffFromUrl } from '../../../lib/pipeline/handoffFromUrl';
import PipelineTaskGate from '../shared/PipelineTaskGate';
import SystemPipelineRibbon from '../shared/SystemPipelineRibbon';
import './os09.css';

function fromHandoff(h: PayHandoff): BuyerPayment {
  const now = new Date().toISOString();
  return emptyPayment({
    id: 'os09-handoff',
    paymentId: 'PAY-HANDOFF',
    packageId: h.packageUuid || h.packageId,
    packageCode: h.packageId,
    deliveryId: h.deliveryId,
    taskId: h.taskId,
    taskName: h.taskName,
    licence: h.licence,
    eligibleHours: h.eligibleHours || hoursFromSec(h.durationSec),
    ratePerHour: 0,
    amountDue: 0,
    method: 'MCLWallet',
    status: 'Unpaid',
    videoCount: 1,
    confirmed: true,
    checksumVerified: true,
    contributors: [{ contributorCode: h.contributorCode, eligibleHours: h.eligibleHours || hoursFromSec(h.durationSec) }],
    createdAt: h.deliveredAt,
    updatedAt: now,
    buyerCompany: '[Buyer]',
  });
}

const SEED_PAYMENTS = buildSeedPayments([], []).payments.map((p) => ({
  ...p,
  buyerCompany: '[Buyer]',
  ratePerHour: 0,
  amountDue: 0,
}));

export default function Os09Page() {
  const [params] = useSearchParams();
  const preferCode = params.get('user') || params.get('contributor') || 'MF-859411';
  const [rows, setRows] = useState<BuyerPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [handoff, setHandoff] = useState<PayHandoff | null>(() => loadPayHandoff());
  const [selectedId, setSelectedId] = useState(() => {
    const q = params.get('id') || params.get('payment') || '';
    const h = loadPayHandoff();
    if (!q || q === 'pay-handoff') return h ? 'PAY-HANDOFF' : '';
    return q;
  });
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [lang, setLang] = useState<Lang>('en');
  const [local, setLocal] = useState<BuyerPayment[]>([]);

  const polish = rows.length === 0;
  const received = handoff ? fromHandoff(handoff) : null;

  const all = useMemo(() => {
    const src = local.length ? local : rows.length ? rows : SEED_PAYMENTS;
    const extra = received ? [received] : [];
    const rest = src.filter((p) => !extra.some((e) => e.paymentId === p.paymentId));
    return [...extra, ...rest];
  }, [rows, local, received]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((p) => !q || `${p.paymentId} ${p.packageCode} ${p.taskName}`.toLowerCase().includes(q));
  }, [all, query]);

  const payment = filtered.find((p) => p.paymentId === selectedId) || all.find((p) => p.paymentId === selectedId) || filtered[0] || all[0];
  const sources = handoff && payment?.paymentId === 'PAY-HANDOFF' ? handoff.playlist : [...DEMO_PLAYLIST];

  async function reload() {
    try {
      const list = await getPayments({ role: 'contributor', id: preferCode });
      setRows(list.map((r) => ({ ...r.payment, buyerCompany: '[Buyer]', ratePerHour: 0, amountDue: 0 })));
      setApiError(null);
    } catch (e: unknown) {
      setApiError(e instanceof Error ? e.message : 'Records unavailable');
    }
    setLoading(false);
  }

  useEffect(() => {
    void reload();
    const h = loadPayHandoff();
    setHandoff(h);
    const q = params.get('id') || params.get('payment') || '';
    if (h && (!q || q === 'pay-handoff')) setSelectedId('PAY-HANDOFF');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onBuild(): Promise<EligibleInvoice> {
    if (!payment) throw new Error('No invoice to build.');
    setBusy(true);
    try {
      const h: PayHandoff = handoff && payment.paymentId === 'PAY-HANDOFF'
        ? handoff
        : {
            videoId: params.get('video') || payment.packageCode,
            taskId: payment.taskId,
            taskName: payment.taskName,
            contributorCode: payment.contributors[0]?.contributorCode || preferCode,
            durationSec: Math.round((payment.eligibleHours || 0.03) * 3600),
            playlist: sources,
            packageId: payment.packageCode,
            packageUuid: payment.packageId,
            packageName: payment.taskName,
            licence: payment.licence,
            licenceScope: 'AI training, worldwide, no redistribution unless licensed',
            deliveryId: payment.deliveryId,
            certificateId: '',
            checksum: 'sha256:preview',
            eligibleHours: payment.eligibleHours,
            deliveredAt: payment.createdAt,
          };
      const inv = buildInvoice(h);
      saveInvoice(inv);
      saveLegalHandoff({
        videoId: h.videoId,
        taskId: h.taskId,
        taskName: h.taskName,
        contributorCode: h.contributorCode,
        durationSec: h.durationSec,
        packageId: h.packageId,
        packageUuid: h.packageUuid,
        packageName: h.packageName,
        licence: h.licence,
        licenceScope: h.licenceScope,
        deliveryId: h.deliveryId,
        invoiceId: inv.invoiceId,
        certificateId: h.certificateId,
        checksum: h.checksum,
        eligibleHours: h.eligibleHours,
        receivedAt: inv.issuedAt,
      });
      setLocal((prev) => {
        const next = { ...payment, status: 'Unpaid' as const, updatedAt: new Date().toISOString() };
        const base = prev.length ? prev : rows.length ? rows : SEED_PAYMENTS;
        return [next, ...base.filter((p) => p.paymentId !== next.paymentId)];
      });
      if (!polish && payment.id !== 'os09-handoff') await pipelineHandoffFromUrl(params, 'payments_eligible');
      setNotice(polish || payment.id === 'os09-handoff' ? `Preview — ${inv.invoiceId} drafted on this screen.` : `${inv.invoiceId} drafted. Eligible hours only.`);
      return inv;
    } finally {
      setBusy(false);
    }
  }

  if (!payment) {
    return (
      <div className="px-os09 mx-auto max-w-[1280px] px-4 py-16">
        <p className="font-display text-2xl font-bold">{loading ? 'Opening payments…' : apiError || 'No invoices yet.'}</p>
        <Link to="/dataset-store/os08" className="mt-4 inline-block text-sm font-bold text-[#8FFF4A]">
          Open Delivery
        </Link>
      </div>
    );
  }

  const payMain = (
    <div className="px-os09 relative">
      <div className="mx-auto max-w-[1280px] px-4 pb-16 pt-6 sm:px-6">
        <p className="text-[11px] font-bold tracking-[0.18em] text-white/60">OS 09 · PAYMENTS</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-[clamp(1.6rem,3.4vw,2.35rem)] font-extrabold leading-tight">Invoice Wizard</h1>
            <p className="mt-1 max-w-xl text-sm text-[#B9B0D6]">MICA builds an eligible-hours invoice from Delivery. Spend-only MFC if a buyer later settles — never guaranteed, never owed.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {polish ? (
              <span className="rounded-full px-3 py-1.5 text-[11px] font-extrabold tracking-wider" style={{ background: 'rgba(255,230,0,.16)', color: '#FFE600' }}>
                Preview
              </span>
            ) : null}
            <Link to="/dataset-store/os08" className="btn-ghost px-3 py-2 text-xs">
              Delivery
            </Link>
            <Link to="/dataset-store/os09/invoice" className="btn-ghost px-3 py-2 text-xs">
              Invoice
            </Link>
          </div>
        </div>

        {apiError && (
          <div className="mt-3 rounded-2xl border border-orange-500/30 bg-orange-500/10 p-3 text-sm">
            {polish ? 'Postgres REST unavailable — invoice wizard is open on seed preview. ' : ''}
            {apiError}
          </div>
        )}
        {notice && <div className="mt-3 rounded-2xl border border-[#FFE600]/40 bg-[#FFE600]/10 p-3 text-sm">{notice}</div>}

        <div className="mt-4 grid gap-4 lg:grid-cols-[280px_1fr] lg:items-start">
          <aside className="space-y-3">
            <div className="flex items-end justify-between">
              <h2 className="font-display text-lg font-extrabold">From Delivery</h2>
              <span className="rounded-full bg-white/10 px-2 py-1 text-[11px] font-bold">{all.length}</span>
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-[#8E86AD]" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search PAY / PKG" className="!pl-9" aria-label="Search invoices" />
            </div>
            <div className="space-y-2">
              {filtered.map((p) => {
                const active = p.paymentId === payment.paymentId;
                const fromDel = received && p.paymentId === received.paymentId;
                return (
                  <button
                    key={p.paymentId}
                    type="button"
                    onClick={() => setSelectedId(p.paymentId)}
                    className={`w-full rounded-2xl p-3 text-left ${active ? 'glass ring-2 ring-[#8FFF4A]' : 'glass hover:bg-white/10'}`}
                  >
                    <div className="flex justify-between gap-2">
                      <span className="font-mono2 text-[11px] text-[#8E86AD]">{p.paymentId}</span>
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold">{p.status}</span>
                    </div>
                    <p className="mt-1 text-sm font-semibold [overflow-wrap:anywhere]">{p.taskName}</p>
                    <p className="mt-1 text-[11px] text-[#8E86AD]">
                      {p.eligibleHours} eligible hrs · {p.licence}
                    </p>
                    {fromDel && <p className="mt-2 text-[11px] font-extrabold text-[#8FFF4A]">Received from Delivery</p>}
                  </button>
                );
              })}
              {filtered.length === 0 && <p className="text-sm text-[#8E86AD]">No invoices match this search.</p>}
            </div>
            <div className="glass card p-3">
              <p className="text-[11px] font-bold text-[#8E86AD]">CONTRIBUTOR</p>
              <p className="font-display mt-1 font-extrabold">{preferCode}</p>
              <p className="mt-2 text-[11px] text-[#8E86AD]">Eligible hours only. No shop prices. No cash-out. Buyer hidden.</p>
            </div>
          </aside>

          <InvoiceWizard
            key={`${payment.paymentId}-${handoff?.videoId || ''}`}
            payment={payment}
            handoff={payment.paymentId === 'PAY-HANDOFF' ? handoff : null}
            lang={lang}
            busy={busy}
            receivedFromDelivery={Boolean(received && payment.paymentId === received.paymentId)}
            onLang={setLang}
            onBuild={onBuild}
          />
        </div>

        <p className="mt-8 text-center text-xs text-[#8E86AD]">OS 09 Invoice Wizard · eligible licensed hours only — spend-only, never guaranteed, no cash-out.</p>
      </div>
    </div>
  );

  if (polish) return payMain;

  return (
    <PipelineTaskGate osNum={9}>
      {(ctx) => (
        <>
          <SystemPipelineRibbon ctx={ctx} osNum={9} />
          {payMain}
        </>
      )}
    </PipelineTaskGate>
  );
}
