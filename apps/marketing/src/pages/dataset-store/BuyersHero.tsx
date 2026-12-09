import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const HEADLINES = [
  {
    kicker: 'Before · during · after',
    l1: 'Intelligence before production.',
    l2: 'Guidance during production.',
    l3: 'Validated data after production.',
    accent: 'px-accent-lime',
    pill: '#8FFF4A',
    ink: '#050505',
    window: 'Intelligence · before anyone films',
    label: 'Guide the objective. Then capture.',
    badge: 'Production model',
    caption: 'Guide the objective · Preserve the human behaviour · Validate the evidence',
  },
  {
    kicker: 'Guide · preserve · validate',
    l1: 'Guide the objective.',
    l2: 'Preserve the human behaviour.',
    l3: 'Validate the evidence.',
    accent: 'px-accent-gold',
    pill: '#FFE500',
    ink: '#050505',
    window: 'Validated data · after the hour',
    label: 'Evidence that passed the gate — not a performance',
    badge: 'Human evidence',
    caption: 'Intelligence before production · Guidance during production · Validated data after production',
  },
  {
    kicker: 'Quality & intelligence',
    l1: 'Quality-rich',
    l2: 'first-person video',
    l3: 'for Physical AI.',
    accent: 'px-accent-lime',
    pill: '#8FFF4A',
    ink: '#050505',
    window: 'Quality lock · 96% gate',
    label: '[00:03] spoon stirs tomato base, steam rises',
    badge: 'Verified workflow',
    caption: 'Intelligence before production · Guidance during production · Validated data after production',
  },
  {
    kicker: 'Real-world activity',
    l1: 'Real-world',
    l2: 'human activity data',
    l3: 'for intelligent machines.',
    accent: 'px-accent-teal',
    pill: '#00E5C0',
    ink: '#050505',
    window: 'Activity sequence · kitchen',
    label: '[00:06] hand turns the pan, sauce folds',
    badge: 'Verified workflow',
    caption: 'Guide the objective · Preserve the human behaviour · Validate the evidence',
  },
  {
    kicker: 'AI training data',
    l1: 'Human-powered',
    l2: 'training datasets',
    l3: 'for the future of AI.',
    accent: 'px-accent-amber',
    pill: '#FF9F1C',
    ink: '#050505',
    window: 'Trainer pack · POV + labels',
    label: '[00:08] seasoning added, timestamp logged',
    badge: 'Verified workflow',
    caption: 'Intelligence before production · Guidance during production · Validated data after production',
  },
  {
    kicker: 'Professional skills',
    l1: 'Skilled hands.',
    l2: 'First-person perspectives.',
    l3: 'AI-ready video data.',
    accent: 'px-accent-gold',
    pill: '#FFE500',
    ink: '#050505',
    window: 'Fine-motor · hands in view',
    label: '[00:04] wooden spoon, knuckles, tool grip',
    badge: 'Verified workflow',
    caption: 'Guide the objective · Preserve the human behaviour · Validate the evidence',
  },
  {
    kicker: 'Robotics & Physical AI',
    l1: 'Real work.',
    l2: 'Structured video data',
    l3: 'for robotics and Physical AI.',
    accent: 'px-accent-blue',
    pill: '#1A7CFF',
    ink: '#ffffff',
    window: 'Robotics-ready · first person',
    label: '[00:09] task boundary, JSON metadata ready',
    badge: 'Verified workflow',
    caption: 'Intelligence before production · Guidance during production · Validated data after production',
  },
] as const;

const COOK = ['/exchange/cook-01.jpg', '/exchange/cook-02.jpg', '/exchange/cook-03.jpg'];

