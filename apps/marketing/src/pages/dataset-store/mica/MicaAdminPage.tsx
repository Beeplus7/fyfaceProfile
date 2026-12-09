import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import PortalChrome from '../portal/PortalChrome';
import { roster, updateRoster } from '../../../lib/mica/store';
import { LEVEL_LABEL, type ContributorMemory } from '../../../lib/mica/types';
import { scoreReadiness } from '../../../lib/mica/readiness';

const FUNNEL = [
  ['Registration', 100],
  ['Identity', 84],
  ['Professional', 79],
  ['Equipment', 75],
  ['MICA training', 71],
  ['Practical', 59],
  ['Final qualification', 48],
] as const;

export default function MicaAdminPage() {
  const [rows, setRows] = useState(() => roster());
  const [open, setOpen] = useState<ContributorMemory | null>(null);
  const counts = useMemo(() => {
    const n = rows.length;
    return {
      registered: n,
      identity: rows.filter((r) => r.identity.kycStatus === 'passed').length,
      training: rows.filter((r) => Object.values(r.quality.modules).filter((m) => m.done).length >= 6).length,
      qualified: rows.filter((r) => r.level >= 3).length,
    };
  }, [rows]);

  const act = (row: ContributorMemory, status: string) => {
    setRows(updateRoster(row.id, { status, level: status === 'Qualified' ? 3 : row.level }));
    setOpen(null);
  };

  return (
    <PortalChrome>
      <div className="relative z-[1] mx-auto max-w-[1180px] px-4 py-10 lg:px-8">
        <p className="font-mono2 text-[11px] font-bold tracking-[0.16em] text-[#FFE500]">
          ADMIN ONBOARDING CONTROL · MINIMAL UPRM PREVIEW
        </p>
        <h1 className="font-display mt-2 text-[clamp(32px,5vw,52px)] font-black tracking-[-0.05em]">
          Factory gate.
        </h1>
        <p className="mt-2 max-w-xl text-[14px] text-white/50">
          Five memories per contributor. Approve / request correction / reject with reason. Full Data
          Factory waits for the next brief.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-4">
          {[
            ['Registered', counts.registered],
            ['Identity verified', counts.identity],
            ['Training completed', counts.training],
            ['Fully qualified', counts.qualified],
          ].map(([k, v]) => (
            <div key={k} className="rounded-[24px] border border-white/10 bg-[#111]/90 p-5">
              <p className="font-mono2 text-[10px] text-white/40">{k}</p>
              <p className="font-display mt-1 text-[28px] font-black">{v}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 overflow-hidden rounded-[24px] border border-white/10 bg-[#111]/90 p-5">
          <p className="font-mono2 text-[10px] text-[#8FFF4A]">FUNNEL · ILLUSTRATIVE 100 COHORT</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {FUNNEL.map(([k, v]) => (
              <div key={k} className="min-w-[120px] flex-1 rounded-2xl bg-black/40 px-3 py-3">
                <p className="text-[11px] text-white/45">{k}</p>
                <p className="font-display text-[22px] font-black">{v}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6 overflow-x-auto rounded-[24px] border border-white/10">
          <table className="min-w-full text-left text-[13px]">
            <thead className="bg-[#111] font-mono2 text-[10px] uppercase tracking-[0.12em] text-white/40">
              <tr>
                <th className="px-4 py-3">Contributor</th>
                <th className="px-4 py-3">Category</th>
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
                      {row.identity.displayName || row.identity.firstName} · {row.code}
                    </p>
                    <p className="text-[11px] text-white/40">{row.identity.email}</p>
                  </td>
                  <td className="px-4 py-3">{row.skills.categories[0] || '—'}</td>
                  <td className="px-4 py-3">{row.status}</td>
                  <td className="px-4 py-3">{LEVEL_LABEL[row.level]}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      <button type="button" className="rounded-full bg-[#8FFF4A] px-3 py-1 text-[11px] font-extrabold text-black" onClick={() => act(row, 'Qualified')}>
                        Approve
                      </button>
                      <button type="button" className="rounded-full border border-white/15 px-3 py-1 text-[11px]" onClick={() => act(row, 'Correction requested')}>
                        Correction
                      </button>
                      <button type="button" className="rounded-full border border-rose-400/40 px-3 py-1 text-[11px] text-rose-300" onClick={() => act(row, 'Rejected')}>
                        Reject
                      </button>
                      <button type="button" className="rounded-full border border-white/15 px-3 py-1 text-[11px]" onClick={() => setOpen(row)}>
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
          <article className="mt-6 rounded-[24px] border border-[#FFE500]/30 bg-[#111] p-5">
            <div className="flex justify-between gap-3">
              <h2 className="font-display text-[24px] font-black">
                {open.code} · 5 memories
              </h2>
              <button type="button" className="text-[12px] text-white/50" onClick={() => setOpen(null)}>
                Close
              </button>
            </div>
            {(() => {
              const r = scoreReadiness(open);
              return (
                <p className="mt-1 text-[12px] text-white/45">
                  Readiness {r.total}% · practical {open.quality.practical.total ?? '—'} · consents{' '}
                  {open.consents.items.filter((i) => i.accepted).length}/20
                </p>
              );
            })()}
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {[
                ['Identity', `${open.identity.firstName} ${open.identity.surname} · ${open.identity.kycStatus || 'none'} · ${open.identity.kycProvider || 'no provider'}`],
                ['Skill', `${open.skills.profession || '—'} · ${open.skills.years ?? 0}y · ${open.skills.categories.join(', ')}`],
                ['Environment + equipment', `${open.environment.recordWhere || '—'} · phone ${open.equipment.smartphone ? 'yes' : 'no'} · chest ${open.equipment.chestMount ? 'yes' : 'no'}`],
                ['Consent', `${open.consents.items.filter((i) => i.accepted).length} accepted · v1.0 timestamps`],
                ['Quality', `Academy ${Object.values(open.quality.modules).filter((m) => m.done).length}/6 · quiz ${open.quality.knowledge.correct}/8 · QA ${open.quality.practical.total ?? '—'}`],
              ].map(([k, v]) => (
                <div key={k} className="rounded-2xl border border-white/10 p-4">
                  <p className="font-mono2 text-[10px] text-[#8FFF4A]">{k}</p>
                  <p className="mt-1 text-[13px] leading-relaxed">{v}</p>
                </div>
              ))}
            </div>
          </article>
        ) : null}

        <Link to="/dataset-store/contributors/onboarding" className="mt-6 inline-block text-[13px] text-white/50">
          ← MICA companion
        </Link>
      </div>
    </PortalChrome>
  );
}
