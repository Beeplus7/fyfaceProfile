const RAIL = [
  { n: '01', tone: 'yellow', title: 'Explore datasets', body: 'Search first-person work video by trade, language, location and quality.' },
  { n: '02', tone: 'dark', title: 'Request access', body: 'Ask for a pack, a custom collection, or a quote against a capture brief.' },
  { n: '03', tone: 'dark', title: 'Enquire now', body: 'Single-lab, multi-lab or exclusive. Consent and blur travel with the file.' },
  { n: '04', tone: 'dark', title: 'Download / API', body: 'Approved buyers pull labelled sequences into the training pipeline.' },
  { n: '05', tone: 'lime', title: 'MICA capture', body: 'Contributors follow guided recording. Hands in view. Tools in action.' },
  { n: '06', tone: 'dark', title: 'Quality gate', body: 'Review gates the hour. Eligible licensed hours only — never a forecast.' },
];

const DEMAND_STEPS = [
  { n: '01', t: 'SEARCH', d: 'Browse labelled packs' },
  { n: '02', t: 'ENQUIRE', d: 'Access or custom collect' },
  { n: '03', t: 'LICENCE', d: 'Single · multi · exclusive' },
  { n: '04', t: 'TRAIN', d: 'Download approved data' },
];

const SUPPLY_STEPS = [
  { n: '01', t: 'REGISTER', d: 'Join as a contributor' },
  { n: '02', t: 'MICA', d: 'Follow the capture brief' },
  { n: '03', t: 'UPLOAD', d: 'Submit the sequence' },
  { n: '04', t: 'EARN', d: 'Approved hours → cash' },
];

