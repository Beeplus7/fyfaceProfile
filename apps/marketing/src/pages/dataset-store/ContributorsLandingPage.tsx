import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import ExchangeHeader from './ExchangeHeader';

const STAGES = [
  {
    n: '01',
    t: 'Capture Intelligence',
    d: 'MICA guides the phone: chest mount, 45° down, hands and tool in the centre. You film the job you already do — not a staged chore.',
    open: 'Open capture guide',
    href: '#film',
  },
  {
    n: '02',
    t: 'Contributor Intelligence',
    d: 'Verify the profile you share — trade, location, languages. Skills sit on the person, not on a CV. Same pipeline for every craft.',
    open: 'See crafts we collect',
    href: '#crafts',
  },
  {
    n: '03',
    t: 'Dataset Intelligence',
    d: 'Sequences are categorised by activity, environment, duration and quality. Task IDs and timestamps travel with the file.',
    open: 'How labelling works',
    href: '#quality',
  },
  {
    n: '04',
    t: 'Quality Assurance',
    d: 'Lighting, motion, audio, completeness and privacy. Hours that miss the gate never reach a buyer. Target score for a trainer hour is 96%.',
    open: 'Quality-rich vs normal',
    href: '#quality',
  },
  {
    n: '05',
    t: 'Data Marketplace',
    d: 'Approved hours can be matched to labs and robotics teams. Nothing is sold until you allow the sale. Face-blur and hands-only travel with the licence.',
    open: 'Consent choices',
    href: '#consent',
  },
  {
    n: '06',
    t: 'Revenue Distribution',
    d: 'When a licence clears, a share may be credited to your dataset wallet. Amounts are not guaranteed. Transparent reporting, withdraw from the product floor.',
    open: 'Earnings guideline',
    href: '#earn',
  },
] as const;

const RICH = [
  'Hands and tool in the centre, 100% of the task',
  'Chest-mounted or stable — 45° down',
  'Light on the work, not behind you',
  'You say each step out loud (your language)',
  'Before / during / after in one sequence',
  'Task-bounded hour with timestamps',
  'Can pass the ~96% quality gate',
  'Eligible to be licensed — if you consent',
];

const NORMAL = [
  'Face-only selfie, work out of frame',
  'Shaky handheld, walking around',
  'Dark room or window behind the lens',
  'Silent, or music over the voice',
  'Jump-cut montage, no task boundary',
  'No labels, no JSON, no duration',
  'Fails QA — typically not licensed',
  'No dataset credit for that hour',
];

const CRAFTS = [
  { e: '🧵', t: 'Tailors', d: 'Sewing, cutting, finishing. Needle, fabric and both hands in centre frame.' },
  { e: '🔧', t: 'Mechanics', d: 'Diagnostics, tool handling, EV and ICE repair. Hands on the engine, not the face.' },
  { e: '🧱', t: 'Builders', d: 'Block, plaster, scaffold. Trowel and level in view. Real site, real sequence.' },
  { e: '✂️', t: 'Barbers', d: 'Line, fade, clipper path. First-person on the cut, not a shop selfie.' },
  { e: '⚡', t: 'Electricians', d: 'Boards, testing, certified work. Tool and conductor in frame.' },
  { e: '🚿', t: 'Plumbers', d: 'Boiler, pipe, pressure. Hands and fittings centre — Gas Safe work as it is done.' },
  { e: '🍲', t: 'Chefs & kitchens', d: 'Prep, cook, plate. Utensil, pan and ingredients — the hour labs actually train on.' },
  { e: '🧹', t: 'Domestic & cleaning', d: 'Household tasks with a clear start and finish. Not influencer chores — real rooms.' },
];

