import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Mic, Send } from 'lucide-react';
import PortalChrome from '../portal/PortalChrome';
import { loadPortalSession } from '../portal/session';
import { adultFromDob } from '../../../lib/mica/extract';
import { nextTurn, type ScriptTurn } from '../../../lib/mica/script';
import { hydrateMe, loadMe, saveMe, startMe } from '../../../lib/mica/store';
import { readSessionCookie } from '../../../lib/production/session';
import { scoreReadiness } from '../../../lib/mica/readiness';
import { inspectDevice } from '../../../lib/mica/device';
import { PHASES, type ChatMessage, type ContributorMemory } from '../../../lib/mica/types';
import {
  AcademyPanel,
  ConsentPanel,
  KycPanel,
  PaymentPanel,
  PracticalPanel,
  QuizPanel,
} from './MicaModes';

function uid() {
  return crypto.randomUUID();
}

function speakable(turn: ScriptTurn, mem: ContributorMemory) {
  return typeof turn.mica === 'function' ? turn.mica(mem) : turn.mica;
}

function Typing() {
  return (
    <div className="mica-bubble flex items-center gap-2 rounded-2xl rounded-tl-md border border-white/10 bg-[#111]/90 px-4 py-3">
      <span className="mica-dot" />
      <span className="mica-dot" />
      <span className="mica-dot" />
      <span className="text-[11px] text-white/40">MICA is typing…</span>
    </div>
  );
}

