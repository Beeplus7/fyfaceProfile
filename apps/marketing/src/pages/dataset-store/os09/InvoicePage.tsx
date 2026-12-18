import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Download, FileText, ShieldCheck, Wallet } from 'lucide-react';
import { buildInvoice, invoiceJson, loadInvoice, type EligibleInvoice } from '../../../lib/os09/invoiceStore';
import { loadPayHandoff } from '../../../lib/os09/payHandoff';
import '../os08/blueprint.css';

function Field({ k, v }: { k: string; v: string }) {
  return (
    <div className="glass p-4">
      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8E86AD]">{k}</p>
      <p className="mt-1.5 text-sm font-bold text-[#F6F3FF] [overflow-wrap:anywhere]">{v}</p>
    </div>
  );
}

function resolveInvoice(id: string | null): EligibleInvoice | null {
  const saved = loadInvoice(id);
  if (saved) return saved;
  const h = loadPayHandoff();
  if (!h) return null;
  return buildInvoice(h);
}

export default function InvoicePage() {
  const [sp] = useSearchParams();
  const inv = useMemo(() => resolveInvoice(sp.get('id')), [sp]);

  function downloadJson() {
    if (!inv) return;
    const blob = new Blob([invoiceJson(inv)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${inv.invoiceId}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  if (!inv) {
    return (
      <main className="mx-auto max-w-[1280px] px-4 pb-16 pt-6 sm:px-6">
        <p className="text-[11px] font-bold tracking-[0.18em] text-white/60">OS 09 · ELIGIBLE INVOICE</p>
        <h1 className="font-head mt-2 text-[clamp(1.6rem,3.4vw,2.35rem)] font-bold">No invoice yet</h1>
        <p className="mt-2 max-w-xl text-sm text-[#B9B0D6]">Finish Delivery, then let MICA build the eligible-hours invoice with you.</p>
        <Link to="/dataset-store/os09" className="mt-6 inline-flex items-center gap-1 rounded-full px-5 py-2.5 text-sm font-extrabold text-[#0B0B1E]" style={{ background: '#8FFF4A' }}>
          Open Invoice Wizard <ArrowRight size={14} />
        </Link>
      </main>
    );
  }

  return (
    <main id="blueprint-print" className="blueprint-page mx-auto max-w-[1280px] px-4 pb-16 pt-6 sm:px-6">
      <p className="text-[11px] font-bold tracking-[0.18em] text-white/60">OS 09 · ACCOUNT STYLE · ELIGIBLE HOURS INVOICE</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-head text-[clamp(1.6rem,3.4vw,2.35rem)] font-bold leading-tight">Eligible invoice</h1>
          <p className="mt-1 max-w-xl text-sm text-[#B9B0D6]">{inv.notice}</p>
        </div>
        <span className="rounded-full px-3 py-1.5 text-[11px] font-extrabold tracking-wider" style={{ background: 'rgba(143,255,74,.16)', color: '#8FFF4A' }}>
          {inv.status} · {inv.invoiceId}
        </span>
      </div>

      <section className="mt-6 grid items-start gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <article className="glass-strong p-5 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[11px] font-bold tracking-wider text-[#8FFF4A]">{inv.contributorCode}</p>
              <h2 className="font-head mt-1 text-[clamp(1.4rem,3vw,2rem)] font-bold [overflow-wrap:anywhere]">{inv.taskName}</h2>
              <p className="mt-1 text-sm text-[#B9B0D6]">
                {inv.invoiceId} · {inv.packageId} · {inv.videoId}
              </p>
            </div>
            <div className="grid h-[88px] w-[88px] flex-none place-items-center rounded-2xl border border-white/12 bg-white/[0.06]">
              <Wallet size={36} className="text-[#8FFF4A]" />
              <span className="mt-1 text-[9px] font-extrabold tracking-wider text-white/40">MFC</span>
            </div>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {inv.lines.map((row) => (
              <Field key={row.label} k={row.label} v={row.value} />
            ))}
          </div>
        </article>

        <div className="grid gap-4">
          <article className="glass p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8E86AD]">Pay rules</p>
            <ul className="mt-4 space-y-3">
              {[
                { k: 'Eligible hours', v: String(inv.eligibleHours) },
                { k: 'Spend-only', v: 'MFC inside MyFace if buyer settles' },
                { k: 'Never guaranteed', v: 'Not owed · no cash-out' },
                { k: 'Buyer', v: 'Hidden in contributor view' },
              ].map((row) => (
                <li key={row.k} className="flex items-center gap-3 rounded-2xl bg-white/5 px-3 py-3">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-[#8FFF4A]">
                    <ShieldCheck size={16} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[11px] text-[#8E86AD]">{row.k}</span>
                    <span className="block text-sm font-bold">{row.v}</span>
                  </span>
                </li>
              ))}
            </ul>
          </article>

          <div className="no-print flex flex-wrap gap-2">
            <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-full px-5 py-2.5 text-sm font-extrabold text-[#0B0B1E]" style={{ background: '#8FFF4A' }}>
              <Download size={14} /> Download PDF
            </button>
            <button type="button" onClick={downloadJson} className="inline-flex items-center gap-1 rounded-full border border-white/15 px-5 py-2.5 text-sm font-bold">
              <FileText size={14} /> Save invoice
            </button>
            <Link to="/dataset-store/os09" className="rounded-full bg-white px-5 py-2.5 text-sm font-bold text-[#0B0B1E]">
              Wizard
            </Link>
          </div>
        </div>
      </section>

      <p className="mt-8 text-center text-xs text-[#8E86AD]">Eligible licensed hours only. Spend-only, never guaranteed, never owed, no cash-out.</p>
    </main>
  );
}