function KineticLine({ text, frame }: { text: string; frame: number }) {
  let delay = 0;
  return (
    <span aria-hidden className="flex w-full flex-wrap gap-x-[0.22em]">
      {text.split(' ').map((word, wi) => {
        const letters = Array.from(word);
        const start = delay;
        delay += letters.length + 1;
        return (
          <span key={`${frame}-w${wi}`} className="px-roll shrink-0">
            {letters.map((ch, i) => (
              <span
                key={`${frame}-${wi}-${i}`}
                className="px-roll-letter"
                style={{ animationDelay: `${Math.min(start + i, 32) * 16}ms` }}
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

export default function BuyersHero() {
  const [frame, setFrame] = useState(0);
  const [reduce, setReduce] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduce(mq.matches);
    const onChange = () => setReduce(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (reduce) return;
    const a = window.setInterval(() => setFrame((n) => (n + 1) % HEADLINES.length), 4000);
    const b = window.setInterval(() => setTick((n) => (n + 1) % 10), 1000);
    return () => {
      window.clearInterval(a);
      window.clearInterval(b);
    };
  }, [reduce]);

  const current = HEADLINES[frame];

  return (
    <section className="px-hero w-full max-w-full overflow-x-hidden px-4 pb-12 pt-8 sm:pt-12 lg:px-8">
      <div className="px-glow" aria-hidden>
        <span className="px-g1" />
        <span className="px-g2" />
        <span className="px-g3" />
        <span className="px-eraser" />
      </div>
      <div className="relative z-[1] mx-auto grid w-full max-w-[1280px] grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,.85fr)]">
        <div className="min-w-0 max-w-full">
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-[#FFE500] px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.08em] text-black">
              Side 01 · Demand
            </span>
            <span className="rounded-full border border-white/15 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-white/70">
              Enterprise licensing centre
            </span>
          </div>
          <p className="mt-6 font-mono2 text-[11px] font-bold uppercase tracking-[0.22em] text-white/45">
            MyFace Physical AI Data Exchange
          </p>
          <p
            key={`k-${frame}`}
            className="px-slide mt-4 font-mono2 text-[11px] font-bold uppercase tracking-[0.18em]"
            style={{ color: current.pill }}
          >
            {current.kicker}
          </p>
          <h1
            key={`h-${frame}`}
            className="font-display mt-2 w-full min-w-0 text-[clamp(30px,7.2vw,72px)] font-black leading-[0.92] tracking-[-0.055em] text-white"
            aria-live="polite"
          >
            <span className="block">
              <KineticLine text={current.l1} frame={frame} />
            </span>
            <span className={`block ${current.accent}`}>
              <KineticLine text={current.l2} frame={frame} />
            </span>
            <span className="block">
              <KineticLine text={current.l3} frame={frame} />
            </span>
          </h1>
          <p className="sr-only">
            {HEADLINES.map((h) => `${h.kicker}: ${h.l1} ${h.l2} ${h.l3}`).join(' ')}
          </p>
          <div className="mt-4 h-[2px] w-[180px] overflow-hidden rounded-full bg-white/10">
            <div
              key={frame}
              className="px-dwell h-full"
              style={{ background: current.pill, animationDuration: '4s' }}
            />
          </div>
          <p className="mt-5 max-w-[min(560px,100%)] text-[16px] leading-relaxed text-white/60 sm:text-[18px]">
            Partner with MyFace for consented, quality-reviewed egocentric work video — real people
            performing real tasks. Built for robotics, embodied AI, computer vision and human-activity
            research. Film on the Work Graph. Licence on the Exchange.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href="#catalogue" className="rounded-full bg-[#FFE500] px-5 py-3 text-[14px] font-extrabold text-black">
              Browse datasets
            </a>
            <Link
              to="/dataset-store/buyers/onboarding"
              className="rounded-full bg-[#FF8A00] px-5 py-3 text-[14px] font-extrabold text-black"
            >
              Open MICA-B →
            </Link>
            <a href="#enquiry" className="rounded-full bg-white px-5 py-3 text-[14px] font-extrabold text-black">
              Request access →
            </a>
            <a href="#how" className="rounded-full border border-white/20 px-5 py-3 text-[14px] font-bold">
              How it works
            </a>
          </div>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[12px] font-semibold text-white/55">
            <span>Intelligence before production</span>
            <span>Guidance during production</span>
            <span>Validated data after production</span>
          </div>
        </div>

        <div className="min-w-0 max-w-full">
          <div className="overflow-hidden rounded-[28px] border border-white/10 bg-[#0B0B0B] p-5">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.12em] text-white/50">
              <span>Dataset preview · 10s</span>
              <span
                key={`p-${frame}`}
                className="px-slide rounded-full px-2 py-1"
                style={{ background: current.pill, color: current.ink }}
              >
                {current.badge}
              </span>
            </div>
            <div
              className="px-cook mt-4 rounded-2xl"
              style={{ ['--px-focus' as string]: current.pill }}
            >
              {COOK.map((src, i) => (
                <img
                  key={src}
                  src={src}
                  alt={i === 0 ? 'First-person cooking capture, focus on hands and pan' : ''}
                />
              ))}
              <span className="px-focus" aria-hidden />
              <div className="absolute inset-x-0 bottom-0 z-[2] bg-gradient-to-t from-black/75 to-transparent p-4">
                <p key={`w-${frame}`} className="px-slide font-display text-[16px] font-black leading-tight">
                  {current.window}
                </p>
                <p key={`l-${frame}`} className="px-slide mt-1 font-mono2 text-[11px] text-white/75">
                  {current.label}
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/20">
                    <span className="block h-full bg-white" style={{ width: `${((tick + 1) / 10) * 100}%` }} />
                  </span>
                  <span className="font-mono2 text-[11px]">00:{String(tick).padStart(2, '0')} / 00:10</span>
                </div>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              {[
                ['POV', 'Capture'],
                ['FOCUS', 'Hands + pan'],
                ['10s', 'Loop'],
              ].map(([v, k]) => (
                <div key={k} className="rounded-xl bg-white/5 py-3">
                  <b className="block text-[16px]">{v}</b>
                  <span className="text-[10px] text-white/45">{k}</span>
                </div>
              ))}
            </div>
          </div>
          <div
            key={`c-${frame}`}
            className="px-slide mt-4 rounded-2xl px-4 py-3 pr-16 text-[12px] font-extrabold leading-snug"
            style={{ background: current.pill, color: current.ink }}
          >
            {current.kicker}
            <span className="mt-0.5 block text-[11px] font-medium opacity-60">
              {current.caption}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
