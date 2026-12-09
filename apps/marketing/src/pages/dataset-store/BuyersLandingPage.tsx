import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Play, Pause } from 'lucide-react';
import ExchangeHeader from './ExchangeHeader';
import BuyersHero from './BuyersHero';
import BuyersEnquiryForm from './BuyersEnquiryForm';
import { DEMO_REELS, EXCHANGE_PACKS, type ExchangePack } from './catalogue';

const WHY = [
  {
    k: '01',
    t: 'Real work, not chores',
    d: 'Tailors sew, mechanics diagnose, chefs plate, builders lay blocks. Hands in view. Tools in action. The physical world as it is actually done.',
  },
  {
    k: '02',
    t: 'Quality-rich trainer video',
    d: 'Every hour is gated: lighting, motion, audio, task completeness. Sample labels travel with the file so models see the work, not a montage.',
  },
  {
    k: '03',
    t: 'Consent-first licensing',
    d: 'Face-blur, hands-only and commercial permission are logged per contributor. GDPR and NDPR sit on the licence, not as an afterthought.',
  },
  {
    k: '04',
    t: 'A living capture network',
    d: 'Lifted from How It Works: film once on the Work Graph. Customers pay the maker. Labs licence the approved hour. Supply does not dry up.',
  },
];

const PRODUCTION = [
  {
    n: '01',
    when: 'Before production',
    t: 'Intelligence before production',
    promise: 'Guide the objective',
    d: 'The brief is set before anyone films — task, environment, POV, duration and labels. Capture serves the model you are training, not a montage.',
    tone: 'yellow' as const,
  },
  {
    n: '02',
    when: 'During production',
    t: 'Guidance during production',
    promise: 'Preserve the human behaviour',
    d: 'MICA guides the phone while the person does the job they already do. Hands, tool and sequence stay in frame — natural behaviour, not a staged performance.',
    tone: 'lime' as const,
  },
  {
    n: '03',
    when: 'After production',
    t: 'Validated data after production',
    promise: 'Validate the evidence',
    d: 'Quality, completeness, timestamps and consent are checked after the hour. Labs train on evidence that passed the gate — not raw footage.',
    tone: 'dark' as const,
  },
];

const PIPELINE = [
  { n: '1', status: 'New enquiry', t: 'Enquiry received', d: 'Unique ID, organisation record and captured requirements.' },
  { n: '2', status: 'Under review', t: 'Qualification and verification', d: 'Organisation, contact, intended application, volumes, commercial fit.' },
  { n: '3', status: 'Matching datasets', t: 'Dataset matching', d: 'Search approved packs by activity, location, format, duration and permissions.' },
  { n: '4', status: 'Technical assessment', t: 'Technical feasibility', d: 'Quality, completeness, metadata, capture spec and privacy restrictions.' },
  { n: '5', status: 'Quote prepared', t: 'Commercial quotation', d: 'Pricing for volume, processing, annotation, delivery, exclusivity and scope.' },
  { n: '6', status: 'Legal review', t: 'Contract and licensing', d: 'Permitted uses, redistribution, security, retention and liability.' },
  { n: '7', status: 'Order confirmed', t: 'Payment and confirmation', d: 'Invoice or milestone settled. Order authorised for fulfilment.' },
  { n: '8', status: 'Delivered', t: 'Secure dataset delivery', d: 'Files, manifests, documentation, metadata and agreed checksums.' },
  { n: '9', status: 'Licence active', t: 'Post-delivery monitoring', d: 'Acceptance, support, expiry, authorised users and deletion duties.' },
];