export default function MicaOnboardingPage() {
  const navigate = useNavigate();
  const [mem, setMem] = useState<ContributorMemory | null>(null);
  const [doneIds, setDoneIds] = useState<string[]>([]);
  const [turn, setTurn] = useState<ScriptTurn | null>(null);
  const [typed, setTyped] = useState('');
  const [thinking, setThinking] = useState(true);
  const [draft, setDraft] = useState('');
  const [blocked, setBlocked] = useState<string | null>(null);
  const [multi, setMulti] = useState<string[]>([]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const session = loadPortalSession();
      const existing = loadMe();
      const code = new URLSearchParams(window.location.search).get('user') || readSessionCookie()?.code || '';
      const remote = existing ? null : await hydrateMe(code);
      const started =
        existing ||
        remote ||
        startMe({
          identity: {
            email: session?.email,
            displayName: session?.name,
            firstName: session?.name?.split(' ')[0],
          },
        });
      if (cancelled) return;
      setMem(started);
      const ids = started.conversation.filter((m) => m.role === 'system').map((m) => m.text);
      const restored = ids.filter((id) => id.startsWith('turn:'));
      setDoneIds(restored.map((id) => id.slice(5)));
      void inspectDevice().then((auto) => {
        if (cancelled) return;
        const next = saveMe({ ...started, equipment: { ...started.equipment, auto: { ...started.equipment.auto, ...auto } } });
        setMem(next);
      });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!mem) return;
    const next = nextTurn(mem, doneIds);
    setTurn(next || null);
    if (!next) {
      setThinking(false);
      setTyped('');
      return;
    }
    const text = speakable(next, mem);
    const already = mem.conversation.some((c) => c.role === 'mica' && c.text === text);
    if (already) {
      setTyped(text);
      setThinking(false);
      return;
    }
    setThinking(true);
    setTyped('');
    const wait = 700 + Math.round(Math.random() * 700);
    let tick = 0;
    const t = window.setTimeout(() => {
      setThinking(false);
      let i = 0;
      tick = window.setInterval(() => {
        i += 1;
        setTyped(text.slice(0, i));
        if (i >= text.length) window.clearInterval(tick);
      }, 12);
    }, wait);
    return () => {
      window.clearTimeout(t);
      window.clearInterval(tick);
    };
  }, [mem?.id, doneIds.join('|')]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [typed, thinking, mem?.conversation.length]);

  if (!mem) return null;

  const ready = scoreReadiness(mem);
  const phase = turn?.phase || mem.phase;
  const pct = Math.round(((phase - 1) / 10) * 100 + (doneIds.length % 3) * 2);

  const commit = (next: ContributorMemory, turnId: string, userText: string, reaction?: string) => {
    const micaText = turn ? speakable(turn, mem) : '';
    const saved =
      turn?.savedRows && turn.savedTitle
        ? { title: turn.savedTitle, rows: turn.savedRows(next).map(([k, v]) => ({ k, v })) }
        : undefined;
    const conversation: ChatMessage[] = [
      ...next.conversation,
      ...(micaText && !next.conversation.some((c) => c.text === micaText)
        ? [{ id: uid(), role: 'mica' as const, text: micaText, at: new Date().toISOString(), reaction, saved }]
        : []),
      { id: uid(), role: 'user', text: userText, at: new Date().toISOString() },
      { id: uid(), role: 'system', text: `turn:${turnId}`, at: new Date().toISOString() },
    ];
    const withPhase: ContributorMemory = {
      ...next,
      phase: turn?.phase || next.phase,
      conversation,
    };
    const savedMem = saveMe(withPhase);
    setMem(savedMem);
    setDoneIds((d) => [...d, turnId]);
    setDraft('');
    setMulti([]);
  };

  const answer = (raw: string) => {
    if (!turn) return;
    if (turn.id === 'dob') {
      const adult = adultFromDob(raw);
      if (adult === false) {
        setBlocked('MICA only onboards adults 18+. This Exchange capture path is closed for this date of birth.');
        return;
      }
      const next = turn.apply?.(raw, mem) || mem;
      next.identity.adult = true;
      commit(next, turn.id, raw, 'Age gate passed.');
      return;
    }
    const next = turn.apply?.(raw, mem) || mem;
    const reaction = typeof turn.reaction === 'function' ? turn.reaction(next) : turn.reaction;
    commit(next, turn.id, raw, reaction);
    if (turn.input === 'done') navigate('/dataset-store/contributors/uprm');
  };

  const listen = () => {
    const w = window as unknown as { webkitSpeechRecognition?: new () => { lang: string; start: () => void; onresult: ((e: { results: { 0: { 0: { transcript: string } } } }) => void) | null } };
    const SR = w.webkitSpeechRecognition;
    if (!SR) {
      setDraft((d) => d || 'Voice is not available in this browser — type instead.');
      return;
    }
    const rec = new SR();
    rec.lang = 'en-GB';
    rec.onresult = (e) => {
      setDraft(e.results[0][0].transcript);
    };
    rec.start();
  };

  const special =
    turn &&
    ['kyc', 'consent', 'academy', 'quiz', 'practical', 'payment'].includes(turn.input);

  return (
    <PortalChrome>
      <div className="relative z-[1] mx-auto max-w-[1180px] px-4 py-8 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono2 text-[11px] font-bold tracking-[0.16em] text-[#FFE500]">
              AI COMPANION · NOT A FORM
            </p>
            <h1 className="font-display mt-1 text-[clamp(32px,6vw,56px)] font-black tracking-[-0.05em]">
              MICA
            </h1>
          </div>
          <Link to="/dataset-store/portal" className="inline-flex items-center gap-1 text-[12px] text-white/50">
            <ArrowLeft className="h-3.5 w-3.5" /> All doors
          </Link>
        </div>
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full bg-gradient-to-r from-[#8FFF4A] via-[#00E5C0] to-[#FFE500]"
            style={{ width: `${Math.min(100, pct)}%` }}
          />
        </div>
      <div className={`mt-8 grid gap-6 ${phase >= 2 ? 'lg:grid-cols-[240px_minmax(0,1fr)]' : ''}`}>
        {phase >= 2 ? (
        <aside>
          <p className="font-mono2 text-[11px] font-bold tracking-[0.16em] text-[#8FFF4A]">MICA · ARRIVED STEPS</p>
          <p className="mt-2 text-[12px] text-white/40">
            Intelligence before production. Guidance during. Validated data after.
          </p>
          <ol className="mt-4 space-y-1.5">
            {PHASES.filter((p) => p.id <= phase).map((p) => (
              <li
                key={p.id}
                className={`mica-bubble rounded-2xl border px-3 py-2 text-[12px] ${
                  p.id === phase ? 'border-transparent bg-[#FFE500] text-black' : 'border-white/10 text-white/60'
                }`}
              >
                <span className="font-mono2 text-[10px]">{String(p.id).padStart(2, '0')}</span> {p.t}
                <span className="mt-0.5 block text-[10px] opacity-60">{p.mins}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4 font-mono2 text-[11px] text-white/40">
            Readiness {ready.total}% · {ready.status}
          </p>
          <div className="mt-3 flex flex-col gap-2 text-[12px]">
            <Link to="/dataset-store/contributors/passport" className="text-[#8FFF4A]">
              Digital Passport →
            </Link>
            <Link to="/dataset-store/contributors/uprm" className="text-white/70">
              UPRM preview →
            </Link>
            <Link to="/dataset-store/mica/admin" className="text-white/45">
              Admin queue →
            </Link>
          </div>
        </aside>
        ) : null}

        <section>
          <div className="space-y-4">
            {mem.conversation
              .filter((c) => c.role !== 'system')
              .map((c) =>
                c.role === 'user' ? (
                  <div key={c.id} className="mica-bubble ml-auto max-w-[85%] rounded-2xl rounded-tr-md bg-[#FFE500] px-4 py-3 text-[14px] text-black">
                    {c.text}
                  </div>
                ) : (
                  <div key={c.id} className="flex items-start gap-3">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#8FFF4A] to-[#00E5C0] text-[12px] font-black text-black">
                      M
                    </div>
                    <div className="max-w-[90%] rounded-2xl rounded-tl-md border border-white/10 bg-[#111]/90 px-4 py-3 backdrop-blur-md">
                      <p className="text-[10px] uppercase tracking-[0.16em] text-white/40">MICA</p>
                      <p className="mt-1 text-[14px] leading-relaxed text-white/90">{c.text}</p>
                      {c.reaction ? (
                        <p className="mt-2 inline-flex rounded-full bg-[#8FFF4A]/15 px-2 py-1 text-[11px] font-semibold text-[#8FFF4A]">
                          {c.reaction}
                        </p>
                      ) : null}
                      {c.saved ? (
                        <div className="mt-3 rounded-2xl border border-white/10 bg-black/40 p-3">
                          <p className="font-mono2 text-[10px] text-[#FFE500]">HERE’S WHAT I SAVED — CORRECT?</p>
                          <ul className="mt-2 space-y-1 text-[12px]">
                            {c.saved.rows.map((r) => (
                              <li key={r.k}>
                                <span className="text-white/40">{r.k} · </span>
                                {r.v}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  </div>
                ),
              )}

            {turn && typed ? (
              <div className="flex items-start gap-3">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#8FFF4A] to-[#00E5C0] text-[12px] font-black text-black">
                  M
                </div>
                <div className="max-w-[90%] rounded-2xl rounded-tl-md border border-white/10 bg-[#111]/90 px-4 py-3">
                  <p className="text-[10px] uppercase tracking-[0.16em] text-white/40">Why we ask</p>
                  <p className="mt-1 text-[13px] text-white/55">{turn.why}</p>
                  <p className="mt-2 text-[15px] leading-relaxed">
                    {typed}
                    {typed.length < speakable(turn, mem).length ? <span className="text-[#8FFF4A]">▍</span> : null}
                  </p>
                </div>
              </div>
            ) : thinking ? (
              <div className="flex items-start gap-3">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#FFE500] text-[12px] font-black text-black">
                  M
                </div>
                <Typing />
              </div>
            ) : null}

            {blocked ? (
              <div className="rounded-[24px] border border-rose-400/40 bg-rose-500/10 p-5 text-[14px]">{blocked}</div>
            ) : null}

            {turn && !thinking && typed === speakable(turn, mem) && !blocked ? (
              <div className="rounded-[24px] border border-white/10 bg-[#111]/90 p-4 backdrop-blur-md">
                {turn.input === 'kyc' ? (
                  <KycPanel onPass={(r) => answer(r)} />
                ) : turn.input === 'consent' ? (
                  <ConsentPanel
                    mem={mem}
                    onSave={(next) => {
                      setMem(saveMe(next));
                      answer(`${next.consents.items.filter((i) => i.accepted).length} consents`);
                    }}
                  />
                ) : turn.input === 'academy' ? (
                  <AcademyPanel
                    mem={mem}
                    onSave={(next) => {
                      const done = Object.values(next.quality.modules).filter((m) => m.done).length;
                      setMem(saveMe(next));
                      if (done >= 6) answer('Academy 6/6');
                    }}
                  />
                ) : turn.input === 'quiz' ? (
                  <QuizPanel
                    mem={mem}
                    onSave={(next) => {
                      setMem(saveMe(next));
                      answer(`Quiz ${next.quality.knowledge.correct}/8`);
                    }}
                  />
                ) : turn.input === 'practical' ? (
                  <PracticalPanel
                    mem={mem}
                    onPatch={(next) => setMem(saveMe(next))}
                    onComplete={(next) => answer(`Practical ${next.quality.practical.total ?? 0}`)}
                  />
                ) : turn.input === 'payment' ? (
                  <PaymentPanel mem={mem} onSave={(raw) => answer(raw)} />
                ) : turn.input === 'done' ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="rounded-full bg-[#8FFF4A] px-5 py-3 text-[13px] font-extrabold text-black"
                      onClick={() => answer('Open UPRM')}
                    >
                      Open Contributor UPRM →
                    </button>
                    <Link
                      to="/dataset-store/contributors/passport"
                      className="rounded-full border border-white/15 px-5 py-3 text-[13px] font-bold"
                    >
                      Digital Passport
                    </Link>
                  </div>
                ) : turn.input === 'choice' || turn.input === 'yesno' ? (
                  <div className="flex flex-wrap gap-2">
                    {(typeof turn.options === 'function' ? turn.options(mem) : turn.options || []).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => answer(opt)}
                        className="rounded-full bg-[#FFE500] px-4 py-2.5 text-[13px] font-extrabold text-black"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                ) : turn.input === 'multi' ? (
                  <div>
                    <div className="flex flex-wrap gap-2">
                      {(typeof turn.options === 'function' ? turn.options(mem) : turn.options || []).map((opt) => {
                        const on = multi.includes(opt);
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setMulti((m) => (on ? m.filter((x) => x !== opt) : [...m, opt]))}
                            className={`rounded-full px-3 py-2 text-[12px] font-bold ${
                              on ? 'bg-[#8FFF4A] text-black' : 'border border-white/15'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      className="mt-3 rounded-full bg-[#FFE500] px-5 py-3 text-[13px] font-extrabold text-black"
                      onClick={() => answer(multi.join('|'))}
                    >
                      Save categories
                    </button>
                  </div>
                ) : (
                  <form
                    className="flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!draft.trim() && turn.input !== 'date') return;
                      answer(draft.trim());
                    }}
                  >
                    {turn.input === 'date' ? (
                      <input
                        type="date"
                        required
                        className="min-h-12 flex-1 rounded-2xl border border-white/10 bg-black/40 px-3"
                        onChange={(e) => setDraft(e.target.value)}
                      />
                    ) : (
                      <input
                        className="min-h-12 flex-1 rounded-2xl border border-white/10 bg-black/40 px-3 text-[15px]"
                        type={turn.input === 'email' ? 'email' : turn.input === 'tel' ? 'tel' : 'text'}
                        placeholder={turn.placeholder || 'Answer in your own words'}
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        required={turn.input === 'email'}
                      />
                    )}
                    <button
                      type="button"
                      className="grid h-12 w-12 place-items-center rounded-2xl border border-white/15"
                      onClick={listen}
                      aria-label="Speak"
                    >
                      <Mic className="h-4 w-4" />
                    </button>
                    <button
                      type="submit"
                      className="grid h-12 w-12 place-items-center rounded-2xl bg-[#8FFF4A] text-black"
                      aria-label="Send"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </form>
                )}
                {turn.savedRows && !special ? (
                  <p className="mt-3 text-[11px] text-white/35">
                    I’ll extract structured fields and show a card to correct. Back is edit-the-card, not a form wizard.
                  </p>
                ) : null}
              </div>
            ) : null}
            <div ref={endRef} />
          </div>
        </section>
      </div>
      </div>
    </PortalChrome>
  );
}
