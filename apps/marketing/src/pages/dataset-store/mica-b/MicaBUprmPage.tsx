import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PortalChrome from '../portal/PortalChrome';
import { loadBuyer } from '../../../lib/mica-b/store';
import { buildBuyerTodos, scoreBuyer } from '../../../lib/mica-b/readiness';
import { emptyBuyer, LEVEL_LABEL_B } from '../../../lib/mica-b/types';
import { buildSpecFilters, matchContributorSpec } from '../../../lib/mica-b/matching';
import { DEMO } from '../../../lib/mica/demo';
import { getPipeline, getTaskBriefs } from '../../../lib/os04/db';
import { getVideoForBuyer } from '../../../lib/os04/pipeline';
import type { TaskBrief } from '../../../lib/os04/schema';

const PIPELINE = [
  'Requested',
  'Briefed',
  'Matched',
  'Capturing',
  'Uploaded',
  'Auto QA',
  'Human QA',
  'Buyer QA',
  'Packaged',
  'Delivered',
  'Paid',
];

export default function MicaBUprmPage() {
  const mem = loadBuyer();
  const view = mem || emptyBuyer();
  const [os04Briefs, setOs04Briefs] = useState<TaskBrief[]>([]);
  const [os04Videos, setOs04Videos] = useState<ReturnType<typeof getVideoForBuyer>[]>([]);

  useEffect(() => {
    const buyerId = mem?.id;
    void (async () => {
      try {
        const briefs = buyerId ? await getTaskBriefs(buyerId) : [];
        setOs04Briefs(briefs);
        const vids = await getPipeline();
        const ids = new Set(briefs.map((b) => b.id));
        setOs04Videos(vids.filter((v) => ids.has(v.taskId)).slice(0, 12).map(getVideoForBuyer));
      } catch {
        /* OS 04 optional */
      }
    })();
  }, [mem?.id]);
  const r = scoreBuyer(view);
  const name = view.company.contactName || view.company.legalName || 'Buyer';
  const todos = mem ? buildBuyerTodos(mem) : [];
  const filters = buildSpecFilters(view);
  const matches = DEMO.map((c) => ({ c, m: matchContributorSpec(view, c) }));
  const stage =
    view.pilot.status === 'passed' ? 10 : view.pilot.status === 'in_progress' ? 6 : view.demand.request.name ? 1 : 0;

  return (
    <PortalChrome>
      <div className="relative z-[1] mx-auto max-w-[1180px] px-4 py-10 lg:px-8">
        <p className="font-mono2 text-[11px] font-bold tracking-[0.16em] text-[#FF8A00]">
          BUYER UPRM · VIEW ON MEMORY · NOT A SECOND SYSTEM
        </p>
        <h1 className="font-display mt-2 text-[clamp(32px,6vw,56px)] font-black tracking-[-0.05em]">
          Welcome back, {name}.
        </h1>
        <p className="mt-2 max-w-2xl text-[14px] text-white/50">
          Spend figures are licensed hours only. Pilot first — 10 videos, 7 days. No Day-1 volume order.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            ['Active requests', view.demand.request.name ? '1' : '0'],
            ['% complete', `${r.total}%`],
            ['In QA', view.pilot.status === 'in_progress' ? '10' : '0'],
            ['Delivered hours', view.pilot.status === 'passed' ? 'Pilot set' : '—'],
            ['Spend', view.commercial.spendDemo || '£0 until licensed'],
            ['Acceptance', view.commercial.acceptancePct != null ? `${view.commercial.acceptancePct}%` : '—'],
          ].map(([k, v]) => (
            <div key={k} className="rounded-[24px] border border-white/10 bg-[#111]/90 p-5">
              <p className="font-mono2 text-[10px] text-white/40">{k}</p>
              <p className="font-display mt-1 text-[20px] font-black">{v}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <article className="rounded-[24px] border border-white/10 bg-[#111]/90 p-5">
            <p className="font-mono2 text-[10px] text-[#FFE600]">READINESS · 5 MEMORIES</p>
            {[
              ['Company', r.company],
              ['Demand', r.demand],
              ['Spec S01–S05', r.spec],
              ['Legal', r.legal],
              ['QA + delivery', r.qa],
              ['Commercial', r.commercial],
            ].map(([k, v]) => (
              <div key={String(k)} className="mt-3">
                <div className="flex justify-between text-[12px]">
                  <span>{k}</span>
                  <span className="font-mono2 text-white/40">{v}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full"
                    style={{
                      width: `${v}%`,
                      backgroundImage: 'linear-gradient(to right, #8FFF4A, #FFE600, #FF8A00)',
                    }}
                  />
                </div>
              </div>
            ))}
            <p className="mt-4 text-[12px] text-white/45">
              {r.status} · {LEVEL_LABEL_B[view.level]}
            </p>
          </article>

          <article className="rounded-[24px] border border-white/10 bg-[#111]/90 p-5">
            <p className="font-mono2 text-[10px] text-[#8FFF4A]">INTELLIGENT TO-DO · WHICH GATE OPENS</p>
            <ul className="mt-3 space-y-2">
              {(todos.length
                ? todos
                : [
                    {
                      id: 'ok',
                      title: 'No blocking gaps on this draft',
                      reason: 'Pilot and production stay gated on licensed hours',
                      priority: 'later' as const,
                      system: 'UPRM',
                      unlocks: 'Matched contributors stay filtered by S01–S05',
                    },
                  ]
              ).map((t) => (
                <li key={t.id} className="rounded-2xl border border-white/10 px-3 py-3">
                  <p className="text-[13px] font-bold">{t.title}</p>
                  <p className="text-[12px] text-white/45">
                    {t.reason} · {t.system} · {t.priority}
                  </p>
                  {t.unlocks ? <p className="mt-1 text-[12px] font-semibold text-[#FF8A00]">{t.unlocks}</p> : null}
                </li>
              ))}
            </ul>
          </article>
        </div>

        <article className="mt-4 rounded-[24px] border border-white/10 bg-[#111]/90 p-5">
          <p className="font-mono2 text-[10px] text-[#FF8A00]">PIPELINE TRACKER</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-6 lg:grid-cols-11">
            {PIPELINE.map((s, i) => (
              <div
                key={s}
                className={`rounded-2xl px-2 py-3 text-center text-[11px] font-bold ${
                  i <= stage ? 'bg-[#FF8A00] text-black' : 'border border-white/10'
                }`}
              >
                {s}
              </div>
            ))}
          </div>
        </article>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <article className="rounded-[24px] border border-white/10 bg-[#111]/90 p-5">
            <p className="font-mono2 text-[10px] text-[#FFE600]">SPEC FILTERS · WILL NOT MATCH WRONG KIT</p>
            <p className="mt-1 text-[12px] text-white/45">
              S01–S05 stored as tags. 4K60 does not match a 1080p30 contributor.
            </p>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {filters.length ? (
                filters.map((t) => (
                  <li
                    key={t.id}
                    className="rounded-full border border-[#FF8A00]/35 bg-[#FF8A00]/10 px-3 py-1 font-mono2 text-[10px] font-bold text-[#FF8A00]"
                  >
                    {t.label}
                  </li>
                ))
              ) : (
                <li className="text-[13px] text-white/40">Complete the spec sheet in MICA-B.</li>
              )}
            </ul>
            <ul className="mt-4 space-y-2">
              {matches.map(({ c, m }) => (
                <li key={c.code} className="rounded-2xl border border-white/10 px-3 py-3 text-[12px]">
                  <div className="flex justify-between gap-2">
                    <span className="font-bold">
                      {c.code} · {c.skills.profession || 'Contributor'} · L{c.level}
                    </span>
                    <span className={m.ok ? 'font-extrabold text-[#8FFF4A]' : 'text-white/40'}>
                      {m.ok ? 'MATCH' : 'NO MATCH'}
                    </span>
                  </div>
                  {m.missing.length ? (
                    <p className="mt-1 text-white/45">Missing: {m.missing.map((x) => x.label).join(' · ')}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          </article>

          <article className="rounded-[24px] border border-[#FFE600]/25 bg-[#111]/90 p-5">
            <p className="font-mono2 text-[10px] text-[#FFE600]">QA REVIEW · APPROVE / REJECT</p>
            <p className="mt-2 text-[13px] text-white/55">
              Demo queue. Buyer sees anonymised ID + level + QA — never name or face.
            </p>
            <ul className="mt-3 space-y-2">
              {(os04Videos.length
                ? os04Videos.map((row) => ({
                    id: row.contributorCode,
                    qa: row.qaScore ?? 0,
                    status: row.buyerDecision === 'Accepted' ? 'Pass' : row.status,
                    videoId: row.videoId,
                  }))
                : [
                    { id: 'MF-0001', qa: 94, status: 'Pass', videoId: 'demo' },
                    { id: 'clip-02', qa: 71, status: 'Reject · blur on tool', videoId: 'demo-2' },
                    { id: 'clip-03', qa: 88, status: 'Review', videoId: 'demo-3' },
                  ]
              ).map((row) => (
                <li key={row.videoId} className="flex items-center justify-between rounded-2xl border border-white/10 px-3 py-3 text-[12px]">
                  <span>
                    <span className="font-mono2 text-white/40">{row.id}</span>
                    <span className="ml-2 font-bold">{row.qa}/100</span>
                  </span>
                  <span className={row.status === 'Pass' ? 'text-[#8FFF4A]' : 'text-white/50'}>{row.status}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 font-mono2 text-[10px] text-white/40">DATASET LIBRARY</p>
            <div className="mt-2 rounded-2xl border border-white/10 px-3 py-3 text-[13px]">
              <p className="font-bold">{os04Briefs[0]?.taskName || view.demand.request.name || 'No pack yet'}</p>
              <p className="text-[12px] text-white/45">
                {os04Briefs[0]?.skill || view.demand.request.category || 'Category TBC'} · {view.legal.licence || 'Licence TBC'} ·{' '}
                {view.qa.deliveryFormat || 'MP4 + JSON'}
              </p>
              {os04Briefs.slice(1).map((b) => (
                <p key={b.id} className="mt-1 text-[12px] text-white/45">
                  {b.taskName} · {b.status}
                </p>
              ))}
            </div>
          </article>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          <Link
            to="/dataset-store/buyers/onboarding"
            className="rounded-full border border-white/15 px-5 py-3 text-[13px] font-bold"
          >
            ← MICA-B
          </Link>
          <Link
            to="/dataset-store/buyers/passport"
            className="rounded-full bg-[#FFE600] px-5 py-3 text-[13px] font-extrabold text-black"
          >
            Passport
          </Link>
          <Link to="/dataset-store/mica-b/admin" className="rounded-full border border-white/15 px-5 py-3 text-[13px] font-bold">
            Admin centre
          </Link>
          <Link to="/dataset-store/os04" className="rounded-full border border-white/15 px-5 py-3 text-[13px] font-bold">
            OS 04
          </Link>
        </div>
      </div>
    </PortalChrome>
  );
}