function DemoCard({ pack, i }: { pack: ExchangePack; i: number }) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!playing) return;
    const t = window.setInterval(() => {
      setProgress((p) => {
        if (p >= 30) {
          setPlaying(false);
          return 30;
        }
        return p + 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [playing]);

  return (
    <article
      className="px-delay-card w-[min(86vw,420px)] shrink-0 snap-start overflow-hidden rounded-[28px] border border-white/10 bg-[#111]"
      style={{ animationDelay: `${i * 120}ms` }}
    >
      <div className="relative p-4 pb-0">
        <div className="relative overflow-hidden rounded-2xl p-5 text-white" style={{ background: pack.gradient }}>
          <span className="absolute right-4 top-3 text-[48px]">{pack.emoji}</span>
          <span className="inline-flex rounded-full bg-black/30 px-2.5 py-1 font-mono2 text-[10px] font-bold">
            DEMO · 30s PREVIEW
          </span>
          <h3 className="mt-10 max-w-[80%] font-display text-[22px] font-black leading-tight tracking-[-0.04em]">
            {pack.short}
          </h3>
          <div className="mt-5 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPlaying((v) => !v)}
              className="grid h-11 w-11 place-items-center rounded-full bg-white text-black"
              aria-label={playing ? 'Pause preview' : 'Play preview'}
            >
              {playing ? <Pause size={16} /> : <Play size={16} />}
            </button>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/25">
              <div className="h-full bg-white" style={{ width: `${(progress / 30) * 100}%` }} />
            </div>
            <span className="font-mono2 text-[11px]">{String(progress).padStart(2, '0')} / 30</span>
          </div>
        </div>
      </div>
      <div className="p-5">
        <p className="font-mono2 text-[10px] uppercase tracking-[0.14em] text-white/40">{pack.category}</p>
        <p className="mt-1 text-[14px] font-semibold">{pack.title}</p>
        <p className="mt-2 text-[12px] leading-relaxed text-white/50">{pack.labels[0]}</p>
        <p className="text-[12px] leading-relaxed text-white/50">{pack.labels[1]}</p>
        <Link
          to={`/dataset-store/buyers?dataset=${encodeURIComponent(pack.title)}#enquiry`}
          className="mt-4 inline-flex rounded-full bg-[#FFE500] px-4 py-2.5 text-[12px] font-extrabold text-black"
        >
          Enquire now
        </Link>
      </div>
    </article>
  );
}

export default function BuyersLandingPage() {
  const navigate = useNavigate();
  const { hash } = useLocation();
  const sliderRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    document.title = 'For Buyers · MyFace Physical AI Data Exchange';
  }, []);

  useEffect(() => {
    if (!hash) return;
    const id = hash.slice(1);
    window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 80);
  }, [hash]);

  useEffect(() => {
    const el = sliderRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setVisible(true);
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const enquire = (title?: string) => {
    navigate(title ? `/dataset-store/buyers?dataset=${encodeURIComponent(title)}#enquiry` : '/dataset-store/buyers#enquiry');
  };

  return (
    <div
      data-safe-area-inset-root
      className="px-exchange-root min-h-screen overflow-x-clip"
      style={{ paddingTop: 'var(--safe-area-inset-top)' }}
    >
      <ExchangeHeader />
      <BuyersHero />

      <section className="mx-auto max-w-[1280px] px-4 lg:px-8">
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-[24px] border border-white/10 bg-white/10 sm:grid-cols-3">
          {[
            ['Intelligence', 'Before production'],
            ['Guidance', 'During production'],
            ['Validated data', 'After production'],
          ].map(([v, k]) => (
            <div key={k} className="bg-[#0B0B0B]/90 px-4 py-5">
              <p className="font-mono2 text-[10px] font-bold uppercase tracking-[0.16em] text-white/40">{k}</p>
              <p className="font-display mt-1 text-[20px] font-black tracking-[-0.04em]">{v}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1280px] px-4 py-16 lg:px-8">
        <p className="font-mono2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#FFE500]">
          Why partner with MyFace
        </p>
        <h2 className="font-display mt-2 max-w-[720px] text-[32px] font-black leading-[0.95] tracking-[-0.05em] sm:text-[48px]">
          Trainer video only works if the work is real — and the rights are clean.
        </h2>
        <p className="mt-4 max-w-[640px] text-[15px] leading-relaxed text-white/55">
          From How It Works: work becomes content, content becomes proof, proof becomes commerce. On
          the Exchange, that commerce is a lab licence. Partnering here is how Physical AI teams get
          hours that survive a quality gate — not scraped chores.
        </p>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {WHY.map((w) => (
            <article key={w.k} className="rounded-[24px] border border-white/10 bg-[#111] p-6">
              <span className="font-mono2 text-[11px] font-bold text-[#8FFF4A]">{w.k}</span>
              <h3 className="font-display mt-2 text-[22px] font-black tracking-[-0.04em]">{w.t}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-white/55">{w.d}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="how" className="py-16">
        <div className="mx-auto max-w-[1280px] px-4 lg:px-8">
          <p className="font-mono2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#FFE500]">
            Before · during · after production
          </p>
          <h2 className="font-display mt-2 max-w-[820px] text-[32px] font-black leading-[0.95] tracking-[-0.05em] sm:text-[48px]">
            Guide the objective.
            <span className="block">Preserve the human behaviour.</span>
            <span className="block text-white/40">Validate the evidence.</span>
          </h2>
          <p className="mt-4 max-w-[640px] text-[15px] leading-relaxed text-white/55">
            Intelligence before anyone films. Guidance while the work is happening. Validated data
            after the hour — so a lab trains on evidence, not a performance.
          </p>
          <div ref={sliderRef} className="mt-8 grid gap-4 lg:grid-cols-3">
            {PRODUCTION.map((s, i) => (
              <article
                key={s.n}
                className={`px-delay-card flex flex-col rounded-[24px] p-6 ${
                  s.tone === 'yellow'
                    ? 'bg-[#FFE500] text-black'
                    : s.tone === 'lime'
                      ? 'bg-[#8FFF4A] text-black'
                      : 'border border-white/10 bg-[#111]/90 text-white'
                } ${visible ? 'is-in' : ''}`}
                style={{ animationDelay: visible ? `${i * 140}ms` : '0ms' }}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="font-mono2 text-[11px] font-bold tracking-[0.14em] opacity-60">
                    {s.n} · {s.when}
                  </p>
                  <span
                    className={`grid h-9 w-9 place-items-center rounded-xl text-[12px] font-black ${
                      s.tone === 'dark' ? 'bg-[#FFE500] text-black' : 'bg-black text-white'
                    }`}
                  >
                    {s.n}
                  </span>
                </div>
                <h3 className="font-display mt-5 text-[22px] font-black leading-tight tracking-[-0.04em]">{s.t}</h3>
                <p className="mt-2 text-[15px] font-extrabold">{s.promise}</p>
                <p className={`mt-2 text-[13px] leading-relaxed ${s.tone === 'dark' ? 'text-white/55' : 'text-black/70'}`}>
                  {s.d}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16">
        <div className="mx-auto max-w-[1280px] px-4 lg:px-8">
          <p className="font-mono2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#8FFF4A]">
            Demo containers
          </p>
          <h2 className="font-display mt-2 text-[32px] font-black leading-none tracking-[-0.05em] sm:text-[44px]">
            Watch the work before you licence it.
          </h2>
        </div>
        <div className="px-snap mt-8 flex gap-4 overflow-x-auto px-4 pb-4 lg:px-[max(16px,calc((100vw-1280px)/2+32px))]">
          {DEMO_REELS.map((pack, i) => (
            <DemoCard key={pack.id} pack={pack} i={i} />
          ))}
        </div>
      </section>

      <section id="catalogue" className="border-t border-white/10 py-16">
        <div className="mx-auto max-w-[1280px] px-4 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono2 text-[11px] font-bold uppercase tracking-[0.18em] text-white/40">
                Marketplace · one scroll layer
              </p>
              <h2 className="font-display mt-2 text-[32px] font-black leading-none tracking-[-0.05em] sm:text-[44px]">
                Datasets labs can train on today.
              </h2>
              <p className="mt-3 max-w-[540px] text-[14px] text-white/50">
                Availability, volume, annotations and licensing are confirmed during enquiry — not a
                public price tag.
              </p>
            </div>
            <button
              type="button"
              onClick={() => enquire()}
              className="rounded-full bg-[#FFE500] px-5 py-3 text-[13px] font-extrabold text-black"
            >
              Request dataset access →
            </button>
          </div>
        </div>
        <div className="px-snap mt-8 flex gap-4 overflow-x-auto px-4 pb-6 lg:px-[max(16px,calc((100vw-1280px)/2+32px))]">
          {EXCHANGE_PACKS.map((pack, i) => (
            <article
              key={pack.id}
              className="px-delay-card w-[min(82vw,340px)] shrink-0 snap-start overflow-hidden rounded-[24px] border border-white/10 bg-[#111]"
              style={{ animationDelay: `${i * 70}ms` }}
            >
              <div className="p-3 pb-0">
                <div className="relative overflow-hidden rounded-2xl p-4 text-white" style={{ background: pack.gradient }}>
                  <span className="absolute right-3 top-2 text-[40px]">{pack.emoji}</span>
                  <span className="font-mono2 text-[10px] font-bold uppercase">{pack.category} · {pack.type}</span>
                  <p className="mt-8 max-w-[80%] font-display text-[20px] font-black leading-tight">{pack.short}</p>
                </div>
              </div>
              <div className="p-4">
                <h3 className="text-[14px] font-bold leading-snug">{pack.title}</h3>
                <p className="mt-2 text-[12px] leading-relaxed text-white/50">{pack.description}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {[pack.type, pack.location, `${pack.hours} hrs`].map((tag) => (
                    <span key={tag} className="rounded-md bg-white/8 px-2 py-1 text-[10px] font-semibold text-white/60">
                      {tag}
                    </span>
                  ))}
                </div>
                <div className="mt-4 flex items-end justify-between gap-3 border-t border-white/10 pt-3">
                  <div>
                    <p className="font-display text-[18px] font-black">Enquire now</p>
                    <p className="text-[10px] text-white/40">Volume and licence dependent</p>
                  </div>
                  <span className="text-[10px] font-bold text-[#8FFF4A]">● Request access</span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => enquire(pack.title)}
                    className="rounded-full border border-white/15 py-2.5 text-[11px] font-bold"
                  >
                    View details
                  </button>
                  <button
                    type="button"
                    onClick={() => enquire(pack.title)}
                    className="rounded-full bg-[#FFE500] py-2.5 text-[11px] font-extrabold text-black"
                  >
                    Enquire now
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section id="quality" className="mx-auto max-w-[1280px] px-4 py-16 lg:px-8">
        <p className="font-mono2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#FFE500]">
          Enterprise licensing pipeline
        </p>
        <h2 className="font-display mt-2 max-w-[720px] text-[32px] font-black leading-[0.95] tracking-[-0.05em] sm:text-[44px]">
          Nine stages. A dedicated status for every enquiry.
        </h2>
        <div className="mt-8 grid gap-3 md:grid-cols-3">
          {PIPELINE.map((s) => (
            <article key={s.n} className="rounded-[22px] border border-white/10 bg-[#111] p-5">
              <div className="flex items-center justify-between">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-[#FFE500] text-[12px] font-black text-black">
                  {s.n}
                </span>
                <span className="rounded-full border border-white/10 px-2 py-1 font-mono2 text-[10px] uppercase tracking-[0.1em] text-white/50">
                  {s.status}
                </span>
              </div>
              <h3 className="mt-3 text-[16px] font-extrabold">{s.t}</h3>
              <p className="mt-1 text-[13px] leading-relaxed text-white/50">{s.d}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="enquiry" className="border-t border-white/10 py-16">
        <div className="mx-auto max-w-[860px] px-4 lg:px-8">
          <p className="font-mono2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#FFE500]">
            Enterprise enquiries
          </p>
          <h2 className="font-display mt-2 text-[32px] font-black leading-[0.95] tracking-[-0.05em] sm:text-[48px]">
            Request Physical AI dataset access.
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-white/55">
            For AI companies, robotics developers, universities, research laboratories and organisations
            commissioning custom collection. Tell us what you are building and what human activity data
            you need. Our data partnerships team will assess requirements and respond with a proposal.
          </p>
          <p className="mt-2 text-[13px] text-white/40">No purchase commitment is created by submitting this enquiry.</p>
          <div className="mt-8">
            <BuyersEnquiryForm />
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
            <Link to="/dataset-store/contributors">For Contributors</Link>
            <a href="#how">How it works</a>
            <a href="#catalogue">Marketplace</a>
            <Link to="/dataset-store/buyers/onboarding">MICA-B</Link>
            <a href="#enquiry">Enterprise</a>
            <Link to="/legal/privacy">Privacy</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
