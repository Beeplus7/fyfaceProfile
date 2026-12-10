/** Wired from Downloads/Myface+Os+09+Payments.tar.gz App.tsx — UI kept, records API → VPS Postgres. */
import { useEffect, useMemo, useState } from 'react';
import { Coins, Clock3, ShieldCheck, Lock, AlertTriangle, Plus, ChevronDown, ChevronUp, Wallet, FileText, CircleCheck, Ban } from 'lucide-react';
import type { Actor } from '../../../lib/os04/schema';
import {
  clearDisputeInDb,
  createInvoiceInDb,
  disputePaymentInDb,
  getDeliveredPackages,
  getPayments,
  payInvoiceInDb,
  refundPaymentInDb,
  releasePayoutInDb,
  seedIfEmpty as seedDb,
  type BuyerPayment,
  type ContributorPayout,
  type PaymentAudit,
} from '../../../lib/os09/db';
import { actionToUi, methodFromUi, methodToUi } from '../../../lib/os09/payments';
import './os09.css';

type Role = 'Admin' | 'Buyer' | 'Contributor';
type PayStatus = 'Unpaid' | 'PaidHeld' | 'Released' | 'Refunded' | 'Disputed';
type PayoutStatus = 'Pending' | 'Eligible' | 'Released' | 'Held';
type Method = 'Stripe' | 'Bank Transfer' | 'MCL Wallet';

type Payment = {
  paymentId: string; packageId: string; taskName: string; buyerCode: string; buyerCompany: string; licence: string;
  videoCount: number; eligibleHours: number; ratePerHour: number; amountDue: number; currency: 'GBP'; method: Method;
  status: PayStatus; paidAt: string | null; releasedAt: string | null; createdAt: string; dueDate: string;
  confirmed: boolean; checksumVerified: boolean; coolingEndsAt: string | null;
};
type Payout = {
  payoutId: string; paymentId: string; contributorCode: string; eligibleHours: number; ratePerHour: number;
  gross: number; fee: number; net: number; status: PayoutStatus; releasedAt: string | null;
};
type Audit = { at: string; actor: string; action: string; amount: number; result: string; paymentId: string };
type Rec<T> = { id: string; value: T };
type PkgCard = { packageId: string; uuid: string; taskName: string; buyerCode: string; buyerCompany: string; licence: string; videoCount: number; eligibleHours: number; ratePerHour: number };

