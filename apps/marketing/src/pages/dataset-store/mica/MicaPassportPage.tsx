import { Link } from 'react-router-dom';
import PortalChrome from '../portal/PortalChrome';
import { loadMe } from '../../../lib/mica/store';
import { LEVEL_LABEL } from '../../../lib/mica/types';
import { scoreReadiness } from '../../../lib/mica/readiness';
import { buildBuyerTags } from '../../../lib/mica/matching';
import { BuyerTagCloud } from './MicaBuyerBridge';

export default function MicaPassportPage() {
  const mem = loadMe();
  const r = mem ? scoreReadiness(mem) : null;
  const skills = mem?.skills.categories.join(' · ') || 'Craft pending';

  return (
    <PortalChrome>
      <div className="relative z-[1] mx-auto max-w-[720px] px-4 py-10 lg:px-0">
        <p className="font-mono2 text-[11px] font-bold tracking-[0.16em] text-[#FFE500]">
          DIGITAL PASSPORT · PHYSICAL AI WORKFORCE CREDENTIAL
        </p>
        <h1 className="font-display mt-2 text-[clamp(32px,6vw,52px)] font-black tracking-[-0.05em]">
          MyFace × AiKOVA
        </h1>
        <p className="mt-2 text-[14px] text-white/50">Subject to ongoing verification. Not a licence to film anywhere.</p>

        <article className="mt-8 overflow-hidden rounded-[28px] border border-white/10 bg-[#111]/90 p-6 backdrop-blur-md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono2 text-[11px] text-[#8FFF4A]">{mem?.code || 'MF-······'}</p>
              <h2 className="font-display mt-1 text-[28px] font-black">
                {mem?.identity.displayName || mem?.identity.firstName || 'Contributor'}
              </h2>
              <p className="text-[13px] text-white/55">
                {mem ? LEVEL_LABEL[mem.level] : 'L0 Registered'} · {skills}
              </p>
            </div>
            <div className="grid h-20 w-20 place-items-center rounded-2xl bg-white text-[10px] font-bold text-black">
              QR
            </div>
          </div>
          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            {[
              ['Identity', mem?.identity.kycStatus === 'passed' ? 'Verified' : 'Pending'],
              ['Professional', mem?.skills.profession ? `${mem.skills.profession} · self-reported until admin` : 'Pending'],
              ['Equipment', mem?.equipment.smartphone || mem?.equipment.actionCamera ? 'Assessed' : 'Pending'],
              ['MICA training', Object.values(mem?.quality.modules || {}).filter((m) => m.done).length >= 6 ? 'Completed' : 'In progress'],
              ['Practical QA', mem?.quality.practical.total != null ? `${mem.quality.practical.total}/100` : 'Not sat'],
              ['Recording modes', mem?.environment.supervisorOk ? 'Remote & on-site' : 'Remote'],
              ['Commercial permissions', mem?.environment.permission ? 'Task-specific approval' : 'Not established'],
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
            <p className="font-mono2 text-[10px] text-[#FFE500]">BUYER-FILTER TAGS · FROM 5 MEMORIES</p>
            <BuyerTagCloud tags={mem ? buildBuyerTags(mem) : []} />
          </div>
        </article>

        <div className="mt-6 flex flex-wrap gap-2">
          <Link
            to="/dataset-store/contributors/onboarding"
            className="rounded-full border border-white/15 px-5 py-3 text-[13px] font-bold"
          >
            ← Companion
          </Link>
          <Link
            to="/dataset-store/contributors/uprm"
            className="rounded-full bg-[#8FFF4A] px-5 py-3 text-[13px] font-extrabold text-black"
          >
            Contributor UPRM →
          </Link>
        </div>
      </div>
    </PortalChrome>
  );
}
