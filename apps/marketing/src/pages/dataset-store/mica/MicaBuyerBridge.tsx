import type { BuyerBrief, BuyerTag, TaskMatch } from '../../../lib/mica/matching';

export function BuyerTagCloud({ tags }: { tags: BuyerTag[] }) {
  if (!tags.length) {
    return (
      <p className="text-[13px] text-white/45">
        Buyer-filter tags appear as the five memories fill. Talk to MICA — this is not a form to tag yourself.
      </p>
    );
  }
  return (
    <ul className="mt-3 flex flex-wrap gap-1.5">
      {tags.map((t) => (
        <li
          key={t.id}
          className="rounded-full border border-[#8FFF4A]/35 bg-[#8FFF4A]/10 px-3 py-1 font-mono2 text-[10px] font-bold tracking-[0.04em] text-[#8FFF4A]"
          title={`${t.group} · ${t.filter}`}
        >
          {t.label}
        </li>
      ))}
    </ul>
  );
}

export function TaskUnlockLoop({ matches }: { matches: TaskMatch[] }) {
  return (
    <article className="rounded-[24px] border border-white/10 bg-[#111]/90 p-5">
      <p className="font-mono2 text-[10px] text-[#FFE500]">EXAMPLE TASKS · BUYER-FILTER LOOP</p>
      <p className="mt-1 text-[12px] text-white/45">
        Three example buyer pushes. Unlocked only when every required filter is live on your tags. Not an offer.
      </p>
      <ul className="mt-4 space-y-3">
        {matches.map(({ task, unlocked, missing, met }) => (
          <li key={task.id} className="rounded-2xl border border-white/10 bg-black/30 px-4 py-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-mono2 text-[10px] text-white/40">
                  {task.id} · {task.mode} · {task.buyer}
                </p>
                <p className="mt-1 text-[15px] font-bold">{task.title}</p>
                <p className="mt-1 text-[12px] text-white/50">{task.activity}</p>
              </div>
              <span
                className={`shrink-0 rounded-full px-3 py-1 font-mono2 text-[10px] font-extrabold tracking-[0.08em] ${
                  unlocked ? 'bg-[#8FFF4A] text-black' : 'border border-white/20 text-white/55'
                }`}
              >
                {unlocked ? 'UNLOCKED' : 'LOCKED'}
              </span>
            </div>
            {unlocked ? (
              <p className="mt-3 text-[12px] text-[#8FFF4A]">
                All {met.length} filters match your tags.
              </p>
            ) : (
              <p className="mt-3 text-[12px] text-white/55">
                Missing filter{missing.length === 1 ? '' : 's'}:{' '}
                <span className="text-[#FFE500]">{missing.map((f) => f.label).join(' · ')}</span>
              </p>
            )}
          </li>
        ))}
      </ul>
    </article>
  );
}

export function BuyerBriefCard({ brief }: { brief: BuyerBrief }) {
  return (
    <article className="rounded-[24px] border border-[#FFE500]/25 bg-[#111]/90 p-5">
      <p className="font-mono2 text-[10px] text-[#FFE500]">EXAMPLE BUYER BRIEF · MAPPED TO YOUR TAGS</p>
      <p className="mt-1 font-mono2 text-[11px] text-white/40">{brief.buyer}</p>
      <h3 className="font-display mt-2 text-[22px] font-black tracking-[-0.04em]">{brief.title}</h3>
      <p className="mt-2 text-[13px] leading-relaxed text-white/65">{brief.objective}</p>
      <p className="mt-3 font-mono2 text-[11px] text-[#8FFF4A]">
        {brief.matched}/{brief.total} filters match · craft {brief.mappedCategory}
      </p>
      <ul className="mt-3 space-y-1.5">
        {brief.required.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-3 rounded-xl bg-black/30 px-3 py-2 text-[12px]">
            <span>{r.label}</span>
            <span className={r.met ? 'font-bold text-[#8FFF4A]' : 'text-white/40'}>{r.met ? 'On your tags' : 'Missing'}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[11px] text-white/40">
        Example brief, not an assignment. Eligible licensed hours only if a licence later clears — with your say-so.
      </p>
    </article>
  );
}
