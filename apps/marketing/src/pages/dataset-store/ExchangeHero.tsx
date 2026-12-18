import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const MIDDLE = ['PHYSICAL AI', 'REAL-WORLD', 'FIRST-PERSON', 'CONSENT-FIRST'];

const FRAMES = [
  {
    kicker: 'Public exchange',
    line: 'Real people. Real work.',
    sub: 'Data for the next generation of AI.',
  },
  {
    kicker: 'Side 01 · Demand',
    line: 'Enterprises enquire for datasets.',
    sub: 'Explore, enquire, licence and download first-person activity data.',
  },
  {
    kicker: 'Side 02 · Supply',
    line: 'Creators get paid in cash.',
    sub: 'Record the job you already do. MICA guides the capture.',
  },
  {
    kicker: 'Physical AI',
    line: 'Hands in view. Tools in action.',
    sub: 'Consent-cleared video for robots, labs and research.',
  },
];

function KineticLine({ text, frame }: { text: string; frame: number }) {
  let delay = 0;
  return (
    <span aria-hidden>
      {text.split(' ').map((word, wi) => {
        const letters = Array.from(word);
        const start = delay;
        delay += letters.length + 1;
        return (
          <span key={`${frame}-w${wi}`} className="px-roll mr-[0.28em]">
            {letters.map((ch, i) => (
              <span
                key={`${frame}-${wi}-${i}`}
                className="px-roll-letter"
                style={{ animationDelay: `${Math.min(start + i, 32) * 18}ms` }}
              >
                {ch}
              </span>
            ))}
          </span>
        );
      })}
    </span>
  );
}

export default function ExchangeHero() {
  const [frame, setFrame] = useState(0);
  const [middle, setMiddle] = useState(0);
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduce(mq.matches);
    const onChange = () => setReduce(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (reduce) return;
    const a = window.setInterval(() => setFrame((n) => (n + 1) % FRAMES.length), 3400);
    const b = window.setInterval(() => setMiddle((n) => (n + 1) % MIDDLE.length), 3400);
    return () => {
      window.clearInterval(a);
      window.clearInterval(b);
    };
  }, [reduce]);

  const current = FRAMES[frame];

  return (
    <section className="px-hero px-4 pb-10 pt-8 sm:pb-14 sm:pt-10 lg:px-8">
      <div className="px-glow" aria-hidden>
        <span className="px-g1" />
        <span className="px-g2" />
        <span className="px-g3" />
        <span className="px-eraser" />
        <div className="absolute inset-x-0 top-0 h-24 overflow-hidden">
          <div className="px-scan absolute inset-x-0 h-16" />
        </div>
      </div>

      <div className="relative z-[1] mx-auto max-w-[1280px]">
        <div className="flex flex-wrap gap-2">
          <span className="rounded-full bg-[#FFE500] px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.08em] text-black">
            Standalone branch · under MyFaceProfile
          </span>
          <span className="rounded-full border border-white/15 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-white/70">
            Two-sided marketplace
          </span>
          <span className="rounded-full border border-white/15 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-white/70">
            Pilot · Oldham & Manchester
          </span>
        </div>

        <p className="mt-8 font-mono2 text-[11px] font-bold uppercase tracking-[0.22em] text-white/45">
          {current.kicker}
        </p>

        <h1 className="font-display mt-3 text-[48px] font-black leading-[0.88] tracking-[-0.06em] text-white sm:text-[72px] lg:text-[92px]">
          <span className="block">MyFace</span>
          <span className="px-phys block">
            <KineticLine text={MIDDLE[middle]} frame={middle} />
          </span>
          <span className="block">DATA EXCHANGE</span>
        </h1>

        <div className="mt-6 max-w-[720px]" aria-live="polite">
          <p className="font-display text-[26px] font-extrabold leading-[1.05] tracking-[-0.04em] text-white sm:text-[34px]">
            <KineticLine text={current.line} frame={frame} />
          </p>
          <p className="mt-3 text-[16px] leading-relaxed text-white/60 sm:text-[18px]">{current.sub}</p>
          <div className="mt-4 h-[2px] w-[180px] overflow-hidden rounded-full bg-white/10">
            <div key={frame} className="px-dwell h-full bg-[#FFE500]" />
          </div>
        </div>

        <p className="sr-only">
          MyFace Physical AI Data Exchange. Connecting skilled people and content creators with
          organisations building intelligent machines. Headlines: {FRAMES.map((f) => f.line).join('. ')}
        </p>

        <div id="sides" className="mt-10 grid gap-4 lg:grid-cols-2">
          <article
            id="buyers"
            className="rounded-[28px] bg-[#FFE500] p-6 text-black shadow-[0_30px_80px_rgba(255,229,0,0.12)] sm:p-8"
          >
            <p className="font-mono2 text-[11px] font-bold uppercase tracking-[0.16em] text-black/55">
              Side 01 · Demand
            </p>
            <h2 className="font-display mt-3 text-[34px] font-black leading-none tracking-[-0.05em] sm:text-[42px]">
              I NEED DATA
            </h2>
            <p className="mt-3 text-[16px] font-semibold">For AI training, robotics and research.</p>
            <p className="mt-2 max-w-[460px] text-[14px] leading-relaxed text-black/70">
              Explore structured first-person datasets, request custom collection and manage licences in
              one place.
            </p>
            <Link
              to="/dataset-store/buyers#enquiry"
              className="mt-6 inline-flex rounded-full bg-black px-5 py-3 text-[14px] font-extrabold text-white"
            >
              Enquire now →
            </Link>
          </article>

          <article
            id="contributors"
            className="rounded-[28px] border border-white/10 bg-[#141414] p-6 sm:p-8"
          >
            <p className="font-mono2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#8FFF4A]">
              Side 02 · Supply
            </p>
            <h2 className="font-display mt-3 text-[30px] font-black leading-none tracking-[-0.05em] text-white sm:text-[40px]">
              I WANT TO CONTRIBUTE
            </h2>
            <p className="mt-3 text-[16px] font-semibold text-white">Earn by capturing approved real-world activities.</p>
            <p className="mt-2 max-w-[480px] text-[14px] leading-relaxed text-white/55">
              Follow guided MICA capture tasks. Your work becomes structured training data — with separate
              consent and licensing.
            </p>
            <Link
              to="/dataset-store/contributors"
              className="mt-6 inline-flex rounded-full bg-white px-5 py-3 text-[14px] font-extrabold text-black"
            >
              Become a contributor →
            </Link>
          </article>
        </div>
      </div>
    </section>
  );
}
