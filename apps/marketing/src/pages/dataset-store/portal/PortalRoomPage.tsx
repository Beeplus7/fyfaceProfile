import { Link, Navigate } from 'react-router-dom';
import PortalChrome from './PortalChrome';
import { OS_LAYERS } from './osLayers';
import {
  SIDES,
  isOnboardingDone,
  loadOnboarding,
  loadPortalSession,
  type PortalSide,
} from './session';

export default function PortalRoomPage({ side }: { side: PortalSide }) {
  const session = loadPortalSession();
  const meta = SIDES.find((s) => s.id === side)!;
  const answers = loadOnboarding(side);

  if (!session) {
    return <Navigate to={`/dataset-store/portal/signup?side=${side}`} replace />;
  }
  if (!session.sides.includes(side) || !isOnboardingDone(side)) {
    return <Navigate to={`/dataset-store/portal/onboarding?side=${side}`} replace />;
  }

  return (
    <PortalChrome>
      <div className="relative z-[1] mx-auto max-w-[1180px] px-4 py-8 lg:px-8">
        <p className="font-mono2 text-[11px] font-bold tracking-[0.16em] text-[#8FFF4A]">
          {meta.n} · {meta.code} · LIVE DEMO SHELL
        </p>
        <h1 className="font-display mt-2 text-[clamp(28px,5vw,48px)] font-black leading-[0.95] tracking-[-0.04em]">
          {meta.title}
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-white/60">{meta.audience}</p>
        <p className="mt-2 text-[13px] text-white/45">
          Signed in as {session.name} · {session.email}
          {answers.orgName ? ` · ${String(answers.orgName)}` : ''}
          {answers.craft ? ` · ${String(answers.craft)}` : ''}
          {answers.desk ? ` · ${String(answers.desk)}` : ''}
        </p>

        <div className="mt-6 flex flex-wrap gap-2">
          <Link
            to="/dataset-store/portal"
            className="rounded-full border border-white/15 px-4 py-2.5 text-[13px] font-semibold"
          >
            ← All doors
          </Link>
          {side === 'demand' ? (
            <>
              <Link
                to="/dataset-store/buyers/onboarding"
                className="rounded-full bg-[#FF8A00] px-4 py-2.5 text-[13px] font-extrabold text-black"
              >
                Open MICA-B →
              </Link>
              <Link
                to="/dataset-store/buyers/uprm"
                className="rounded-full bg-[#FFE500] px-4 py-2.5 text-[13px] font-extrabold text-black"
              >
                Buyer UPRM
              </Link>
              <Link
                to="/dataset-store/buyers"
                className="rounded-full border border-white/15 px-4 py-2.5 text-[13px] font-semibold"
              >
                Explore datasets
              </Link>
            </>
          ) : null}
          {side === 'supply' ? (
            <>
              <Link
                to="/dataset-store/contributors/onboarding"
                className="rounded-full bg-[#8FFF4A] px-4 py-2.5 text-[13px] font-extrabold text-black"
              >
                Open MICA →
              </Link>
              <Link
                to="/dataset-store/contributors/uprm"
                className="rounded-full bg-[#FFE500] px-4 py-2.5 text-[13px] font-extrabold text-black"
              >
                Contributor UPRM
              </Link>
              <Link
                to="/dataset-store/contributors"
                className="rounded-full border border-white/15 px-4 py-2.5 text-[13px] font-semibold"
              >
                Capture standards
              </Link>
            </>
          ) : null}
        </div>

        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {meta.jobs.map((job, i) => (
            <article key={job} className="rounded-2xl border border-white/10 bg-[#111]/90 p-5 backdrop-blur-md">
              <p className="font-mono2 text-[10px] font-bold tracking-[0.16em] text-white/40">
                {String(i + 1).padStart(2, '0')}
              </p>
              <h2 className="mt-2 text-[17px] font-extrabold">{job}</h2>
              <p className="mt-2 text-[13px] text-white/50">
                Shell ready. Full desk wiring comes after the next brief
                {side === 'supply'
                  ? ' (contributor onboarding / UPRM).'
                  : side === 'demand'
                    ? ' (buyer onboarding / UPRM).'
                    : side === 'control'
                      ? ' (factory OS depth).'
                      : '.'}
              </p>
            </article>
          ))}
        </div>

        {side === 'control' ? (
          <section className="mt-12">
            <p className="font-mono2 text-[11px] font-bold tracking-[0.16em] text-[#FFE500]">
              DATA PROCESSING FACTORY · 12 OS · ONE UPRM
            </p>
            <h2 className="font-display mt-2 text-[clamp(24px,4vw,36px)] font-black tracking-[-0.04em]">
              UPRM Command Center
            </h2>
            <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-white/60">
              Same spine as VisaVideos: layers read from and write back to one record. This map is
              the factory admin. Depth of each OS follows your next brief.
            </p>

            <div className="mt-6 rounded-[28px] border border-[#FFE500]/30 bg-[#FFE500] px-6 py-7 text-black">
              <p className="font-mono2 text-[11px] font-bold tracking-[0.16em]">SPINE</p>
              <h3 className="font-display mt-1 text-[32px] font-black">UPRM</h3>
              <p className="mt-2 max-w-xl text-[14px] leading-relaxed">
                Universal Progress & Readiness Model — the single source of truth every other layer
                reads from and writes back to. Not a 13th feature; the reason the other 12 form one
                system.
              </p>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {OS_LAYERS.map((os) => (
                <article key={os.id} className="rounded-2xl border border-white/10 bg-[#111] p-4">
                  <p className="font-mono2 text-[10px] font-bold tracking-[0.16em] text-[#8FFF4A]">
                    {os.n} · {os.desk}
                  </p>
                  <h3 className="mt-2 text-[16px] font-extrabold">{os.title}</h3>
                  <p className="mt-2 text-[12px] text-white/45">Takes in {os.in}</p>
                  <p className="text-[12px] text-white/70">Produces {os.out}</p>
                </article>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </PortalChrome>
  );
}