const DAY = 86400000;
const money = (n: number) => '£' + n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDate = (s: string | null) => (s ? new Date(s).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
const fmtTime = (s: string) => new Date(s).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

function actorOf(role: Role, buyerCode: string, myCode: string): Actor {
  if (role === 'Admin') return { role: 'admin', id: 'ADMIN-001' };
  if (role === 'Buyer') return { role: 'buyer', id: buyerCode || 'B-014' };
  return { role: 'contributor', id: myCode };
}

function toPayUi(p: BuyerPayment): Payment {
  return {
    paymentId: p.paymentId, packageId: p.packageCode, taskName: p.taskName, buyerCode: p.buyerCode, buyerCompany: p.buyerCompany,
    licence: p.licence, videoCount: p.videoCount, eligibleHours: p.eligibleHours, ratePerHour: p.ratePerHour, amountDue: p.amountDue,
    currency: 'GBP', method: methodToUi(p.method), status: p.status, paidAt: p.paidAt || null, releasedAt: p.releasedAt || null,
    createdAt: p.createdAt, dueDate: p.dueDate, confirmed: p.confirmed, checksumVerified: p.checksumVerified, coolingEndsAt: p.coolingEndsAt || null,
  };
}
function toPoUi(p: ContributorPayout, paymentId: string, rate: number): Payout {
  return {
    payoutId: p.payoutId, paymentId, contributorCode: p.contributorCode, eligibleHours: p.eligibleHours, ratePerHour: rate,
    gross: p.grossEligible, fee: p.platformFee, net: p.netEligible, status: p.status, releasedAt: p.releasedAt || null,
  };
}
function toAudUi(a: PaymentAudit, paymentId: string): Audit {
  return {
    at: a.createdAt, actor: a.actorCode, action: actionToUi(a.action), amount: a.amount,
    result: a.reason ? `${a.result} — ${a.reason}` : a.result, paymentId,
  };
}

function coolingLabel(p: Payment) {
  if (p.status !== 'PaidHeld' || !p.coolingEndsAt) return '—';
  const diff = new Date(p.coolingEndsAt).getTime() - Date.now();
  if (diff <= 0) return 'Cooling complete';
  const days = Math.floor(diff / DAY);
  const hrs = Math.floor((diff % DAY) / 3600000);
  return `${days}d ${hrs}h left`;
}
function statusChip(s: string) {
  const map: Record<string, string> = {
    Unpaid: 'bg-[#FFE600] text-black', PaidHeld: 'bg-[#00E5C0] text-black', Released: 'bg-[#8FFF4A] text-black',
    Refunded: 'bg-white/15 text-white', Disputed: 'bg-[#FF8A00] text-black', Pending: 'bg-white/15 text-white',
    Eligible: 'bg-[#FFE600] text-black', Held: 'bg-[#FF8A00] text-black',
  };
  return (
    <span className="chip">
      <span className={`chip ${map[s] || 'bg-white/15'}`}>{s === 'PaidHeld' ? 'Paid-Held' : s}</span>
    </span>
  );
}

export default function Os09Page() {
  const [role, setRole] = useState<Role>('Admin');
  const [myCode, setMyCode] = useState('MF-2104');
  const [payments, setPayments] = useState<Rec<Payment>[]>([]);
  const [payouts, setPayouts] = useState<Rec<Payout>[]>([]);
  const [audits, setAudits] = useState<Rec<Audit>[]>([]);
  const [packages, setPackages] = useState<PkgCard[]>([]);
  const [idByPay, setIdByPay] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [apiDown, setApiDown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>('All');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pkgId, setPkgId] = useState('');
  const [method, setMethod] = useState<Method>('Stripe');
  const [dueDate, setDueDate] = useState(() => new Date(Date.now() + 14 * DAY).toISOString().slice(0, 10));
  const [amountOverride, setAmountOverride] = useState<string>('');
  const [showSchema, setShowSchema] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  const selectedPkg = packages.find((p) => p.packageId === pkgId) || packages[0];
  const contributorCodes = useMemo(() => {
    const set = new Set(payouts.map((p) => p.value.contributorCode).filter(Boolean));
    ['MF-2104', 'MF-3310', 'MF-4427', 'MF-5531', 'MF-6642', 'MF-7758'].forEach((c) => set.add(c));
    return [...set];
  }, [payouts]);

  async function reloadRecords() {
    const actor = actorOf(role, 'B-014', myCode);
    const [rows, delivered] = await Promise.all([getPayments(actor), getDeliveredPackages(actor)]);
    const payRecs: Rec<Payment>[] = rows.map((r) => ({ id: r.payment.id, value: toPayUi(r.payment) }));
    const poRecs: Rec<Payout>[] = rows.flatMap((r) =>
      r.payouts.map((po) => ({ id: po.id, value: toPoUi(po, r.payment.paymentId, r.payment.ratePerHour) })),
    );
    const audRecs: Rec<Audit>[] = rows.flatMap((r) => r.audit.map((a) => ({ id: a.id, value: toAudUi(a, r.payment.paymentId) })));
    const map: Record<string, string> = {};
    for (const r of rows) map[r.payment.paymentId] = r.payment.id;
    setIdByPay(map);
    setPayments(payRecs);
    setPayouts(poRecs);
    setAudits(audRecs);
    const cards: PkgCard[] = delivered.map(({ pkg }) => ({
      packageId: pkg.packageId, uuid: pkg.id, taskName: pkg.packageName || pkg.taskName, buyerCode: pkg.buyerId || '',
      buyerCompany: pkg.buyerCompany, licence: pkg.licence, videoCount: pkg.videoCount,
      eligibleHours: Math.round(((pkg.totalDurationSec || 0) / 3600) * 100) / 100, ratePerHour: 28,
    }));
    setPackages(cards);
    if (!pkgId && cards[0]) setPkgId(cards[0].packageId);
    if (payRecs.length && !selectedId) setSelectedId(payRecs[0].id);
    return { p: payRecs.length };
  }

  useEffect(() => {
    (async () => {
      try {
        const seed = await seedDb();
        if (seed.seeded) setNotice(`Seeded ${seed.payments} payments.`);
        await reloadRecords();
        setApiDown(false);
      } catch (e) {
        setApiDown(true);
        setNotice(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
      }
    })();
    // initial load only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (loading) return;
    reloadRecords().catch((e) => setNotice(e instanceof Error ? e.message : String(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, myCode]);

  const filteredPayments = useMemo(() => {
    let list = [...payments].sort((a, b) => b.value.createdAt.localeCompare(a.value.createdAt));
    if (filter !== 'All') list = list.filter((x) => x.value.status === filter);
    if (role === 'Buyer') list = list.filter((x) => x.value.buyerCode === 'B-014');
    if (role === 'Contributor') {
      const ids = new Set(payouts.filter((p) => p.value.contributorCode === myCode).map((p) => p.value.paymentId));
      list = list.filter((x) => ids.has(x.value.paymentId));
    }
    return list;
  }, [payments, filter, role, payouts, myCode]);

  const selected = payments.find((p) => p.id === selectedId) || filteredPayments[0] || payments[0];
  const selectedPayouts = useMemo(() => {
    if (!selected) return [];
    let list = payouts.filter((p) => p.value.paymentId === selected.value.paymentId);
    if (role === 'Contributor') list = list.filter((p) => p.value.contributorCode === myCode);
    return list;
  }, [payouts, selected, role, myCode]);

  const totals = useMemo(() => {
    const held = payments.filter((p) => p.value.status === 'PaidHeld').reduce((s, p) => s + p.value.amountDue, 0);
    const released = payments.filter((p) => p.value.status === 'Released').reduce((s, p) => s + p.value.amountDue, 0);
    const unpaid = payments.filter((p) => p.value.status === 'Unpaid').reduce((s, p) => s + p.value.amountDue, 0);
    const netEligible = payouts.filter((p) => (role === 'Contributor' ? p.value.contributorCode === myCode : true)).reduce((s, p) => s + p.value.net, 0);
    return { held, released, unpaid, netEligible };
  }, [payments, payouts, role, myCode]);

  const autoAmount = selectedPkg ? Math.round(selectedPkg.eligibleHours * selectedPkg.ratePerHour * 100) / 100 : 0;
  const effectiveAmount = role === 'Admin' && amountOverride !== '' ? Number(amountOverride) || autoAmount : autoAmount;
  const buyerLabel = (p: Payment) => (role === 'Contributor' ? '[Buyer]' : p.buyerCompany);
  const canAdmin = role === 'Admin';
  void dueDate;
  void effectiveAmount;

  async function refresh(msg: string) {
    try {
      await reloadRecords();
    } catch {
      /* keep prior */
    }
    setNotice(msg);
    setBusy(false);
  }

  async function createInvoice() {
    if (!selectedPkg) {
      setNotice('No Delivered + Confirmed + checksum-verified package to invoice.');
      return;
    }
    if (payments.some((p) => p.value.packageId === pkgId && p.value.status !== 'Refunded')) {
      setNotice(`${pkgId} already has an invoice. Select a different Delivered package.`);
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const rate = selectedPkg.ratePerHour;
      const created = await createInvoiceInDb(selectedPkg.uuid, selectedPkg.buyerCode, rate, methodFromUi(method));
      await reloadRecords();
      setSelectedId(created.id);
      setNotice(`Invoice ${created.paymentId} created for ${created.packageCode} — ${money(created.amountDue)} due.`);
    } catch (e) {
      setNotice(`Invoice not saved: ${e instanceof Error ? e.message : String(e)}`);
    }
    setBusy(false);
  }

  async function paySelected(markPaid = false) {
    if (!selected) return;
    setBusy(true);
    const v = selected.value;
    if (v.status !== 'Unpaid') {
      setNotice('Only an Unpaid invoice can move to Paid-Held.');
      setBusy(false);
      return;
    }
    if (markPaid && !canAdmin) {
      setNotice('Mark Paid is Admin only — bank transfers need Admin confirmation.');
      setBusy(false);
      return;
    }
    try {
      await payInvoiceInDb(idByPay[v.paymentId] || selected.id, { code: markPaid ? 'ADMIN-001' : v.buyerCode, role: markPaid ? 'Admin' : 'Buyer' });
      await refresh(`Paid — ${money(v.amountDue)} now held in escrow. Cooling: 7 days from Confirm.`);
    } catch (e) {
      setNotice(`Payment not saved: ${e instanceof Error ? e.message : String(e)}`);
      setBusy(false);
    }
  }

  function releaseBlockReason(p: Payment): string | null {
    if (p.status !== 'PaidHeld') return 'Only a Paid-Held payment can be released.';
    if (!p.confirmed) return 'Blocked: package not Confirmed.';
    if (!p.checksumVerified) return 'Blocked: checksum not verified.';
    if (p.coolingEndsAt && new Date(p.coolingEndsAt).getTime() > Date.now()) return `Blocked: cooling period not passed — ${coolingLabel(p)}.`;
    return null;
  }

  async function releaseSelected() {
    if (!selected) return;
    const reason = releaseBlockReason(selected.value);
    if (reason) {
      setNotice(reason);
      return;
    }
    if (!canAdmin) {
      setNotice('Release is Admin only.');
      return;
    }
    setBusy(true);
    try {
      await releasePayoutInDb(idByPay[selected.value.paymentId] || selected.id, 'ADMIN-001');
      await refresh(`Released — ${money(selected.value.amountDue)} paid out to eligible contributors.`);
    } catch (e) {
      setNotice(`Release not saved: ${e instanceof Error ? e.message : String(e)}`);
      setBusy(false);
    }
  }
  async function releaseOnePayout(po: Rec<Payout>) {
    if (!selected) return;
    const reason = releaseBlockReason(selected.value);
    if (reason) {
      setNotice(reason);
      return;
    }
    if (!canAdmin) {
      setNotice('Release is Admin only.');
      return;
    }
    setBusy(true);
    try {
      await releasePayoutInDb(idByPay[po.value.paymentId] || selected.id, 'ADMIN-001');
      await refresh(`Payout ${po.value.payoutId} released — ${money(po.value.net)} net eligible.`);
    } catch (e) {
      setNotice(`Payout not saved: ${e instanceof Error ? e.message : String(e)}`);
      setBusy(false);
    }
  }
  async function refundSelected() {
    if (!selected) return;
    if (selected.value.status === 'Released') {
      setNotice('Refund blocked: already Released.');
      return;
    }
    if (!canAdmin) {
      setNotice('Refund is Admin only.');
      return;
    }
    setBusy(true);
    try {
      await refundPaymentInDb(idByPay[selected.value.paymentId] || selected.id, 'ADMIN-001', 'Refunded by Admin');
      await refresh(`Refunded — ${money(selected.value.amountDue)} returned.`);
    } catch (e) {
      setNotice(`Refund not saved: ${e instanceof Error ? e.message : String(e)}`);
      setBusy(false);
    }
  }
  async function disputeSelected() {
    if (!selected) return;
    if (selected.value.status === 'Released') {
      setNotice('Dispute blocked: already Released.');
      return;
    }
    if (role !== 'Buyer' && !canAdmin) {
      setNotice('Dispute is Buyer only.');
      return;
    }
    setBusy(true);
    try {
      await disputePaymentInDb(idByPay[selected.value.paymentId] || selected.id, selected.value.buyerCode, 'Disputed by Buyer — payout frozen');
      await refresh('Disputed — payout frozen until resolved.');
    } catch (e) {
      setNotice(`Dispute not saved: ${e instanceof Error ? e.message : String(e)}`);
      setBusy(false);
    }
  }

  const flowSteps = ['Unpaid', 'Paid-Held', 'Released', 'Paid Out'];
  const flowIndex = selected
    ? selected.value.status === 'Unpaid'
      ? 0
      : selected.value.status === 'PaidHeld'
        ? 1
        : selected.value.status === 'Released'
          ? 2
          : selected.value.status === 'Disputed'
            ? 1
            : 0
    : 0;

  return (
    <div data-safe-area-inset-root style={{ boxSizing: 'border-box', paddingTop: 'var(--safe-area-inset-top)', minHeight: '100vh', background: '#050505' }} className="px-os09 overflow-x-clip">
      <div className="max-w-[1480px] mx-auto px-3 sm:px-5 pb-10">
        <header className="pt-4 pb-3 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3"><div className="w-10 h-10 rounded-2xl grad flex items-center justify-center font-head font-extrabold text-black text-xl">M</div><div><p className="text-[11px] font-mono2 tracking-widest text-zinc-400">MYFACE PHYSICAL AI DATA EXCHANGE × AIKOVA</p><p className="text-[12px] text-zinc-400">OS 09 — Payments · On top of OS 04–08 · Shared Postgres</p></div></div>
            <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-full p-1" role="group" aria-label="View as role">
              {(['Admin', 'Buyer', 'Contributor'] as Role[]).map((r) => (
                <button key={r} onClick={() => setRole(r)} className={`px-3 sm:px-4 py-2 rounded-full text-[13px] font-semibold ${role === r ? 'bg-[#FFE600] text-black' : 'text-zinc-300'}`}>{r}</button>
              ))}
            </div>
          </div>
          {role === 'Contributor' && (
            <div className="flex flex-wrap gap-2 items-center text-[13px]">
              <span className="text-zinc-400">Viewing as</span>
              <select value={myCode} onChange={(e) => setMyCode(e.target.value)} className="!w-auto" aria-label="Your contributor code">{contributorCodes.map((c) => <option key={c}>{c}</option>)}</select>
              <span className="text-zinc-500">You see only your own earnings. Buyer is shown as [Buyer].</span>
            </div>
          )}
          {role === 'Buyer' && <p className="text-[13px] text-zinc-400">Buyer view — your invoices show your company. Contributors are shown only as MF-XXXX codes.</p>}
          <h1 className="font-head font-extrabold leading-[0.95] text-[clamp(2.4rem,6vw,4.2rem)]">Payments<span className="grad-text">.</span></h1>
          <p className="text-zinc-300 max-w-[820px] text-[15px] leading-relaxed">Intelligence before production. Guidance during production. Validated data after production. Guide the objective. Preserve the human behaviour. Validate the evidence.</p>
          <div className="h-[6px] rounded-full grad w-full" />
          {notice && <div className="glass !rounded-2xl px-4 py-3 text-[14px] flex gap-2"><ShieldCheck className="shrink-0 text-[#8FFF4A]" /><span className="[overflow-wrap:anywhere]">{notice}</span></div>}
          {apiDown && <p className="text-amber-300 text-[13px]">Records unavailable — apply supabase/os09.sql then reload. Changes are not saved locally.</p>}
        </header>

        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4" aria-label="Payment totals">
          {[{ l: 'Held in escrow', v: totals.held, icon: Lock }, { l: 'Released / paid out', v: totals.released, icon: CircleCheck }, { l: 'Unpaid', v: totals.unpaid, icon: Clock3 }, { l: 'Net eligible (shown)', v: totals.netEligible, icon: Wallet }].map((x) => (
            <div key={x.l} className="glass p-4"><p className="text-[12px] font-mono2 text-zinc-400 flex gap-1 items-center"><x.icon size={14} />{x.l}</p><p className="font-head text-[clamp(1.4rem,3vw,2rem)] mt-1">{money(x.v)}</p><p className="text-[11px] text-zinc-500">Eligible only — no guaranteed pay.</p></div>
          ))}
        </section>

        <main className="grid lg:grid-cols-[300px_1fr_300px] gap-4 items-start">
          <section className="glass p-4">
            <div className="flex items-center justify-between"><h2 className="font-head text-[18px]">Buyer invoices</h2><FileText size={18} className="text-[#FFE600]" /></div>
            <p className="text-[12px] text-zinc-400 mt-1">Delivered packages awaiting payment.</p>
            <div className="flex flex-wrap gap-1.5 mt-3">
              {['All', 'Unpaid', 'PaidHeld', 'Released', 'Refunded', 'Disputed'].map((f) => (
                <button key={f} onClick={() => setFilter(f)} className={`chip ${filter === f ? 'bg-[#FFE600] text-black' : 'bg-white/10 text-zinc-200'}`}>{f === 'PaidHeld' ? 'Paid-Held' : f}</button>
              ))}
            </div>
            <div className="mt-3 space-y-2">
              {loading && <p className="text-zinc-400 text-sm">Loading payments…</p>}
              {!loading && filteredPayments.length === 0 && <p className="text-zinc-400 text-sm">No invoices in this view.</p>}
              {filteredPayments.map((r) => {
                const p = r.value;
                const active = selected?.id === r.id;
                return (
                  <button key={r.id} onClick={() => setSelectedId(r.id)} className={`w-full text-left p-3 rounded-2xl border ${active ? 'border-[#FFE600] bg-[#FFE600]/10' : 'border-white/10 bg-white/[.03] hover:bg-white/[.06]'}`}>
                    <div className="flex justify-between gap-2"><span className="font-mono2 text-[12px]">{p.paymentId} · {p.packageId}</span>{statusChip(p.status)}</div>
                    <p className="font-semibold mt-1 [overflow-wrap:anywhere]">{p.taskName}</p>
                    <p className="text-[12px] text-zinc-400 [overflow-wrap:anywhere]">{buyerLabel(p)} · {p.licence} · {p.videoCount} videos</p>
                    <p className="text-[12px] text-zinc-400">{p.eligibleHours} eligible hrs · {money(p.amountDue)} due</p>
                    <p className="text-[11px] font-mono2 text-zinc-500 mt-1">Due {fmtDate(p.dueDate)} · {p.status === 'PaidHeld' ? `Cooling ${coolingLabel(p)}` : ''}</p>
                  </button>
                );
              })}
            </div>
            <div className="mt-4 border-t border-white/10 pt-3">
              <p className="font-mono2 text-[11px] text-zinc-400 mb-2">DELIVERED PACKAGES — TAP TO START INVOICE</p>
              <div className="space-y-1.5">
                {packages.map((pkg) => {
                  const has = payments.some((p) => p.value.packageId === pkg.packageId && p.value.status !== 'Refunded');
                  return (
                    <button key={pkg.packageId} disabled={has} onClick={() => { setPkgId(pkg.packageId); setAmountOverride(''); document.getElementById('builder')?.scrollIntoView({ behavior: 'smooth' }); }} className="w-full flex justify-between text-left text-[13px] px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-50">
                      <span>{pkg.packageId} · {pkg.taskName}</span>
                      <span className="font-mono2">{has ? 'Invoiced →' : money(pkg.eligibleHours * pkg.ratePerHour)}</span>
                    </button>
                  );
                })}
                {packages.length === 0 && <p className="text-zinc-500 text-[12px]">No Delivered + Confirmed + checksum-verified packages yet.</p>}
              </div>
            </div>
          </section>

          <section className="space-y-4 min-w-0">
            <div id="builder" className="glass p-4 sm:p-5">
              <div className="flex flex-wrap justify-between gap-2"><h2 className="font-head text-[20px]">Payment builder</h2><span className="chip bg-[#FFE600] text-black">CREATE INVOICE</span></div>
              <div className="grid sm:grid-cols-2 gap-3 mt-4">
                <label className="text-[13px]">Delivered package<select value={pkgId} onChange={(e) => { setPkgId(e.target.value); setAmountOverride(''); }}>{packages.map((p) => <option key={p.packageId} value={p.packageId}>{p.packageId} — {p.taskName}</option>)}</select></label>
                <label className="text-[13px]">Buyer<input value={selectedPkg ? `${selectedPkg.buyerCode} · ${role === 'Contributor' ? '[Buyer]' : selectedPkg.buyerCompany}` : '—'} readOnly /></label>
                <label className="text-[13px]">Amount due (GBP)<input value={amountOverride === '' ? String(autoAmount) : amountOverride} onChange={(e) => setAmountOverride(e.target.value)} disabled={!canAdmin} inputMode="decimal" /><span className="text-[11px] text-zinc-500">{canAdmin ? 'Editable by Admin only.' : 'Auto: eligible hours × rate. Admin can edit.'} {selectedPkg?.eligibleHours || 0} hrs × {money(selectedPkg?.ratePerHour || 0)}/hr</span></label>
                <label className="text-[13px]">Currency<input value="GBP" readOnly /></label>
                <label className="text-[13px]">Method<select value={method} onChange={(e) => setMethod(e.target.value as Method)}><option>Stripe</option><option>Bank Transfer</option><option>MCL Wallet</option></select></label>
                <label className="text-[13px]">Due date<input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></label>
              </div>
              <div className="flex items-start gap-2 bg-[#FFE600]/10 border border-[#FFE600]/30 rounded-2xl p-3 mt-4 text-[13px]"><Lock size={16} className="shrink-0 mt-0.5 text-[#FFE600]" /><p><b>Escrow hold notice:</b> Funds are held until Confirm + 7-day cooling. Contributors earn only from Delivered + Confirmed + checksum-verified videos. Amounts shown are <b>eligible</b> — never guaranteed.</p></div>
              <div className="flex flex-wrap gap-2 mt-4">
                <button disabled={busy} onClick={createInvoice} className="bg-[#FFE600] text-black font-semibold px-4 py-2.5 rounded-full flex gap-1 items-center"><Plus size={16} /> Create invoice</button>
                {selected && (
                  <>
                    <button disabled={busy || selected.value.status !== 'Unpaid'} onClick={() => paySelected(false)} className="bg-white text-black font-semibold px-4 py-2.5 rounded-full flex gap-1 items-center"><Coins size={16} /> Pay — {method === 'Stripe' ? 'mock Stripe checkout' : 'Pay now'}</button>
                    <button disabled={busy || !canAdmin || selected.value.status !== 'Unpaid'} onClick={() => paySelected(true)} className="border border-white/25 px-4 py-2.5 rounded-full">Mark Paid (Admin · bank transfer)</button>
                  </>
                )}
              </div>
              {selected && <p className="text-[13px] text-zinc-400 mt-3">Selected: <b className="text-white">{selected.value.paymentId}</b> · {selected.value.packageId} {selected.value.taskName} · {money(selected.value.amountDue)} · {selected.value.method} · Due {fmtDate(selected.value.dueDate)}</p>}
            </div>

            <div className="glass p-4 sm:p-5">
              <div className="flex flex-wrap justify-between gap-2"><h2 className="font-head text-[20px]">Contributor earnings</h2><span className="chip bg-white/10">MF-XXXX ONLY · NO NAMES</span></div>
              <p className="text-[13px] text-zinc-400 mt-1">{selected ? `For ${selected.value.paymentId} — ${selected.value.taskName}` : 'Select an invoice to see its earnings.'} {role === 'Contributor' && `Showing ${myCode} only.`}</p>
              <div className="overflow-x-auto mt-3">
                <table className="w-full min-w-[620px] text-[13px]">
                  <thead><tr className="text-left font-mono2 text-[11px] text-zinc-400"><th className="py-2">Contributor</th><th>Videos*</th><th>Eligible hrs</th><th>Rate/hr</th><th>Gross eligible</th><th>Fee 12%</th><th>Net eligible</th><th>Status</th><th>Action</th></tr></thead>
                  <tbody>
                    {selectedPayouts.map((po) => {
                      const v = po.value;
                      return (
                        <tr key={po.id} className="border-t border-white/10">
                          <td className="py-3 font-mono2">{v.contributorCode}</td>
                          <td>{selected ? Math.round(selected.value.videoCount * (v.eligibleHours / Math.max(1, selected.value.eligibleHours))) : '—'}</td>
                          <td>{v.eligibleHours}</td>
                          <td>{money(v.ratePerHour)}</td>
                          <td>{money(v.gross)}</td>
                          <td>{money(v.fee)}</td>
                          <td className="font-semibold">{money(v.net)}</td>
                          <td>{statusChip(v.status)}</td>
                          <td>{v.status === 'Released' ? <span className="text-[#8FFF4A] text-[12px]">Paid out</span> : <button disabled={busy || !canAdmin} onClick={() => releaseOnePayout(po)} className="bg-[#8FFF4A] text-black px-3 py-1.5 rounded-full text-[12px] font-semibold whitespace-nowrap">Release payout</button>}</td>
                        </tr>
                      );
                    })}
                    {selectedPayouts.length === 0 && <tr><td colSpan={9} className="py-4 text-zinc-400">No earnings rows for this invoice in this view.</td></tr>}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] text-zinc-500 mt-2">*Video split is shown proportionally to eligible hours for this invoice. Earnings are eligible only — no guaranteed pay, no cash-out promise.</p>
              {selected && <div className="flex flex-wrap items-center gap-2 mt-3 bg-white/5 rounded-2xl p-3 text-[13px]"><Clock3 size={16} className="text-[#FFE600]" /><span>Cooling: <b>{coolingLabel(selected.value)}</b></span><span className="text-zinc-400">· Confirmed: {selected.value.confirmed ? 'Yes' : 'No'} · Checksum: {selected.value.checksumVerified ? 'Verified' : 'Not verified'}</span></div>}
            </div>
          </section>

          <section className="space-y-4">
            <div className="glass p-4">
              <div className="flex justify-between items-center"><h2 className="font-head text-[18px]">Payout status</h2><ShieldCheck className="text-[#00E5C0]" /></div>
              {selected ? (
                <>
                  <p className="font-mono2 text-[12px] mt-2">{selected.value.paymentId} · {money(selected.value.amountDue)}</p>
                  <ol className="mt-4 space-y-0">
                    {flowSteps.map((s, i) => {
                      const done = i < flowIndex;
                      const cur = i === flowIndex;
                      return (
                        <li key={s} className="flex gap-3">
                          <div className="flex flex-col items-center">
                            <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[12px] font-bold ${done ? 'bg-[#8FFF4A] text-black' : cur ? 'bg-[#FFE600] text-black' : 'bg-white/10'}`}>{done ? '✓' : i + 1}</span>
                            {i < 3 && <span className="w-px h-6 bg-white/20" />}
                          </div>
                          <div className="pb-4">
                            <p className={`text-[14px] font-semibold ${cur ? '' : 'text-zinc-400'}`}>{s}</p>
                            <p className="text-[12px] text-zinc-500">
                              {i === 0 && (selected.value.createdAt ? `Created ${fmtTime(selected.value.createdAt)}` : '')}
                              {i === 1 && (selected.value.paidAt ? `Paid ${fmtTime(selected.value.paidAt)} · Cooling ${coolingLabel(selected.value)}` : 'Awaiting payment')}
                              {i === 2 && (selected.value.releasedAt ? `Released ${fmtTime(selected.value.releasedAt)}` : 'Awaiting release')}
                              {i === 3 && (selected.value.status === 'Released' ? 'Paid out to eligible contributors' : '—')}
                            </p>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                  {selected.value.status === 'Disputed' && (
                    <p className="bg-[#FF8A00]/15 border border-[#FF8A00]/40 rounded-xl p-3 text-[13px] flex gap-2">
                      <AlertTriangle size={16} /> Disputed — payout frozen.
                      {canAdmin && <button disabled={busy} onClick={async () => { setBusy(true); try { await clearDisputeInDb(idByPay[selected.value.paymentId] || selected.id, 'ADMIN-001'); await refresh('Dispute cleared — back to Paid-Held. Cooling unchanged.'); } catch (e) { setNotice(e instanceof Error ? e.message : String(e)); setBusy(false); } }} className="ml-auto underline">Clear dispute</button>}
                    </p>
                  )}
                  {selected.value.status === 'Refunded' && <p className="bg-white/10 rounded-xl p-3 text-[13px]">Refunded — funds returned. No payout released.</p>}
                  <div className="grid gap-2 mt-2">
                    <button disabled={busy || !canAdmin} onClick={releaseSelected} className="bg-[#8FFF4A] text-black font-semibold py-2.5 rounded-full">Release payout</button>
                    <button disabled={busy || !canAdmin || selected.value.status === 'Released'} onClick={refundSelected} className="border border-white/25 py-2.5 rounded-full">Refund (Admin · before Release)</button>
                    <button disabled={busy || !(role === 'Buyer' || canAdmin) || selected.value.status === 'Released'} onClick={disputeSelected} className="border border-[#FF8A00]/60 text-[#FF8A00] py-2.5 rounded-full flex items-center justify-center gap-1"><Ban size={16} /> Dispute (Buyer · before Release)</button>
                  </div>
                  <p className="text-[11px] text-zinc-500 mt-2">Release requires: Confirmed + cooling passed + checksum verified. {selected.value.status === 'PaidHeld' && releaseBlockReason(selected.value) && <span className="text-amber-300">{releaseBlockReason(selected.value)}</span>}</p>
                </>
              ) : (
                <p className="text-zinc-400 text-sm mt-2">Select an invoice.</p>
              )}
            </div>

            <div className="glass p-4">
              <h2 className="font-head text-[18px]">Audit log</h2>
              <p className="text-[12px] text-zinc-400">Timestamp · Actor code · Action · Amount · Result</p>
              <div className="mt-3 space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {[...audits].sort((a, b) => b.value.at.localeCompare(a.value.at)).filter((a) => !selected || a.value.paymentId === selected.value.paymentId).map((a) => {
                  const v = a.value;
                  return (
                    <div key={a.id} className="bg-white/[.04] rounded-xl p-3 text-[12px]">
                      <div className="flex justify-between gap-2"><span className="font-mono2">{fmtTime(v.at)}</span><b>{money(v.amount)}</b></div>
                      <p className="mt-1"><span className="font-mono2 text-[#FFE600]">{v.actor}</span> · {v.action}</p>
                      <p className="text-zinc-400 [overflow-wrap:anywhere]">{v.result}</p>
                    </div>
                  );
                })}
                {audits.length === 0 && <p className="text-zinc-400 text-sm">No audit entries yet.</p>}
              </div>
            </div>

            <div className="glass p-4">
              <button onClick={() => setShowSchema(!showSchema)} className="w-full flex justify-between items-center"><span className="font-head">Schema panel</span>{showSchema ? <ChevronUp /> : <ChevronDown />}</button>
              {showSchema && (
                <div className="mt-3 text-[12px] font-mono2 space-y-3 [overflow-wrap:anywhere]">
                  <div><p className="text-[#FFE600]">Payments — os09_buyer_payments</p><p className="text-zinc-300">{'{ id, paymentId: PAY-001, packageId, taskName, buyerCode: B-xxx, buyerCompany (Admin+Buyer only), licence, eligibleHours, ratePerHour, amountDue, currency: GBP, method, status: Unpaid | PaidHeld | Released | Refunded | Disputed, paidAt, releasedAt, createdAt }'}</p></div>
                  <div><p className="text-[#00E5C0]">Payouts — os09_contributor_payouts</p><p className="text-zinc-300">{'{ id, payoutId: PO-001, paymentId, contributorCode: MF-XXXX, eligibleHours, gross, fee, net, status: Pending | Eligible | Released | Held, releasedAt }'}</p></div>
                  <p className="text-zinc-400">Pattern: shared Postgres via VPS. Seed only if empty. No legalName / displayName / phone / email / address / face.</p>
                  <p className="text-zinc-400">OS 09 does NOT store legal proof (OS 10). Pay is eligible licensed hours only.</p>
                </div>
              )}
            </div>
          </section>
        </main>

        <footer className="mt-6 flex flex-wrap gap-3 items-center justify-between text-[12px] text-zinc-500">
          <p>OS 09 sits on OS 04–08. Buyer pays → Escrow / Hold → Eligible earnings → Payout after Confirm + cooling.</p>
          <button onClick={() => { setExpanded(expanded === 'about' ? '' : 'about'); }} className="underline">How eligibility works</button>
        </footer>
        {expanded === 'about' && <div className="glass p-4 mt-3 text-[14px] text-zinc-200">Contributors earn only from Delivered + Confirmed + checksum-verified videos. The table shows eligible hours, gross eligible, platform fee and net eligible. Nothing here promises guaranteed pay or a cash-out.</div>}
      </div>
    </div>
  );
}
