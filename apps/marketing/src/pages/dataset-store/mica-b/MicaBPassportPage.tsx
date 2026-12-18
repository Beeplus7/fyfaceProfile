import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, BadgeCheck, Building2, QrCode, ShieldCheck } from 'lucide-react';
import { hydrateBuyer, loadBuyer } from '../../../lib/mica-b/store';
import { BUYER_TYPE_LABEL, LEVEL_LABEL_B, type BuyerMemory } from '../../../lib/mica-b/types';
import { scoreBuyer } from '../../../lib/mica-b/readiness';
import { buildSpecFilters } from '../../../lib/mica-b/matching';
import { loadOnboardingMemory } from '../../../lib/uprm/db';
import { dashboardHref, resolveSession } from '../../../lib/production/session';
import type { OnboardingMemory } from '../../../lib/uprm/schema';

function tone(v: string): string {
  const s = v.toLowerCase();
  if (s.includes('verif') || s.includes('pass') || s.includes('on file') || s.includes('qualified')) return '#8FFF4A';
  if (s.includes('progress') || s.includes('pilot')) return '#00E5C0';
  if (s.includes('pending') || s.includes('not ')) return '#FFE600';
  return '#F6F3FF';
}

export default function MicaBPassportPage() {
  const [sp] = useSearchParams();
  const session = resolveSession(sp);
  const [mem, setMem] = useState<BuyerMemory | null>(() => loadBuyer());
  const [uprm, setUprm] = useState<OnboardingMemory | null>(null);

  useEffect(() => {
    const code = session.code || mem?.code || '';
    void hydrateBuyer(code).then((row) => {
      if (row) setMem(row);
    });
    if (!code) return;
    void loadOnboardingMemory(code, 'buyer')
      .then((row) => {
        if (row) setUprm(row);
      })
      .catch(() => undefined);
  }, [session.code, mem?.code]);

  const r = mem ? scoreBuyer(mem) : null;
  const type = mem?.company.type ? BUYER_TYPE_LABEL[mem.company.type] : 'Type pending';
  const filters = mem ? buildSpecFilters(mem) : [];
  const name = mem?.company.legalName || session.displayName || 'Buyer';
  const code = mem?.code || session.code || 'MB-······';
  const dash = dashboardHref('buyer', session.code || mem?.code || '');
  const rows: [string, string][] = [
    ['Company', mem?.company.kycStatus === 'passed' ? 'Verified' : 'Pending'],
    ['DPA / NDA', mem?.demand.dpa || mem?.legal.items.find((i) => i.id === 'L02')?.accepted ? 'On file' : 'Pending'],
    ['Licence', mem?.legal.licence || 'Not set'],
    ['QA threshold', mem?.qa.threshold ? `${mem.qa.threshold} · sample ${mem.qa.samplePct || '—'}` : 'Not set'],
    ['Pilot', mem?.pilot.status === 'passed' ? 'Passed' : mem?.pilot.status === 'in_progress' ? '10 videos · 7 days' : 'Not started'],
    ['Spend', mem?.commercial.spendDemo || '— until licensed'],
    ['Acceptance', mem?.commercial.acceptancePct != null ? `${mem.commercial.acceptancePct}%` : '—'],
    ['Status', mem?.status || 'Registered'],
  ];

  return (
    <main className="mx-auto max-w-[1280px] px-4 pb-16 pt-6 sm:px-6">
      <p className="text-[11px] font-bold tracking-[0.18em] text-white/60">OS 01 · ACCOUNT · BUYER CREDENTIAL</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-head text-[clamp(1.6rem,3.4vw,2.35rem)] font-bold leading-tight">Demand credential</h1>
          <p className="mt-1 max-w-xl text-sm text-[#B9B0D6]">
            Subject to ongoing verification. Never shows contributor name, face or personal data.
          </p>
        </div>
        <span className="rounded-full px-3 py-1.5 text-[11px] font-extrabold tracking-wider" style={{ background: 'rgba(255,138,0,.16)', color: '#FF8A00' }}>
          {r ? `${r.total}% · ${r.status}` : 'Awaiting companion'}
        </span>
      </div>

      <section className="mt-6 grid items-start gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <article className="glass-strong p-5 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[11px] font-bold tracking-wider text-[#8FFF4A]">{code}</p>
              <h2 className="font-head mt-1 text-[clamp(1.4rem,3vw,2rem)] font-bold [overflow-wrap:anywhere]">{name}</h2>
              <p className="mt-1 text-sm text-[#B9B0D6]">
                {mem ? LEVEL_LABEL_B[mem.level] : 'B0 Registered'} · {type}
              </p>
            </div>
            <div className="grid h-[88px] w-[88px] flex-none place-items-center rounded-2xl border border-white/12 bg-white/[0.06]">
              <QrCode size={36} className="text-white/70" />
              <span className="mt-1 text-[9px] font-extrabold tracking-wider text-white/40">QR</span>
            </div>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {rows.map(([k, v]) => (
              <div key={k} className="glass p-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8E86AD]">{k}</p>
                <p className="mt-1.5 text-sm font-bold [overflow-wrap:anywhere]" style={{ color: tone(v) }}>
                  {v}
                </p>
              </div>
            ))}
          </div>
        </article>

        <div className="grid gap-4">
          <article className="glass p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8E86AD]">UPRM gates</p>
            <ul className="mt-4 space-y-3">
              {[
                { icon: Building2, k: 'Buyer KYC', v: mem?.company.kycStatus === 'passed' ? 'Verified' : uprm?.pdidStatus || 'Pending' },
                { icon: ShieldCheck, k: 'Licence', v: mem?.legal.licence || 'Not set' },
                { icon: BadgeCheck, k: 'Onboarding', v: uprm?.complete ? 'Complete' : 'In progress' },
              ].map((row) => (
                <li key={row.k} className="flex items-center gap-3 rounded-2xl bg-white/5 px-3 py-3">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-[#FF8A00]">
                    <row.icon size={16} />
                  </span>
                  <span>
                    <span className="block text-[11px] text-[#8E86AD]">{row.k}</span>
                    <span className="block text-sm font-bold">{row.v}</span>
                  </span>
                </li>
              ))}
            </ul>
          </article>
          <article className="glass p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#FFE600]">Spec filters · S01–S05</p>
            {filters.length ? (
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {filters.map((t) => (
                  <li key={t.id} className="rounded-full border border-[#FF8A00]/40 bg-[#FF8A00]/10 px-3 py-1 text-[10px] font-bold text-[#FF8A00]" title={t.id}>
                    {t.label}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-[#B9B0D6]">Filters appear once resolution, fps, codec, mount and angle are saved.</p>
            )}
          </article>
          <div className="flex flex-wrap gap-2">
            <Link to={dash} className="inline-flex items-center gap-1 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-[#0B0B1E]">
              Open UPRM <ArrowRight size={14} />
            </Link>
            <Link to="/dataset-store/buyers/onboarding" className="rounded-full border border-white/15 px-5 py-2.5 text-sm font-bold">
              Companion
            </Link>
          </div>
        </div>
      </section>
      <p className="mt-8 text-center text-xs text-[#8E86AD]">Buyer view: codes and hashes only — no contributor personal data.</p>
    </main>
  );
}