const FACTORS = [
  { k: 'Hours accepted', d: 'Only hours that pass the quality gate can be licensed. Failed hours do not earn a dataset credit.' },
  { k: 'Buyer demand', d: 'A credit is possible when a lab licences the activity — not the moment you upload.' },
  { k: 'Licence scope', d: 'Single-lab, multi-lab or exclusive briefs can change the split. Exclusive is not the default.' },
  { k: 'Consent options', d: 'Face-blur, hands-only and “allow sale” sit on the file. You can refuse a sale.' },
  { k: 'Custom briefs', d: 'Commissioned capture (a lab asks for a specific task) is usually a different conversation from catalogue hours.' },
  { k: 'Wallet floor', d: 'Withdrawals open from £5 / ₦5,000 — that is a product rule, not a forecast of what you will make.' },
];

export default function ContributorsLandingPage() {
  const [visible, setVisible] = useState(false);
  const pathRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = pathRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setVisible(true);
      },
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      data-safe-area-inset-root
      className="px-exchange-root min-h-screen overflow-x-clip"
      style={{ paddingTop: 'var(--safe-area-inset-top)' }}
    >
      <ExchangeHeader />

      <section className="px-hero w-full max-w-full overflow-x-hidden px-4 pb-12 pt-8 sm:pt-12 lg:px-8">
        <div className="px-glow" aria-hidden>
          <span className="px-g1" />
          <span className="px-g2" />
          <span className="px-g3" />
          <span className="px-eraser" />
        </div>
        <div className="relative z-[1] mx-auto grid w-full max-w-[1280px] grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,.9fr)]">
          <div className="min-w-0 max-w-full">
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full bg-[#8FFF4A] px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.08em] text-black">
                Side 02 · Supply
              </span>
              <span className="rounded-full border border-white/15 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-white/70">
                Become a MyFace contributor
              </span>
            </div>
            <p className="mt-6 font-mono2 text-[11px] font-bold uppercase tracking-[0.22em] text-white/45">
              MyFace Physical AI Data Exchange
            </p>
            <h1 className="font-display mt-3 w-full min-w-0 text-[clamp(34px,7.4vw,76px)] font-black leading-[0.9] tracking-[-0.055em] text-white">
              Turn your <span className="text-[#FFE500]">skills</span>
              <br />
              into AI innovation.
            </h1>
            <p className="mt-5 max-w-[min(560px,100%)] text-[16px] leading-relaxed text-white/60 sm:text-[18px]">
              Record real-world tasks from a first-person perspective. Your practical experience can help
              researchers and developers teach intelligent machines how people work, make and solve problems.
              Film the job you already do. Quality-rich trainer video — not a normal phone clip.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="#start" className="rounded-full bg-[#FFE500] px-5 py-3 text-[14px] font-extrabold text-black">
                Start contributing →
              </a>
              <a href="#path" className="rounded-full border border-white/20 px-5 py-3 text-[14px] font-bold">
                Discover how it works ↓
              </a>
            </div>
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[12px] font-semibold text-white/55">
              <span>✓ Guided task recording</span>
              <span>✓ Clear consent and permissions</span>
              <span>✓ Payment for accepted work</span>
            </div>
          </div>

          <div className="min-w-0 max-w-full">
            <div className="overflow-hidden rounded-[28px] border border-white/10 bg-[#0B0B0B] p-5">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.12em] text-white/50">
                <span>Contributor path · 6 stages</span>
                <span className="whitespace-nowrap rounded-full bg-[#8FFF4A] px-2 py-1 text-black">Connected path</span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {STAGES.map((s) => (
                  <a
                    key={s.n}
                    href={s.href}
                    className="rounded-2xl bg-white/5 p-3 transition hover:bg-white/10"
                  >
                    <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#FFE500] text-[11px] font-black text-black">
                      {s.n}
                    </span>
                    <p className="font-display mt-2 text-[13px] font-black leading-tight">{s.t}</p>
                  </a>
                ))}
              </div>
              <p className="mt-4 text-[12px] leading-relaxed text-white/45">
                Capture → contributor profile → dataset labels → quality gate → marketplace → wallet. Same
                order every time.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1280px] px-4 lg:px-8">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[24px] border border-white/10 bg-white/10 sm:grid-cols-4">
          {[
            ['First-person', 'Egocentric capture'],
            ['Quality-gated', '~96% trainer target'],
            ['Consent-first', 'You allow each sale'],
            ['Wallet', 'If and when licensed'],
          ].map(([v, k]) => (
            <div key={k} className="bg-[#0B0B0B] px-4 py-5">
              <p className="font-display text-[20px] font-black tracking-[-0.04em]">{v}</p>
              <p className="mt-1 text-[12px] text-white/45">{k}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="path" className="py-16">
        <div className="mx-auto max-w-[860px] px-4 lg:px-8">
          <p className="font-mono2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#8FFF4A]">
            How you become a contributor
          </p>
          <h2 className="font-display mt-2 text-[32px] font-black leading-[0.95] tracking-[-0.05em] sm:text-[48px]">
            Six stages. One record.
          </h2>
          <p className="mt-4 max-w-[640px] text-[15px] leading-relaxed text-white/55">
            Numbered containers, same order, nothing re-entered twice. Scroll — each stage drops in. Lifted
            from How It Works, Video → Cash and the Exchange architecture.
          </p>

          <div ref={pathRef} className="px-path mt-10 flex flex-col gap-4">
            {STAGES.map((s, i) => (
              <article
                key={s.n}
                className={`px-delay-card relative flex gap-3 md:gap-4 ${visible ? 'is-in' : ''}`}
                style={{ animationDelay: visible ? `${i * 110}ms` : '0ms' }}
              >
                <span className="relative z-[1] mt-5 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#8FFF4A] text-[12px] font-black text-black">
                  {s.n}
                </span>
                <div className="min-w-0 flex-1 rounded-[24px] border border-white/10 bg-[#111] p-5 sm:p-6">
                  <p className="font-mono2 text-[10px] font-bold uppercase tracking-[0.16em] text-white/40">
                    Stage {s.n}
                  </p>
                  <h3 className="font-display mt-1 text-[22px] font-black tracking-[-0.04em]">{s.t}</h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-white/55">{s.d}</p>
                  <a href={s.href} className="mt-4 inline-flex text-[13px] font-bold text-[#8FFF4A]">
                    {s.open} →
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="quality" className="border-y border-white/10 py-16">
        <div className="mx-auto max-w-[1280px] px-4 lg:px-8">
          <p className="font-mono2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#FFE500]">
            Quality-rich vs normal video
          </p>
          <h2 className="font-display mt-2 max-w-[720px] text-[32px] font-black leading-[0.95] tracking-[-0.05em] sm:text-[48px]">
            Labs train on the hour you film like work — not the clip you film like content.
          </h2>
          <p className="mt-4 max-w-[640px] text-[15px] leading-relaxed text-white/55">
            A normal phone video is entertainment. Quality-rich trainer video is a first-person task with
            hands, tool, voice and a start–finish. Copy the capture guide and you aim at the 96% gate. Miss
            it, and that hour typically does not sell.
          </p>
          <div className="mt-10 grid gap-4 lg:grid-cols-2">
            <article className="rounded-[28px] border border-[#8FFF4A]/35 bg-[#0B0B0B] p-6 sm:p-8">
              <p className="rounded-full bg-[#8FFF4A] px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.1em] text-black inline-block">
                Quality-rich trainer video
              </p>
              <h3 className="font-display mt-4 text-[28px] font-black leading-none">Passes the gate.</h3>
              <p className="mt-2 font-mono2 text-[12px] text-white/45">Target · ~96% · eligible to licence</p>
              <ul className="mt-5 space-y-2.5 text-[14px] text-white/75">
                {RICH.map((x) => (
                  <li key={x} className="flex gap-2">
                    <span className="text-[#8FFF4A]">✓</span>
                    {x}
                  </li>
                ))}
              </ul>
            </article>
            <article className="rounded-[28px] border border-white/10 bg-[#141414] p-6 opacity-90 sm:p-8">
              <p className="rounded-full border border-white/20 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.1em] text-white/50 inline-block">
                Normal phone video
              </p>
              <h3 className="font-display mt-4 text-[28px] font-black leading-none text-white/70">Usually fails.</h3>
              <p className="mt-2 font-mono2 text-[12px] text-white/35">Selfie · montage · silent · not licensed</p>
              <ul className="mt-5 space-y-2.5 text-[14px] text-white/45">
                {NORMAL.map((x) => (
                  <li key={x} className="flex gap-2">
                    <span className="text-white/25">✕</span>
                    {x}
                  </li>
                ))}
              </ul>
            </article>
          </div>
        </div>
      </section>

      <section id="film" className="py-16">
        <div className="mx-auto max-w-[1280px] px-4 lg:px-8">
          <p className="font-mono2 text-[11px] font-bold uppercase tracking-[0.18em] text-white/40">
            Capture standards · from Video → Cash
          </p>
          <h2 className="font-display mt-2 text-[32px] font-black leading-none tracking-[-0.05em] sm:text-[44px]">
            Copy the demo. Film like a pro.
          </h2>
          <p className="mt-3 max-w-[560px] text-[15px] text-white/55">
            Don’t guess. Chest mount. Angle down 45°. Hands + tool centre. Say what you’re doing. Show
            before, during and after. Teaching demos on Video → Cash are not for sale — your original hour is.
          </p>
          <div className="mt-8 grid gap-4 lg:grid-cols-2">
            <div className="rounded-[24px] border border-[#8FFF4A]/30 bg-[#8FFF4A]/[0.06] p-6">
              <p className="text-[14px] font-extrabold text-[#8FFF4A]">DO — copy this</p>
              <ul className="mt-4 space-y-2 text-[14px] text-white/80">
                {['Hands in view 100%', 'Camera steady — chest mount', 'Good light on hands + tool', 'Say steps out loud (Yoruba / Pidgin / English)', 'Show Before / During / After'].map(
                  (x) => (
                    <li key={x}>✓ {x}</li>
                  ),
                )}
              </ul>
            </div>
            <div className="rounded-[24px] border border-white/10 bg-[#111] p-6">
              <p className="text-[14px] font-extrabold text-white/70">DON’T — skip this</p>
              <ul className="mt-4 space-y-2 text-[14px] text-white/50">
                {['No face-only', 'No shaky camera', 'No dark room', 'No back to camera', 'No silent video', 'No music over voice'].map((x) => (
                  <li key={x}>✕ {x}</li>
                ))}
              </ul>
            </div>
          </div>
          <div className="mt-4 rounded-[24px] bg-[#FFE500] px-5 py-4 text-[14px] font-extrabold text-black">
            Voice example · say it out loud
            <span className="mt-1 block text-[13px] font-medium text-black/65">
              “I am folding left to right, now I place it on the shelf.” Pidgin: “I dey fold am left to right,
              now I put am for shelf.” Your voice. Your words.
            </span>
          </div>
        </div>
      </section>

      <section id="crafts" className="border-y border-white/10 py-16">
        <div className="mx-auto max-w-[1280px] px-4 lg:px-8">
          <p className="font-mono2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#00E5C0]">
            Verticals · one OS, every trade
          </p>
          <h2 className="font-display mt-2 text-[32px] font-black leading-none tracking-[-0.05em] sm:text-[44px]">
            Not for influencers. For people who work with hands.
          </h2>
          <p className="mt-3 max-w-[560px] text-[15px] text-white/55">
            Tailors, mechanics, builders, barbers, electricians, plumbers, chefs. Same capture pipeline.
            Different craft. Built for every trade that deserves to be in the training set.
          </p>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CRAFTS.map((c) => (
              <article key={c.t} className="rounded-[24px] border border-white/10 bg-[#111] p-5">
                <span className="text-[28px]">{c.e}</span>
                <h3 className="font-display mt-3 text-[20px] font-black tracking-[-0.04em]">{c.t}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-white/50">{c.d}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="earn" className="py-16">
        <div className="mx-auto max-w-[1280px] px-4 lg:px-8">
          <p className="font-mono2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#FFE500]">
            Possible earnings · not a quote
          </p>
          <h2 className="font-display mt-2 max-w-[760px] text-[32px] font-black leading-[0.95] tracking-[-0.05em] sm:text-[48px]">
            How much you might make — a guideline, not a promise.
          </h2>
          <p className="mt-4 max-w-[680px] text-[15px] leading-relaxed text-white/55">
            We do not quote a rate, a salary or a “per hour” you will definitely receive. Payment is for
            <strong className="font-semibold text-white"> accepted, licensed work</strong> — hours that pass
            quality and that a buyer actually licences, with your consent. Two rails are possible (customers on
            the Work Graph, and a dataset wallet). Neither is automatic.
          </p>
          <div className="mt-8 overflow-hidden rounded-[28px] border border-white/10">
            <div className="grid gap-px bg-white/10 sm:grid-cols-2 lg:grid-cols-3">
              {FACTORS.map((f) => (
                <div key={f.k} className="bg-[#0B0B0B] p-5">
                  <p className="font-display text-[18px] font-black tracking-[-0.04em]">{f.k}</p>
                  <p className="mt-2 text-[13px] leading-relaxed text-white/50">{f.d}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-4 grid gap-3 lg:grid-cols-3">
            {[
              ['If the hour fails QA', 'Typically no dataset credit for that hour. Fix framing, light or voice and resubmit.'],
              ['If it passes and waits', 'Eligible — not paid yet. A credit is possible when a lab licences the activity.'],
              ['If a lab licences it', 'A share may hit the wallet. Exclusive / custom briefs are a separate conversation.'],
            ].map(([t, d]) => (
              <div key={t} className="rounded-[24px] border border-white/10 bg-[#141414] p-5">
                <p className="text-[14px] font-extrabold">{t}</p>
                <p className="mt-2 text-[13px] leading-relaxed text-white/50">{d}</p>
              </div>
            ))}
          </div>
          <p className="mt-5 text-[12px] leading-relaxed text-white/40">
            Illustrative only. Joining, filming or joining a pilot is not a contract for hours or pay. You
            approve each sale. You can delete. GDPR and NDPR apply.
          </p>
        </div>
      </section>

      <section id="consent" className="border-y border-white/10 py-16">
        <div className="mx-auto max-w-[1280px] px-4 lg:px-8">
          <p className="font-mono2 text-[11px] font-bold uppercase tracking-[0.18em] text-white/40">
            Consent · GDPR + NDPR
          </p>
          <h2 className="font-display mt-2 text-[32px] font-black leading-none tracking-[-0.05em] sm:text-[44px]">
            You choose what to sell. You can delete anytime.
          </h2>
          <p className="mt-3 max-w-[560px] text-[15px] text-white/55">
            Your face, your hands, your work — your rules. Nothing is sold without a clear choice. AI teaching
            demos are never sold. Original, quality-checked hours only.
          </p>
          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            {[
              ['Face-blur', 'Blur my face in the video.'],
              ['Hands-only', 'Show hands + tool only.'],
              ['Allow sale', 'I allow this video to be sold when it is original and quality-checked.'],
            ].map(([t, d]) => (
              <div key={t} className="rounded-[24px] border border-white/10 bg-[#111] p-5">
                <p className="font-display text-[20px] font-black">{t}</p>
                <p className="mt-2 text-[13px] text-white/50">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="pilot" className="py-16">
        <div className="mx-auto grid max-w-[1280px] gap-4 px-4 lg:grid-cols-[1.2fr_.8fr] lg:px-8">
          <article className="rounded-[28px] bg-[#FFE500] p-6 text-black sm:p-8">
            <p className="font-mono2 text-[11px] font-bold uppercase tracking-[0.16em] text-black/50">
              Our proposed architecture
            </p>
            <h2 className="font-display mt-2 text-[28px] font-black leading-none tracking-[-0.04em] sm:text-[36px]">
              A trusted, scalable ecosystem connecting contributors, buyers and AI innovation.
            </h2>
            <p className="mt-3 max-w-[520px] text-[14px] leading-relaxed text-black/65">
              Capture Intelligence → Contributor Intelligence → Dataset Intelligence → Quality Assurance →
              Data Marketplace → Revenue Distribution. Film on the Work Graph. Licence on the Exchange.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {['Capture', 'Contributor', 'Dataset', 'Quality', 'Marketplace', 'Revenue'].map((x) => (
                <span key={x} className="rounded-full bg-black px-3 py-1 text-[11px] font-bold text-[#FFE500]">
                  {x}
                </span>
              ))}
            </div>
          </article>
          <article className="rounded-[28px] border border-white/10 bg-[#111] p-6 sm:p-8">
            <p className="font-mono2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#8FFF4A]">
              Join our pilot programme
            </p>
            <h3 className="font-display mt-2 text-[24px] font-black leading-tight">
              Help us build a UK Physical AI collection network.
            </h3>
            <p className="mt-3 text-[13px] leading-relaxed text-white/50">
              Indicative shape of the first collection — not a headcount we already have, and not a guarantee
              of hours.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div>
                <p className="font-display text-[28px] font-black">100</p>
                <p className="text-[12px] text-white/45">contributor places · UK</p>
              </div>
              <div>
                <p className="font-display text-[28px] font-black">5</p>
                <p className="text-[12px] text-white/45">activity categories</p>
              </div>
            </div>
            <ul className="mt-4 space-y-1 text-[13px] text-white/60">
              <li>· Cooking & food preparation</li>
              <li>· Mechanical repairs</li>
              <li>· Tailoring & garment production</li>
              <li>· Carpentry & woodworking</li>
              <li>· Cleaning & domestic activities</li>
            </ul>
          </article>
        </div>
      </section>

      <section id="start" className="border-t border-white/10 py-16">
        <div className="mx-auto max-w-[720px] px-4 text-center lg:px-8">
          <p className="font-mono2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#FFE500]">
            Ready when you are
          </p>
          <h2 className="font-display mt-2 text-[32px] font-black leading-[0.95] tracking-[-0.05em] sm:text-[48px]">
            Start showing your work.
          </h2>
          <p className="mx-auto mt-4 max-w-[520px] text-[15px] leading-relaxed text-white/55">
            Create an account, follow MICA, film one hour like the demo. Quality check next. Wallet credits
            only if that hour is accepted and licensed — with your say-so.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/dataset-store/contributors/onboarding" className="rounded-full bg-[#FFE500] px-6 py-3 text-[14px] font-extrabold text-black">
              Start contributing →
            </Link>
            <Link to="/video-to-cash" className="rounded-full bg-white px-6 py-3 text-[14px] font-extrabold text-black">
              Open capture guide
            </Link>
            <Link
              to="/dataset-store/buyers"
              className="rounded-full border border-white/20 px-6 py-3 text-[14px] font-bold"
            >
              I’m a buyer
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/10 px-4 py-10 text-[13px] text-white/50 lg:px-8">
        <div className="mx-auto flex max-w-[1280px] flex-wrap justify-between gap-6">
          <div>
            <p className="font-display text-[18px] font-black text-white">MyFace Physical AI Data Exchange</p>
            <p className="mt-1">By AiKOVA · Human activity data for intelligent machines</p>
          </div>
          <div className="flex flex-wrap gap-4">
            <Link to="/dataset-store">Home</Link>
            <a href="#path">How it works</a>
            <a href="#earn">Earnings guideline</a>
            <Link to="/dataset-store/buyers">For Buyers</Link>
            <Link to="/legal/privacy">Privacy</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
