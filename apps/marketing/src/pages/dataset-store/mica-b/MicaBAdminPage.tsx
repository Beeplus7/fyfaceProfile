import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import PortalChrome from '../portal/PortalChrome';
import { buyerRoster, updateBuyerRoster } from '../../../lib/mica-b/store';
import { BUYER_TYPE_LABEL, LEVEL_LABEL_B, type BuyerMemory } from '../../../lib/mica-b/types';
import { scoreBuyer } from '../../../lib/mica-b/readiness';
import { buildSpecFilters } from '../../../lib/mica-b/matching';

export default function MicaBAdminPage() {
  const [rows, setRows] = useState(() => buyerRoster());
  const [open, setOpen] = useState<BuyerMemory | null>(null);
  const counts = useMemo(() => {
    return {
      registered: rows.length,
      verified: rows.filter((r) => r.company.kycStatus === 'passed').length,
      pilot: rows.filter((r) => r.pilot.status === 'in_progress' || r.pilot.status === 'passed').length,
      qualified: rows.filter((r) => r.level >= 3).length,
    };
  }, [rows]);

  const act = (row: BuyerMemory, status: string) => {
    const patch: Partial<BuyerMemory> = { status };
    if (status === 'Qualified') {
      patch.level = 3;
      patch.pilot = { ...row.pilot, status: 'passed', result: 'Admin approval' };
    }
    setRows(updateBuyerRoster(row.id, patch));
    setOpen(null);
  };

  return (
    <PortalChrome>
      <div className="relative z-[1] mx-auto max-w-[1180px] px-4 py-10 lg:px-8">
        <p className="font-mono2 text-[11px] font-bold tracking-[0.16em] text-[#FF8A00]">
          ADMIN BUYER QUEUE · MINIMAL UPRM PREVIEW
        </p>
        <h1 className="font-display mt-2 text-[clamp(32px,5vw,52px)] font-black tracking-[-0.05em]">
          Demand gate.
        </h1>
        <p className="mt-2 max-w-xl text-[14px] text-white/50">
          Five memories per buyer. Approve / request correction / reject. Full Data Factory waits.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-4">
          {[
            ['Registered', counts.registered],
            ['Company verified', counts.verified],
            ['Pilot', counts.pilot],
            ['Qualified buyers', counts.qualified],
          ].map(([k, v]) => (
            <div key={k} className="rounded-[24px] border border-white/10 bg-[#111]/90 p-5">
              <p className="font-mono2 text-[10px] text-white/40">{k}</p>
              <p className="font-display mt-1 text-[28px] font-black">{v}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 overflow-x-auto rounded-[24px] border border-white/10">
          <table className="min-w-full text-left text-[13px]">
            <thead className="bg-[#111] font-mono2 text-[10px] uppercase tracking-[0.12em] text-white/40">
              <tr>
                <th className="px-4 py-3">Buyer</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Level</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-white/10 bg-[#0B0B0B]/80">
                  <td className="px-4 py-3">
                    <p className="font-bold">
                      {row.company.legalName || row.company.contactName} · {row.code}
                    </p>
                    <p className="text-[11px] text-white/40">{row.company.email}</p>
                  </td>
                  <td className="px-4 py-3">{row.company.type ? BUYER_TYPE_LABEL[row.company.type] : '—'}</td>
                  <td className="px-4 py-3">{row.status}</td>
                  <td className="px-4 py-3">{LEVEL_LABEL_B[row.level]}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      <button
                        type="button"
                        className="rounded-full bg-[#8FFF4A] px-3 py-1 text-[11px] font-extrabold text-black"
                        onClick={() => act(row, 'Qualified')}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="rounded-full border border-white/15 px-3 py-1 text-[11px]"
                        onClick={() => act(row, 'Correction requested')}
                      >
                        Correction
                      </button>
                      <button
                        type="button"
                        className="rounded-full border border-rose-400/40 px-3 py-1 text-[11px] text-rose-300"
                        onClick={() => act(row, 'Rejected')}
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        className="rounded-full border border-white/15 px-3 py-1 text-[11px]"
                        onClick={() => setOpen(row)}
                      >
                        Memories
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {open ? (
          <article className="mt-6 rounded-[24px] border border-[#FF8A00]/30 bg-[#111] p-5">
            <div className="flex justify-between gap-3">
              <h2 className="font-display text-[24px] font-black">{open.code} · 5 memories</h2>
              <button type="button" className="text-[12px] text-white/50" onClick={() => setOpen(null)}>
                Close
              </button>
            </div>
            {(() => {
              const r = scoreBuyer(open);
              const filters = buildSpecFilters(open);
              return (
                <>
                  <p className="mt-1 text-[12px] text-white/45">
                    Readiness {r.total}% · legal {open.legal.items.filter((i) => i.accepted).length}/16 · pilot{' '}
                    {open.pilot.status}
                  </p>
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    {[
                      ['Company', `${open.company.legalName || '—'} · ${open.company.kycStatus || 'none'} · ${open.company.type || 'type TBC'}`],
                      ['Demand', `${open.demand.model || '—'} · useless-if: ${open.demand.uselessIf || '—'}`],
                      ['Spec S01–S05', filters.map((f) => f.label).join(' · ') || '—'],
                      ['Legal', `${open.legal.items.filter((i) => i.accepted).length} accepted · ${open.legal.licence || 'licence TBC'}`],
                      ['QA + delivery', `threshold ${open.qa.threshold || '—'} · ${open.qa.delivery || '—'}`],
                      ['Commercial', `${open.commercial.pricing || '—'} · ${open.commercial.status} · pilot ${open.pilot.status}`],
                    ].map(([k, v]) => (
                      <div key={k} className="rounded-2xl border border-white/10 p-4">
                        <p className="font-mono2 text-[10px] text-[#FF8A00]">{k}</p>
                        <p className="mt-1 text-[13px] leading-relaxed">{v}</p>
                      </div>
                    ))}
                  </div>
                </>
              );
            })()}
          </article>
        ) : null}

        <Link to="/dataset-store/buyers/onboarding" className="mt-6 inline-block text-[13px] text-white/50">
          ← MICA-B companion
        </Link>
      </div>
    </PortalChrome>
  );
}
