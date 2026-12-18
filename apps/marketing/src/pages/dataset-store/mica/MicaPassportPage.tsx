import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, BadgeCheck, MapPin, QrCode, ShieldCheck, User } from 'lucide-react';
import { hydrateMe, loadMe } from '../../../lib/mica/store';
import { LEVEL_LABEL, type ContributorMemory } from '../../../lib/mica/types';
import { scoreReadiness } from '../../../lib/mica/readiness';
import { buildBuyerTags } from '../../../lib/mica/matching';
import { loadOnboardingMemory } from '../../../lib/uprm/db';
import { dashboardHref, resolveSession } from '../../../lib/production/session';
import type { OnboardingMemory } from '../../../lib/uprm/schema';
import { BuyerTagCloud } from './MicaBuyerBridge';
import ProcessAnalysisPanel from '../shared/ProcessAnalysisPanel';

function tone(v: string): { bg: string; fg: string } {
  const s = v.toLowerCase();
  if (s.includes('verif') || s.includes('assess') || s.includes('complet') || s.includes('qualified') || s.includes('pass')) {
    return { bg: 'rgba(143,255,74,.16)', fg: '#8FFF4A' };
  }
  if (s.includes('progress') || s.includes('remote')) return { bg: 'rgba(0,229,192,.16)', fg: '#00E5C0' };
  if (s.includes('pending') || s.includes('not ')) return { bg: 'rgba(255,230,0,.16)', fg: '#FFE600' };
  return { bg: 'rgba(255,255,255,.08)', fg: '#F6F3FF' };
}

function Field({ k, v }: { k: string; v: string }) {
  const t = tone(v);
  return (
    <div className="glass p-4">
      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8E86AD]">{k}</p>
      <p className="mt-1.5 text-sm font-bold [overflow-wrap:anywhere]" style={{ color: t.fg }}>
        {v}
      </p>
    </div>
  );
}

