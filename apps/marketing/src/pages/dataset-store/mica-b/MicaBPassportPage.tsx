import { Link } from 'react-router-dom';
import PortalChrome from '../portal/PortalChrome';
import { loadBuyer } from '../../../lib/mica-b/store';
import { BUYER_TYPE_LABEL, LEVEL_LABEL_B } from '../../../lib/mica-b/types';
import { scoreBuyer } from '../../../lib/mica-b/readiness';
import { buildSpecFilters } from '../../../lib/mica-b/matching';

export default function MicaBPassportPage() {
  const mem = loadBuyer();
  const r = mem ? scoreBuyer(mem) : null;
  const type = mem?.company.type ? BUYER_TYPE_LABEL[mem.company.type] : 'Type pending';
  const filters = mem ? buildSpecFilters(mem) : [];

  return (
    <PortalChrome>
      <div className="relative z-[1] mx-auto max-w-[720px] px-4 py-10 lg:px-0">
        <p className="font-mono2 text-[11px] font-bold tracking-[0.16em] text-[#FF8A00]">
          BUYER CREDENTIAL · PHYSICAL AI DEMAND
        </p>
        <h1 className="font-display mt-2 text-[clamp(32px,6vw,52px)] font-black tracking-[-0.05em]">
          MyFace × AiKOVA
        </h1>
        <p className="mt-2 text-[14px] text-white/50">
          Subject to ongoing verification. Never shows contributor name, face or personal data.
        </p>

        <article className="mt-8 overflow-hidden rounded-[28px] border border-white/10 bg-[#111]/90 p-6 backdrop-blur-md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono2 text-[11px] text-[#8FFF4A]">{mem?.code || 'MB-······'}</p>
              <h2 className="font-display mt-1 text-[28px] font-black">
                {mem?.company.legalName || 'Buyer'}
              </h2>
              <p className="text-[13px] text-white/55">
                {mem ? LEVEL_LABEL_B[mem.level] : 'B0 Registered'} · {type}
              </p>
            </div>
            <div className="grid h-20 w-20 place-items-center rounded-2xl bg-white text-[10px] font-bold text-black">
              QR
            </div>
          </div>
          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            {[
              ['Company', mem?.company.kycStatus === 'passed' ? 'Verified' : 'Pending'],
              ['DPA / NDA', mem?.demand.dpa || mem?.legal.items.find((i) => i.id === 'L02')?.accepted ? 'On file' : 'Pending'],
              ['Licence', mem?.legal.licence || 'Not set'],
              ['QA threshold', mem?.qa.threshold ? `${mem.qa.threshold} · sample ${mem.qa.samplePct || '—'}` : 'Not set'],
              ['Pilot', mem?.pilot.status === 'passed' ? 'Passed' : mem?.pilot.status === 'in_progress' ? '10 videos · 7 days' : 'Not started'],
              ['Spend (demo)', mem?.commercial.spendDemo || '— until licensed'],
              ['Acceptance', mem?.commercial.acceptancePct != null ? `${mem.commercial.acceptancePct}%` : '—'],
              ['Status', mem?.status || 'Registered'],
            ].map(([k, v]) => (
              <div key={k} className="rounded-2xl border border-white/10 bg-black/30 px-3 py-3">
                <p className="font-mono2 text-[10px] text-white/40">{k}</p>
                <p className="mt-1 text-[14px] font-bold">{v}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[12px] text-white/40">
            Readiness {r?.total ?? 0}% · {r?.status}. Shareable as a credential, not as a public inbox.
          </p>
          <div className="mt-5 border-t border-white/10 pt-4">
            <p className="font-mono2 text-[10px] text-[#FFE600]">SPEC FILTERS · S01–S05 · MATCH CONTRIBUTOR TAGS</p>
            {filters.length ? (
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {filters.map((t) => (
                  <li
                    key={t.id}
                    className="rounded-full border border-[#FF8A00]/40 bg-[#FF8A00]/10 px-3 py-1 font-mono2 text-[10px] font-bold text-[#FF8A00]"
                    title={t.id}
                  >
                    {t.label}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[13px] text-white/45">
                Filters appear once resolution, fps, codec, mount and angle are saved.
              </p>
            )}
          </div>
        </article>

        <div className="mt-6 flex flex-wrap gap-2">
          <Link
            to="/dataset-store/buyers/onboarding"
            className="rounded-full border border-white/15 px-5 py-3 text-[13px] font-bold"
          >
            ← Companion
          </Link>
          <Link
            to="/dataset-store/buyers/uprm"
            className="rounded-full bg-[#FF8A00] px-5 py-3 text-[13px] font-extrabold text-black"
          >
            Buyer UPRM →
          </Link>
        </div>
      </div>
    </PortalChrome>
  );
}