function PipelineSvg({
  accent,
  gid,
  nodes,
}: {
  accent: string;
  gid: string;
  nodes: { n: string; t: string }[];
}) {
  return (
    <svg viewBox="0 0 560 168" className="h-auto w-full" role="img" aria-hidden>
      <defs>
        <linearGradient id={gid} x1="0" x2="1">
          <stop offset="0" stopColor={accent} stopOpacity="0.2" />
          <stop offset="1" stopColor={accent} />
        </linearGradient>
      </defs>
      <rect x="8" y="8" width="544" height="152" rx="22" fill="#0B0B0B" stroke="rgba(255,255,255,0.08)" />
      <line x1="48" y1="78" x2="512" y2="78" stroke={`url(#${gid})`} strokeWidth="2" />
      {nodes.map((node, i) => {
        const x = 70 + i * 140;
        return (
          <g key={node.n}>
            <circle cx={x} cy="78" r="16" fill={accent} />
            <text x={x} y="83" textAnchor="middle" fontSize="10" fontWeight="800" fill="#111">
              {node.n}
            </text>
            <text x={x} y="118" textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff" letterSpacing="1.2">
              {node.t}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function ExchangeInfographics() {
  const loop = [...RAIL, ...RAIL];

  return (
    <div className="relative z-[1] space-y-10 pb-4">
      <section className="mx-auto max-w-[1280px] px-4 lg:px-8">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[24px] border border-white/10 bg-white/10 sm:grid-cols-4">
          {[
            ['12,480 hrs', 'labelled video'],
            ['1,240', 'contributors'],
            ['94%', 'avg quality gate'],
            ['2 sides', 'buyers + makers'],
          ].map(([v, k]) => (
            <div key={k} className="bg-[#0B0B0B] px-4 py-5">
              <p className="font-mono2 text-[10px] font-bold uppercase tracking-[0.16em] text-white/40">{k}</p>
              <p className="font-display mt-1 text-[22px] font-black tracking-[-0.04em] text-white">{v}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="px-rail py-2" aria-label="Exchange product rail">
        <div className="px-rail-track">
          {loop.map((card, i) => (
            <article
              key={`${card.n}-${i}`}
              className={`w-[280px] shrink-0 rounded-[22px] p-5 ${
                card.tone === 'yellow'
                  ? 'bg-[#FFE500] text-black'
                  : card.tone === 'lime'
                    ? 'bg-[#8FFF4A] text-black'
                    : 'border border-white/10 bg-[#141414] text-white'
              }`}
            >
              <p className="font-mono2 text-[11px] font-bold tracking-[0.14em] opacity-60">{card.n} · RAIL</p>
              <h3 className="font-display mt-3 text-[22px] font-black leading-tight tracking-[-0.04em]">{card.title}</h3>
              <p className="mt-2 text-[13px] leading-relaxed opacity-75">{card.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="how" className="mx-auto grid max-w-[1280px] gap-4 px-4 lg:grid-cols-2 lg:px-8">
        <article className="overflow-hidden rounded-[28px] border border-white/10 bg-[#111] p-5 sm:p-7">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="font-mono2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#FFE500]">
                Infographic · Demand
              </p>
              <h3 className="font-display mt-2 text-[28px] font-black leading-none tracking-[-0.04em]">
                Buyers licence
                <br />
                real-world activity.
              </h3>
            </div>
            <span className="px-node-pulse grid h-10 w-10 place-items-center rounded-full bg-[#FFE500] text-[12px] font-black text-black">
              01
            </span>
          </div>
          <div className="mt-5">
            <PipelineSvg gid="pxLineDemand" accent="#FFE500" nodes={DEMAND_STEPS} />
          </div>
          <ol className="mt-4 grid grid-cols-2 gap-2 text-[12px] text-white/70">
            {DEMAND_STEPS.map((s) => (
              <li key={s.n} className="rounded-2xl bg-white/5 px-3 py-2">
                <b className="text-white">{s.n} {s.t}</b>
                <span className="mt-0.5 block">{s.d}</span>
              </li>
            ))}
          </ol>
        </article>

        <article className="overflow-hidden rounded-[28px] border border-white/10 bg-[#111] p-5 sm:p-7">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="font-mono2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#8FFF4A]">
                Infographic · Supply
              </p>
              <h3 className="font-display mt-2 text-[28px] font-black leading-none tracking-[-0.04em]">
                Creators capture
                <br />
                work for cash.
              </h3>
            </div>
            <span className="px-node-pulse grid h-10 w-10 place-items-center rounded-full bg-[#8FFF4A] text-[12px] font-black text-black">
              02
            </span>
          </div>
          <div className="mt-5">
            <PipelineSvg gid="pxLineSupply" accent="#8FFF4A" nodes={SUPPLY_STEPS} />
          </div>
          <ol className="mt-4 grid grid-cols-2 gap-2 text-[12px] text-white/70">
            {SUPPLY_STEPS.map((s) => (
              <li key={s.n} className="rounded-2xl bg-white/5 px-3 py-2">
                <b className="text-white">{s.n} {s.t}</b>
                <span className="mt-0.5 block">{s.d}</span>
              </li>
            ))}
          </ol>
        </article>
      </section>

      <section className="mx-auto max-w-[1280px] px-4 lg:px-8">
        <p className="font-mono2 text-[11px] font-bold uppercase tracking-[0.18em] text-white/40">Exchange pipeline</p>
        <h3 className="font-display mt-2 text-[32px] font-black leading-none tracking-[-0.05em] sm:text-[44px]">
          Capture the job.
          <span className="text-white/35"> Licence the data.</span>
        </h3>
        <div className="mt-6 hidden grid-cols-6 gap-3 lg:grid">
          {[
            ['01', 'BREAKDOWN', 'Task brief · trade + tools'],
            ['02', 'CAPTURE', 'MICA-guided first person'],
            ['03', 'QUALITY', 'Hands · motion · audio'],
            ['04', 'CONSENT', 'Face-blur · commercial yes/no'],
            ['05', 'LICENCE', 'Lab buys the approved hour'],
            ['06', 'PAYOUT', 'Wallet → Opay / Stripe / M-Pesa'],
          ].map(([n, t, d], i) => (
            <div key={n} className="relative pt-2">
              {i < 5 ? <div className="absolute left-[18px] right-[-12px] top-[18px] h-px bg-white/15" /> : null}
              <div className="relative z-[1] grid h-8 w-8 place-items-center rounded-full bg-[#FFE500] text-[11px] font-black text-black">
                {n}
              </div>
              <p className="mt-3 text-[13px] font-extrabold tracking-[-0.03em]">{t}</p>
              <p className="mt-1 text-[12px] text-white/50">{d}</p>
            </div>
          ))}
        </div>
        <div className="mt-5 space-y-3 lg:hidden">
          {[
            ['01', 'CAPTURE', 'MICA-guided first person'],
            ['02', 'QUALITY', 'Hands · motion · audio'],
            ['03', 'CONSENT', 'Face-blur · commercial yes/no'],
            ['04', 'LICENCE', 'Lab buys the approved hour'],
            ['05', 'PAYOUT', 'Wallet → cash rails'],
          ].map(([n, t, d]) => (
            <div key={n} className="flex gap-3 rounded-2xl border border-white/10 bg-[#111] p-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#FFE500] text-[11px] font-black text-black">
                {n}
              </span>
              <div>
                <p className="text-[13px] font-extrabold">{t}</p>
                <p className="text-[12px] text-white/50">{d}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-[1280px] gap-4 px-4 pb-6 lg:grid-cols-2 lg:px-8">
        <article id="quality" className="rounded-[28px] bg-[#F4F4F2] p-6 text-black sm:p-8">
          <p className="font-mono2 text-[11px] font-bold uppercase tracking-[0.16em] text-black/45">
            Quality & licensing
          </p>
          <h3 className="font-display mt-2 text-[28px] font-black leading-none tracking-[-0.04em]">
            Nothing ships without a gate.
          </h3>
          <ul className="mt-4 space-y-2 text-[14px] text-black/70">
            <li>· Hands in view · movement · audio clear · lighting</li>
            <li>· Face-blur / hands-only toggles travel with the licence</li>
            <li>· Single lab · multi-lab · exclusive — no raw resale</li>
            <li>· GDPR / NDPR consent logged per contributor</li>
          </ul>
        </article>
        <article id="enterprise" className="rounded-[28px] border border-white/10 bg-[#111] p-6 sm:p-8">
          <p className="font-mono2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#FFE500]">
            Enterprise
          </p>
          <h3 className="font-display mt-2 text-[28px] font-black leading-none tracking-[-0.04em]">
            Custom collection for labs.
          </h3>
          <p className="mt-3 max-w-[460px] text-[14px] leading-relaxed text-white/60">
            Robotics, research and AI companies can brief a capture task, review quotations and pull
            approved sequences when quality clears.
          </p>
          <a
            href="/dataset-store/buyers"
            className="mt-6 inline-flex rounded-full bg-[#FFE500] px-5 py-3 text-[14px] font-extrabold text-black"
          >
            Browse the catalogue →
          </a>
        </article>
      </section>
    </div>
  );
}
