import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PortalChrome from '../portal/PortalChrome';
import { loadMe } from '../../../lib/mica/store';
import { getPipeline } from '../../../lib/os04/db';
import type { PipelineVideo } from '../../../lib/os04/schema';
import { buildTodos, scoreReadiness } from '../../../lib/mica/readiness';
import { emptyMemory, LEVEL_LABEL } from '../../../lib/mica/types';
import { buildExampleBrief, matchTasks } from '../../../lib/mica/matching';
import { BuyerBriefCard, TaskUnlockLoop } from './MicaBuyerBridge';

const MONTHS = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const BARS = [12, 18, 22, 28, 24, 31];

export default function MicaUprmPage() {
  const mem = loadMe();
  const r = mem ? scoreReadiness(mem) : null;
  const [os04Mine, setOs04Mine] = useState<PipelineVideo[]>([]);
  useEffect(() => {
    const code = mem?.code;
    void getPipeline()
      .then((rows) => setOs04Mine(code ? rows.filter((v) => v.contributorCode === code) : []))
      .catch(() => {});
  }, [mem?.code]);
  const name = mem?.identity.displayName || mem?.identity.firstName || 'Contributor';
  const view = mem || emptyMemory();
  const todos = mem ? buildTodos(mem) : [];
  const tasks = matchTasks(view);
  const brief = buildExampleBrief(view);

  return (
    <PortalChrome>
      <div className="relative z-[1] mx-auto max-w-[1180px] px-4 py-10 lg:px-8">
        <p className="font-mono2 text-[11px] font-bold tracking-[0.16em] text-[#8FFF4A]">
          CONTRIBUTOR UPRM · VIEW ON MEMORY · NOT A SECOND SYSTEM
        </p>
        <h1 className="font-display mt-2 text-[clamp(32px,6vw,56px)] font-black tracking-[-0.05em]">
          Welcome back, {name}.
        </h1>
        <p className="mt-2 max-w-2xl text-[14px] text-white/50">
          Illustrative lifecycle numbers below are overlapping, not independent. Eligible hours only
          credit when a licence clears — with your say-so.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-4">
          {[
            ['Readiness', `${r?.total ?? 0}%`],
            ['Level', mem ? LEVEL_LABEL[mem.level] : 'L0'],
            ['Approved hours', '— until licensed'],
            ['Eligible wallet', '£0 until a sale'],
          ].map(([k, v]) => (
            <div key={k} className="rounded-[24px] border border-white/10 bg-[#111]/90 p-5">
              <p className="font-mono2 text-[10px] text-white/40">{k}</p>
              <p className="font-display mt-1 text-[22px] font-black">{v}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <article className="rounded-[24px] border border-white/10 bg-[#111]/90 p-5">
            <p className="font-mono2 text-[10px] text-[#FFE500]">READINESS BARS · /100</p>
            {[
              ['Identity', r?.identity],
              ['Competency', r?.competency],
              ['Equipment', r?.equipment],
              ['Environment', r?.environment],
              ['MICA knowledge', r?.knowledge],
              ['Practical QA', r?.practical],
            ].map(([k, v]) => (
              <div key={String(k)} className="mt-3">
                <div className="flex justify-between text-[12px]">
                  <span>{k}</span>
                  <span className="font-mono2 text-white/40">{v ?? 0}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-gradient-to-r from-[#8FFF4A] to-[#FFE500]"
                    style={{ width: `${v ?? 0}%` }}
                  />
                </div>
              </div>
            ))}
            <p className="mt-4 text-[12px] text-white/45">{r?.status}. Thresholds are illustrative until the pilot validates them.</p>
          </article>

          <article className="rounded-[24px] border border-white/10 bg-[#111]/90 p-5">
            <p className="font-mono2 text-[10px] text-[#8FFF4A]">INTELLIGENT TO-DO · GAP DETECTION</p>
            <ul className="mt-3 space-y-2">
              {([
                ...os04Mine
                  .filter((v) => v.reshootTodo || v.buyerDecision === 'Reshoot')
                  .map((v) => ({
                    id: v.videoId,
                    title: v.reshootTodo || `Reshoot - ${v.rejectReason}`,
                    reason: v.status === 'Capturing' ? 'Capturing' : v.status,
                    priority: 'now' as const,
                    system: 'OS 04',
                    unlocks: v.taskName,
                  })),
                ...(todos.length
                  ? todos
                  : [
                      {
                        id: 'ok',
                        title: 'No blocking gaps on this draft',
                        reason: 'Keep recording eligible hours only',
                        priority: 'later' as const,
                        system: 'UPRM',
                        unlocks: 'Matched example tasks stay unlocked while these filters remain live',
                      },
                    ]),
              ] as { id: string; title: string; reason: string; priority: 'now' | 'soon' | 'later'; system: string; unlocks?: string }[]
              ).map((t) => (
                <li key={t.id} className="rounded-2xl border border-white/10 px-3 py-3">
                  <p className="text-[13px] font-bold">{t.title}</p>
                  <p className="text-[12px] text-white/45">
                    {t.reason} · {t.system} · {t.priority}
                  </p>
                  {t.unlocks ? (
                    <p className="mt-1 text-[12px] font-semibold text-[#FFE500]">{t.unlocks}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          </article>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <TaskUnlockLoop matches={tasks} />
          {brief ? <BuyerBriefCard brief={brief} /> : null}
        </div>

        <article className="mt-4 rounded-[24px] border border-white/10 bg-[#111]/90 p-5">
          <p className="font-mono2 text-[10px] text-[#FFE500]">PRODUCTION JOURNEY</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-5">
            {['Goal confirmed', 'Environment ready', 'Recording', 'Quality validation', 'Dataset packaging'].map(
              (s, i) => (
                <div key={s} className={`rounded-2xl px-3 py-4 text-[13px] font-bold ${i === 0 ? 'bg-[#FFE500] text-black' : 'border border-white/10'}`}>
                  {s}
                </div>
              ),
            )}
          </div>
        </article>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <article className="rounded-[24px] border border-white/10 bg-[#111]/90 p-5">
            <p className="font-mono2 text-[10px] text-white/40">CONTENT INTELLIGENCE · ILLUSTRATIVE OVERLAP</p>
            <div className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
              {[
                ['Recorded', '148.5h'],
                ['Processed', '140.2h'],
                ['Approved', '132.8h'],
                ['Offered', '110h'],
                ['Monetised', '86.5h'],
                ['Not a forecast', 'lifecycle demo'],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-black/30 px-3 py-3">
                  <p className="text-[11px] text-white/40">{k}</p>
                  <p className="font-bold">{v}</p>
                </div>
              ))}
            </div>
          </article>
          <article className="rounded-[24px] border border-white/10 bg-[#111]/90 p-5">
            <p className="font-mono2 text-[10px] text-white/40">MONTHLY ELIGIBLE CREDITS · DEMO SHAPE</p>
            <div className="mt-6 flex h-32 items-end gap-2">
              {BARS.map((h, i) => (
                <div key={MONTHS[i]} className="flex-1">
                  <div
                    className="rounded-t-lg bg-gradient-to-t from-[#8FFF4A] to-[#FFE500]"
                    style={{ height: `${h * 3}px` }}
                  />
                  <p className="mt-1 text-center font-mono2 text-[10px] text-white/40">{MONTHS[i]}</p>
                </div>
              ))}
            </div>
          </article>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          <Link
            to="/dataset-store/contributors/onboarding"
            className="rounded-full border border-white/15 px-5 py-3 text-[13px] font-bold"
          >
            ← MICA
          </Link>
          <Link
            to="/dataset-store/contributors/passport"
            className="rounded-full bg-[#FFE500] px-5 py-3 text-[13px] font-extrabold text-black"
          >
            Passport
          </Link>
          <Link to="/dataset-store/mica/admin" className="rounded-full border border-white/15 px-5 py-3 text-[13px] font-bold">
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