export default function MicaPassportPage() {
  const [sp] = useSearchParams();
  const session = resolveSession(sp);
  const [mem, setMem] = useState<ContributorMemory | null>(() => loadMe());
  const [uprm, setUprm] = useState<OnboardingMemory | null>(null);

  useEffect(() => {
    const code = session.code || mem?.code || '';
    void hydrateMe(code).then((row) => {
      if (row) setMem(row);
    });
    if (!code) return;
    void loadOnboardingMemory(code, 'contributor')
      .then((row) => {
        if (row) setUprm(row);
      })
      .catch(() => undefined);
  }, [session.code, mem?.code]);

  const r = mem ? scoreReadiness(mem) : null;
  const skills = mem?.skills.categories.join(' · ') || mem?.skills.profession || 'Craft pending';
  const name = mem?.identity.displayName || mem?.identity.firstName || session.displayName || 'Contributor';
  const code = mem?.code || session.code || 'MF-······';
  const dash = dashboardHref('contributor', session.code || mem?.code || '');
  const rows: [string, string][] = [
    ['Identity', mem?.identity.kycStatus === 'passed' ? 'Verified' : uprm?.pdidStatus === 'Verified' ? 'Verified' : 'Pending'],
    ['Professional', mem?.skills.profession ? `${mem.skills.profession} · self-reported until admin` : 'Pending'],
    ['Equipment', mem?.equipment.smartphone || mem?.equipment.actionCamera ? 'Assessed' : 'Pending'],
    ['MICA training', Object.values(mem?.quality.modules || {}).filter((m) => m.done).length >= 6 ? 'Completed' : 'In progress'],
    ['Practical QA', mem?.quality.practical.total != null ? `${mem.quality.practical.total}/100` : 'Not sat'],
    ['Recording modes', mem?.environment.supervisorOk ? 'Remote & on-site' : 'Remote'],
    ['Commercial permissions', mem?.environment.permission ? 'Task-specific approval' : 'Not established'],
    ['Status', mem?.status || 'Registered'],
  ];

  return (
    <main className="mx-auto max-w-[1280px] px-4 pb-16 pt-6 sm:px-6">
      <p className="text-[11px] font-bold tracking-[0.18em] text-white/60">OS 01 · ACCOUNT · DIGITAL PASSPORT</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-head text-[clamp(1.6rem,3.4vw,2.35rem)] font-bold leading-tight">Workforce credential</h1>
          <p className="mt-1 max-w-xl text-sm text-[#B9B0D6]">
            Subject to ongoing verification. Shareable as a credential, not a public inbox — not a licence to film anywhere.
          </p>
        </div>
        <span className="rounded-full px-3 py-1.5 text-[11px] font-extrabold tracking-wider" style={{ background: 'rgba(143,255,74,.16)', color: '#8FFF4A' }}>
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
                {mem ? LEVEL_LABEL[mem.level] : 'L0 Registered'} · {skills}
              </p>
              {(uprm?.location || mem?.identity.city) && (
                <p className="mt-2 inline-flex items-center gap-1 text-xs text-[#8E86AD]">
                  <MapPin size={12} />
                  {uprm?.location || [mem?.identity.city, mem?.identity.country].filter(Boolean).join(', ')}
                </p>
              )}
            </div>
            <div className="grid h-[88px] w-[88px] flex-none place-items-center rounded-2xl border border-white/12 bg-white/[0.06]">
              <QrCode size={36} className="text-white/70" />
              <span className="mt-1 text-[9px] font-extrabold tracking-wider text-white/40">QR</span>
            </div>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {rows.map(([k, v]) => (
              <Field key={k} k={k} v={v} />
            ))}
          </div>

          <div className="mt-6">
            <div className="flex justify-between text-xs font-bold text-[#8E86AD]">
              <span>Readiness</span>
              <span>{r?.total ?? 0}%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-[#8FFF4A]" style={{ width: `${Math.max(4, r?.total ?? 0)}%` }} />
            </div>
          </div>
        </article>

        <div className="grid gap-4">
          <ProcessAnalysisPanel
            kind="memory"
            title="Companion memory"
            subtitle="Memory trace — no video playback on Account / Memory."
            rows={[
              ['Identity', rows[0]?.[1] || 'Pending'],
              ['MICA training', rows[3]?.[1] || 'In progress'],
              ['Practical QA', rows[4]?.[1] || 'Not sat'],
              ['Status', rows[7]?.[1] || 'Registered'],
            ].map(([k, v]) => ({ k, v, ok: /verif|complet|pass/i.test(v) }))}
          />
          <article className="glass p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8E86AD]">UPRM gates</p>
            <ul className="mt-4 space-y-3">
              {[
                { icon: User, k: 'PDID', v: uprm?.pdidStatus || (mem?.identity.kycStatus === 'passed' ? 'Verified' : 'Not Created') },
                { icon: ShieldCheck, k: 'MICA consent', v: uprm?.micaConsent || (mem?.consents.items.some((i) => i.accepted) ? 'Signed' : 'Not Signed') },
                { icon: BadgeCheck, k: 'Onboarding', v: uprm?.complete || (mem && mem.phase >= 10) ? 'Complete' : 'In progress' },
              ].map((row) => (
                <li key={row.k} className="flex items-center gap-3 rounded-2xl bg-white/5 px-3 py-3">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-[#8FFF4A]">
                    <row.icon size={16} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[11px] text-[#8E86AD]">{row.k}</span>
                    <span className="block text-sm font-bold">{row.v}</span>
                  </span>
                </li>
              ))}
            </ul>
          </article>

          <article className="glass p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#FFE600]">Buyer-filter tags · from 5 memories</p>
            <BuyerTagCloud tags={mem ? buildBuyerTags(mem) : []} />
          </article>

          <div className="flex flex-wrap gap-2">
            <Link to={dash} className="inline-flex items-center gap-1 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-[#0B0B1E]">
              Open UPRM <ArrowRight size={14} />
            </Link>
            <Link
              to="/dataset-store/contributors/onboarding"
              className="rounded-full border border-white/15 px-5 py-2.5 text-sm font-bold"
            >
              Companion
            </Link>
            <Link
              to="/dataset-store/os04"
              className="rounded-full px-5 py-2.5 text-sm font-extrabold text-[#0B0B1E]"
              style={{ background: '#8FFF4A' }}
            >
              Browse tasks
            </Link>
          </div>
        </div>
      </section>

      <p className="mt-8 text-center text-xs text-[#8E86AD]">
        Contributor sees own MF-XXXX data only. Earn is spend-only, no cash-out. Not a public profile.
      </p>
    </main>
  );
}
