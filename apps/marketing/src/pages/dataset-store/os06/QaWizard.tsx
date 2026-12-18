import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Bot,
  Check,
  ChevronRight,
  Clock,
  Eye,
  HelpCircle,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { QaReview } from '../../../lib/os06/schema';
import { fmt } from '../os05/captureCopy';
import DemoTakePlayer from '../shared/DemoTakePlayer';
import SaveProgressButton from '../shared/SaveProgressButton';
import { COPY, LANGS, LOGS, PROCESS_STEPS, SCORE_ROWS, type Lang } from './qaCopy';

export type WizardReview = QaReview & { playbackUrl?: string };

type Stage = 'permission' | 'processing' | 'scored' | 'gates' | 'wizard' | 'done';

type Props = {
  review: WizardReview;
  sources: string[];
  lang: Lang;
  busy: boolean;
  receivedFromCapture: boolean;
  onLang: (l: Lang) => void;
  onFixPrivacy: () => void;
  onSaveHuman: (input: {
    q1: string;
    q2: string;
    q3: string;
    checkPrivacy: boolean;
    checkSafety: boolean;
    checkBrief: boolean;
    notes: string;
  }) => Promise<void>;
  onDecision: (d: 'accepted' | 'rejected' | 'reshoot', reason: string) => Promise<void>;
};

function scaleLogs(duration: number) {
  const span = 167;
  return LOGS.map((l) => ({ ...l, t: Math.max(0.4, (l.t / span) * Math.max(duration, 8)) }));
}

export default function QaWizard({
  review,
  sources,
  lang,
  busy,
  receivedFromCapture,
  onLang,
  onFixPrivacy,
  onSaveHuman,
  onDecision,
}: Props) {
  const tr = COPY[lang];
  const [stage, setStage] = useState<Stage>('permission');
  const [permission, setPermission] = useState<null | 'yes' | 'no'>(null);
  const [playing, setPlaying] = useState(false);
  const [timecode, setTimecode] = useState(0);
  const [duration, setDuration] = useState(90);
  const [scoreCount, setScoreCount] = useState(0);
  const [privacyFixed, setPrivacyFixed] = useState(review.mandatoryGates.privacy.status !== 'Fail');
  const [privacyAction, setPrivacyAction] = useState('');
  const [wizardStep, setWizardStep] = useState(1);
  const [q1, setQ1] = useState('');
  const [q2, setQ2] = useState('');
  const [q3, setQ3] = useState('');
  const [checkPrivacy, setCheckPrivacy] = useState(false);
  const [checkSafety, setCheckSafety] = useState(false);
  const [checkBrief, setCheckBrief] = useState(false);
  const [humanNotes, setHumanNotes] = useState(review.humanQa.notes || '');
  const [helpOpen, setHelpOpen] = useState(false);
  const [decision, setDecision] = useState<'accepted' | 'rejected' | 'reshoot' | null>(
    review.buyerDecision.decision === 'Accepted'
      ? 'accepted'
      : review.buyerDecision.decision === 'Rejected'
        ? 'rejected'
        : review.buyerDecision.decision === 'Reshoot'
          ? 'reshoot'
          : null,
  );
  const [saveNote, setSaveNote] = useState('');
  const [err, setErr] = useState('');
  const scoredRef = useRef(false);

  useEffect(() => {
    setStage('permission');
    setPermission(null);
    setPlaying(false);
    setTimecode(0);
    setScoreCount(0);
    setPrivacyFixed(review.mandatoryGates.privacy.status !== 'Fail');
    setPrivacyAction('');
    setWizardStep(1);
    setDecision(
      review.buyerDecision.decision === 'Accepted'
        ? 'accepted'
        : review.buyerDecision.decision === 'Rejected'
          ? 'rejected'
          : review.buyerDecision.decision === 'Reshoot'
            ? 'reshoot'
            : null,
    );
    setHumanNotes(review.humanQa.notes || '');
    setSaveNote('');
    setErr('');
    scoredRef.current = false;
  }, [review.id]);

  const logs = useMemo(() => scaleLogs(duration), [duration]);
  const visibleLogs = logs.filter((l) => l.t <= timecode);
  const progress = duration ? Math.min(100, (timecode / duration) * 100) : 0;
  const currentProcess = PROCESS_STEPS[Math.min(PROCESS_STEPS.length - 1, Math.floor(progress / 17))];
  const gatesPass = privacyFixed ? 4 : 3;
  const total = review.autoQa.total || 95;
  const scores = SCORE_ROWS.map((r) => ({
    ...r,
    score: review.autoQa[r.key] ?? Math.round((r.max * total) / 100),
  }));

  const startProcessing = () => {
    setPermission('yes');
    setStage('processing');
    setPlaying(true);
    setTimecode(0);
    setScoreCount(0);
  };

  const finishProcessing = () => {
    if (scoredRef.current) return;
    scoredRef.current = true;
    setPlaying(false);
    setStage('scored');
    let n = 0;
    const iv = window.setInterval(() => {
      n += 1;
      setScoreCount(n);
      if (n >= SCORE_ROWS.length) {
        window.clearInterval(iv);
        window.setTimeout(() => setStage('gates'), 500);
      }
    }, 280);
  };

  const fixPrivacy = (label: string) => {
    setPrivacyFixed(true);
    setPrivacyAction(label);
    onFixPrivacy();
  };

  const saveHuman = async () => {
    setErr('');
    try {
      await onSaveHuman({ q1, q2, q3, checkPrivacy, checkSafety, checkBrief, notes: humanNotes });
      setSaveNote('Human review saved.');
      setWizardStep(3);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Could not save.');
    }
  };

  const choose = async (d: 'accepted' | 'rejected' | 'reshoot') => {
    if (d === 'accepted' && !privacyFixed) return;
    setErr('');
    try {
      await onDecision(d, humanNotes || q3 || `${d} from MICA QA wizard`);
      setDecision(d);
      setStage('done');
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Could not save decision.');
    }
  };

  const shownScores = scores.slice(0, Math.max(scoreCount, stage === 'scored' || stage === 'gates' || stage === 'wizard' || stage === 'done' ? 8 : 0));

  return (
    <div className="px-os06-wizard">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold tracking-[0.18em] text-white/60">OS 06 · QA WIZARD</p>
          <h2 className="font-head mt-1 text-2xl font-extrabold leading-tight [overflow-wrap:anywhere]">{review.taskName}</h2>
          <p className="mt-1 text-sm text-[#B9B0D6]">
            {review.videoId} · {review.contributorCode} · {review.meta.duration || fmt(duration)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {receivedFromCapture ? (
            <span className="rounded-full bg-[#8FFF4A] px-3 py-1 text-[11px] font-extrabold text-[#0b0b1e]">Received from Capture</span>
          ) : null}
          <div className="flex overflow-hidden rounded-full border border-white/12 bg-white/[0.04]" role="group" aria-label="Language">
            {LANGS.map((l) => (
              <button key={l.id} type="button" onClick={() => onLang(l.id)} className={`px-2.5 py-1.5 text-[11px] font-extrabold ${lang === l.id ? 'bg-[#8FFF4A] text-[#0b0b1e]' : 'text-white/60'}`}>
                {l.label}
              </button>
            ))}
          </div>
          <SaveProgressButton
            snapshot={{
              os: 'OS 06',
              stage,
              title: `${review.videoId} • QA ${stage}`,
              desc: `${review.taskName}. AutoQA + HumanQA in progress.`,
              videoId: review.videoId,
              taskName: review.taskName,
              contributorCode: review.contributorCode,
              href: '/dataset-store/os06',
            }}
          />
          <button type="button" onClick={() => setHelpOpen(true)} className="grid h-10 w-10 place-items-center rounded-full border border-white/15" aria-label="Help">
            <HelpCircle size={18} />
          </button>
        </div>
      </div>

      <p className="mt-2 text-sm text-[#B9B0D6]">One step at a time. MICA watches with you. Nothing is hidden.</p>

      <section className="mt-4">
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {['Capture', 'QA', 'Packaging', 'Delivery', 'Payment', 'Legal Proof'].map((s, i) => (
            <div
              key={s}
              className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-[13px] font-bold ${i === 1 ? 'border-[#8FFF4A] bg-[#8FFF4A] text-[#0b0b1e]' : i === 0 ? 'border-white/20 bg-white/10' : 'border-white/10 bg-white/[0.04] text-[#8E86AD]'}`}
            >
              <span className="grid h-5 w-5 place-items-center rounded-full bg-black/20 text-[11px]">{i === 0 ? '✓' : i + 1}</span>
              {s}
              {i === 1 ? ' — You are here' : ''}
              {i < 5 && <ChevronRight size={14} className="opacity-60" />}
            </div>
          ))}
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-black/40">
          <div
            className="h-full rounded-full bg-[#8FFF4A] transition-all"
            style={{
              width: stage === 'permission' ? '18%' : stage === 'processing' ? '42%' : stage === 'scored' || stage === 'gates' ? '62%' : stage === 'wizard' ? '82%' : '100%',
            }}
          />
        </div>
      </section>

      <section className="glass card mt-5 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#8FFF4A] text-[#0b0b1e]">
            <Bot size={24} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-head text-xl font-extrabold">MICA</h3>
              <span className="rounded-full border border-[#8FFF4A]/40 bg-[#8FFF4A]/10 px-2 py-0.5 text-[11px] font-extrabold text-[#8FFF4A]">BOT REVIEWER</span>
            </div>
            <p className="mt-1 text-[16px] font-semibold leading-snug [overflow-wrap:anywhere]">{tr.permissionTitle}</p>
          </div>
        </div>

        {permission === null && (
          <div className="mt-4 rounded-2xl border border-white/10 bg-[#0b0b1e]/50 p-4">
            <p className="text-sm leading-relaxed text-[#B9B0D6]">{tr.permissionBody}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button type="button" className="btn-lime px-4 py-3" onClick={startProcessing}>
                {tr.yes}
              </button>
              <button type="button" className="btn-ghost px-4 py-3" onClick={() => setPermission('no')}>
                {tr.no}
              </button>
            </div>
          </div>
        )}
        {permission === 'no' && (
          <div className="mt-4 space-y-3">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 font-semibold">{tr.waiting}</div>
            <button type="button" className="btn-lime px-4 py-3" onClick={startProcessing}>
              {tr.start}
            </button>
          </div>
        )}
        {permission === 'yes' && <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-4 font-semibold leading-relaxed">{tr.thanks}</div>}

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/12 bg-[#0b0b1e]/40 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-extrabold">
                <span className="pulse" />
                MICA — Bot Reviewer
              </span>
              <span className="text-[11px] font-extrabold text-[#8FFF4A]">{stage === 'processing' ? 'WATCHING...' : 'READY'}</span>
            </div>
            <div className="mt-3 font-head text-3xl font-bold tabular-nums">
              {fmt(timecode)} <span className="text-base text-[#8E86AD]">/ {fmt(duration)}</span>
            </div>
          </div>
          <div className="rounded-2xl border border-white/12 bg-[#0b0b1e]/40 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-extrabold">
                <Activity size={16} className="text-[#8FFF4A]" />
                System — AutoQA Engine
              </span>
              <span className="text-[11px] font-extrabold text-[#8FFF4A]">{stage === 'processing' ? 'PROCESSING...' : 'READY'}</span>
            </div>
            <div className="mt-3 font-head text-3xl font-bold tabular-nums">
              {fmt(timecode)} <span className="text-base text-[#8E86AD]">/ {fmt(duration)}</span>
            </div>
          </div>
        </div>

        {stage !== 'permission' && (
          <div className="mt-4">
            <DemoTakePlayer
              sources={sources}
              playing={playing}
              onPlayingChange={setPlaying}
              onTime={(t, d) => {
                setTimecode(t);
                if (d) setDuration(d);
              }}
              onEnded={() => {
                if (stage === 'processing') finishProcessing();
              }}
              label={`${review.videoId} · AI demo take`}
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-[#8FFF4A]">{stage === 'processing' ? currentProcess : timecode >= duration - 0.4 ? 'Processing complete' : 'Ready'}</p>
              {stage === 'processing' && (
                <button type="button" className="text-xs font-bold text-[#FFE600]" onClick={finishProcessing}>
                  Skip to AutoScore →
                </button>
              )}
            </div>
            <p className="text-xs text-[#8E86AD]">Reading video… {Math.round(progress)}%</p>
            <div className="mt-3 max-h-[140px] space-y-1.5 overflow-y-auto pr-1" aria-live="polite">
              {visibleLogs.length === 0 && <p className="text-xs text-[#8E86AD]">Log will appear here as the system watches.</p>}
              {[...visibleLogs]
                .reverse()
                .slice(0, 6)
                .map((l) => (
                  <div key={l.t + l.text} className="ticker flex gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-[13px]">
                    <span className="font-bold tabular-nums text-[#8FFF4A]">{fmt(l.t)}</span>
                    <span className="flex-1 [overflow-wrap:anywhere]">{l.text}</span>
                    {l.text.includes('Needs') ? <AlertTriangle size={16} className="shrink-0 text-[#FFE600]" /> : <Check size={16} className="shrink-0 text-[#8FFF4A]" />}
                  </div>
                ))}
            </div>
          </div>
        )}
      </section>

      {shownScores.length > 0 && (
        <section className="glass card mt-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-head text-xl font-extrabold">{tr.autoscore}</h3>
            <span className="rounded-full bg-[#8FFF4A] px-2.5 py-1 text-[11px] font-extrabold text-[#0b0b1e]">LIVE</span>
          </div>
          <p className="mt-1 text-sm text-[#B9B0D6]">Building as the system processes. Score is not the final decision.</p>
          <div className="mt-4 space-y-3">
            {shownScores.map((r) => (
              <div key={r.label} className="reveal">
                <div className="flex items-baseline justify-between gap-3">
                  <div>
                    <div className="text-sm font-extrabold">{r.label}</div>
                    <div className="text-xs text-[#8E86AD]">{r.desc}</div>
                  </div>
                  <div className="whitespace-nowrap text-base font-extrabold">
                    {r.score}
                    <span className="text-xs text-[#8E86AD]">/{r.max}</span>
                  </div>
                </div>
                <div className="bar mt-2">
                  <div style={{ width: `${(r.score / r.max) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
          {(stage === 'scored' || stage === 'gates' || stage === 'wizard' || stage === 'done') && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/12 bg-[#0b0b1e]/50 p-4">
              <div>
                <div className="text-[11px] font-extrabold text-[#8E86AD]">TOTAL</div>
                <div className="font-head text-4xl font-bold leading-none">
                  {total}
                  <span className="text-lg text-[#8E86AD]">/100</span>
                </div>
              </div>
              <span className="rounded-full border border-[#FFE600]/40 bg-[#FFE600]/15 px-4 py-2 text-sm font-extrabold text-[#FFE600]">Quality: {review.autoQa.verdict || 'PASS'} — gates still to check</span>
            </div>
          )}
        </section>
      )}

      {(stage === 'gates' || stage === 'wizard' || stage === 'done') && (
        <section className="mt-4">
          <div className="glass card flex items-start gap-3 p-4">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#8FFF4A] text-[#0b0b1e]">
              <Bot size={20} />
            </div>
            <p className="text-[15px] font-semibold leading-relaxed">{tr.gatesBot}</p>
          </div>
          <h3 className="font-head mt-5 text-2xl font-extrabold">{tr.gatesTitle}</h3>
          {!privacyFixed ? (
            <div className="mt-3 flex items-start gap-3 rounded-2xl border border-red-500/40 bg-red-500/15 p-4">
              <AlertTriangle className="mt-0.5 shrink-0 text-red-400" />
              <p className="font-extrabold">{tr.blocked}</p>
            </div>
          ) : (
            <div className="mt-3 flex items-start gap-3 rounded-2xl border border-[#8FFF4A]/30 bg-[#8FFF4A]/10 p-4">
              <Check className="mt-0.5 shrink-0 text-[#8FFF4A]" />
              <p className="font-extrabold">{tr.fixed}</p>
            </div>
          )}
          <div className="mt-4 grid gap-3">
            <div className={`glass card p-4 ${privacyFixed ? '' : 'ring-1 ring-red-500/50'}`}>
              <div className="flex justify-between gap-3">
                <h4 className="text-lg font-extrabold">Privacy</h4>
                <span className={`rounded-full px-3 py-1 text-[12px] font-extrabold ${privacyFixed ? 'bg-[#8FFF4A] text-[#0b0b1e]' : 'bg-red-600 text-white'}`}>{privacyFixed ? 'PASS ✓' : 'FAIL ⚠'}</span>
              </div>
              <p className="mt-1 text-sm text-[#B9B0D6]">
                {privacyFixed ? 'Bystander face is now marked cleared. Gate cleared.' : review.mandatoryGates.privacy.reason || 'Bystander face found. Must blur or re-film that part.'}
              </p>
              {!privacyFixed && (
                <div className="mt-4 grid gap-2 sm:grid-cols-3">
                  <button type="button" className="btn-lime px-3 py-3 text-sm" onClick={() => fixPrivacy('Blur that part')}>
                    Blur that part
                  </button>
                  <button type="button" className="btn-ghost px-3 py-3 text-sm" onClick={() => fixPrivacy('Re-film that part')}>
                    Re-film that part
                  </button>
                  <button
                    type="button"
                    className="btn-ghost px-3 py-3 text-sm"
                    onClick={() => {
                      setWizardStep(2);
                      setStage('wizard');
                    }}
                  >
                    Ask Human to check
                  </button>
                </div>
              )}
              {privacyFixed && privacyAction && <p className="mt-3 text-sm font-bold text-[#8FFF4A]">Fixed with: {privacyAction}</p>}
            </div>
            {[
              { t: 'Safety', d: review.mandatoryGates.safety.reason || 'No unsafe act found.' },
              { t: 'Integrity', d: review.mandatoryGates.integrity.reason || 'No staging found.' },
              { t: 'Commercial Permissions', d: review.mandatoryGates.commercialPermissions.reason || 'Permissions confirmed.' },
            ].map((g) => (
              <div key={g.t} className="glass card p-4">
                <div className="flex justify-between gap-3">
                  <h4 className="text-lg font-extrabold">{g.t}</h4>
                  <span className="rounded-full bg-[#8FFF4A] px-3 py-1 text-[12px] font-extrabold text-[#0b0b1e]">PASS ✓</span>
                </div>
                <p className="mt-1 text-sm text-[#B9B0D6]">{g.d}</p>
              </div>
            ))}
          </div>
          {stage === 'gates' && (
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="chip" onClick={() => fixPrivacy('Fix it now')}>
                {tr.fixNow}
              </button>
              <button
                type="button"
                className="chip"
                onClick={() => {
                  setWizardStep(2);
                  setStage('wizard');
                }}
              >
                {tr.sendHuman}
              </button>
              <button type="button" className="chip active" onClick={() => setStage('wizard')}>
                {tr.continue} →
              </button>
            </div>
          )}
        </section>
      )}

      {(stage === 'wizard' || stage === 'done') && (
        <section className="mt-5">
          <div className="flex flex-wrap items-center gap-2">
            {[1, 2, 3].map((n) => (
              <span key={n} className="flex items-center gap-2">
                <button type="button" onClick={() => setWizardStep(n)} className={`h-10 rounded-full px-4 text-sm font-extrabold ${wizardStep === n ? 'bg-[#8FFF4A] text-[#0b0b1e]' : 'border border-white/12 bg-white/5 text-[#B9B0D6]'}`}>
                  Step {n}
                </button>
                {n < 3 && <ChevronRight size={14} className="text-[#8E86AD]" />}
              </span>
            ))}
          </div>
          <div className="glass card mt-3 flex items-start gap-3 p-4">
            <Bot className="shrink-0 text-[#8FFF4A]" />
            <p className="font-semibold">{tr.questions}</p>
          </div>

          {wizardStep === 1 && (
            <div className="glass card mt-4 p-4 sm:p-5">
              <h3 className="font-head text-xl font-extrabold">Step 1 — Bot Q&A</h3>
              <div className="mt-5 space-y-5">
                <div>
                  <p className="font-bold">Was anyone else in this video who did NOT agree to be filmed?</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {['No', 'Yes — face in frame', 'Not sure'].map((o) => (
                      <button key={o} type="button" className={`chip ${q1 === o ? 'active' : ''}`} onClick={() => setQ1(o)}>
                        {o}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="font-bold">Did you follow the brief steps in order?</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {['Yes, all steps', 'Missed one'].map((o) => (
                      <button key={o} type="button" className={`chip ${q2 === o ? 'active' : ''}`} onClick={() => setQ2(o)}>
                        {o}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="font-bold" htmlFor="q3">
                    Is there anything you want the reviewer to know?
                  </label>
                  <textarea id="q3" value={q3} onChange={(e) => setQ3(e.target.value)} rows={3} placeholder="Tell the reviewer anything helpful…" className="mt-2" />
                </div>
              </div>
              <button type="button" className="btn-lime mt-5 w-full px-4 py-3" onClick={() => setWizardStep(2)}>
                Next — Human Review →
              </button>
            </div>
          )}

          {wizardStep === 2 && (
            <div className="glass card mt-4 p-4 sm:p-5">
              <h3 className="font-head text-xl font-extrabold">Step 2 — Human Manual Review</h3>
              <div className="mt-4 flex items-start gap-3 rounded-2xl border border-white/10 bg-[#0b0b1e]/40 p-4">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#FFE600] font-extrabold text-[#0b0b1e]">Q</div>
                <div>
                  <p className="font-extrabold">Reviewer QA-01 is now checking…</p>
                  <p className="text-sm text-[#B9B0D6]">A real person checks what the system cannot decide alone.</p>
                </div>
              </div>
              <div className="mt-4 space-y-2">
                {[
                  { v: checkPrivacy, s: setCheckPrivacy, l: 'Privacy checked' },
                  { v: checkSafety, s: setCheckSafety, l: 'Safety checked' },
                  { v: checkBrief, s: setCheckBrief, l: 'Brief matched' },
                ].map((c) => (
                  <label key={c.l} className="flex cursor-pointer items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
                    <input type="checkbox" checked={c.v} onChange={(e) => c.s(e.target.checked)} className="h-5 w-5 accent-[#8fff4a]" />
                    <span className="font-bold">{c.l}</span>
                    {c.v && <Check className="ml-auto text-[#8FFF4A]" />}
                  </label>
                ))}
              </div>
              <label className="mt-4 block font-bold" htmlFor="notes">
                What did you check?
              </label>
              <textarea id="notes" value={humanNotes} onChange={(e) => setHumanNotes(e.target.value)} rows={3} placeholder="Notes from the human reviewer…" className="mt-2" />
              <button type="button" className="btn-lime mt-4 w-full px-4 py-3" onClick={() => void saveHuman()} disabled={busy}>
                {busy ? 'Saving…' : tr.saveHuman}
              </button>
              {saveNote && <p className="mt-2 text-center text-sm font-bold text-[#8FFF4A]">{saveNote}</p>}
              {err && <p className="mt-2 text-center text-sm font-bold text-red-300">{err}</p>}
            </div>
          )}

          {wizardStep === 3 && (
            <div className="glass card mt-4 p-4 sm:p-5">
              <h3 className="font-head text-xl font-extrabold">Step 3 — Decision</h3>
              <div className="mt-4 space-y-2 rounded-2xl border border-white/10 bg-[#0b0b1e]/40 p-4 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-[#8E86AD]">AutoScore</span>
                  <b>
                    {total} / 100
                  </b>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#8E86AD]">Gates</span>
                  <b>
                    {gatesPass} Pass / {4 - gatesPass} Fail
                  </b>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#8E86AD]">Privacy</span>
                  <b className={privacyFixed ? 'text-[#8FFF4A]' : 'text-red-400'}>{privacyFixed ? 'Fixed — PASS' : 'Still FAIL'}</b>
                </div>
              </div>
              {!privacyFixed && <p className="mt-3 text-sm font-bold text-red-300">Accept is locked until Privacy is fixed.</p>}
              <div className="mt-5 grid gap-3">
                <button type="button" className="btn-lime px-4 py-3" disabled={!privacyFixed || busy} onClick={() => void choose('accepted')}>
                  {tr.accept}
                </button>
                <button type="button" className="rounded-2xl bg-red-600 px-4 py-3 font-extrabold text-white" disabled={busy} onClick={() => void choose('rejected')}>
                  {tr.reject}
                </button>
                <Link to={`/dataset-store/os05?task=${encodeURIComponent(review.taskId)}`} className="btn-ghost px-4 py-3 text-center" onClick={() => void choose('reshoot')}>
                  {tr.reshoot}
                </Link>
              </div>
              {err && <p className="mt-3 text-sm font-bold text-red-300">{err}</p>}
            </div>
          )}
        </section>
      )}

      {stage === 'done' && decision && (
        <section className="glass card mt-5 p-6 text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#8FFF4A] text-[#0b0b1e]">
            <Sparkles size={28} />
          </div>
          <h3 className="font-head mt-4 text-2xl font-extrabold leading-tight">
            {decision === 'accepted' ? 'Accepted — sent to Packaging → OS 07' : decision === 'rejected' ? 'Rejected — not sent forward' : 'Reshoot — sent back to OS 05'}
          </h3>
          <p className="mt-2 text-sm text-[#B9B0D6]">
            {review.videoId} · AutoScore {total} · Gates {gatesPass}/4 Pass. Eligible credits only — never guaranteed.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {decision === 'accepted' ? (
              <Link to={`/dataset-store/os07?id=pkg-handoff&video=${encodeURIComponent(review.videoId)}`} className="btn-lime px-5 py-3">
                Open Packaging — MICA received your take
              </Link>
            ) : decision === 'reshoot' ? (
              <Link to={`/dataset-store/os05?task=${encodeURIComponent(review.taskId)}`} className="btn-lime px-5 py-3">
                Open Capture
              </Link>
            ) : null}
            <button
              type="button"
              className="btn-ghost px-5 py-3"
              onClick={() => {
                setStage('permission');
                setPermission(null);
                setDecision(null);
              }}
            >
              Review again
            </button>
          </div>
        </section>
      )}

      <p className="mt-6 flex flex-wrap gap-3 text-xs text-[#8E86AD]">
        <span className="flex items-center gap-1">
          <ShieldCheck size={14} /> Original is never changed
        </span>
        <span className="flex items-center gap-1">
          <Eye size={14} /> You see everything live
        </span>
        <span className="flex items-center gap-1">
          <Clock size={14} /> {fmt(duration)}
        </span>
      </p>

      {helpOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Help">
          <div className="flex min-h-full items-center justify-center">
            <div className="w-full max-w-[560px] rounded-3xl bg-[#F6F3FF] p-6 text-[#0b0b1e]">
              <div className="flex items-start justify-between gap-3">
                <div className="flex gap-3">
                  <span className="grid h-12 w-12 place-items-center rounded-full bg-[#8FFF4A] font-black">M</span>
                  <div>
                    <h2 className="font-head text-2xl font-extrabold">{tr.helpTitle}</h2>
                    <ol className="mt-3 list-decimal space-y-2 pl-5 text-[15px]">
                      <li>Give MICA permission to analyse.</li>
                      <li>Watch the playable take with MICA and the system.</li>
                      <li>Check AutoScore, then fix any failed gate.</li>
                      <li>Answer 3 questions, then a human checks.</li>
                      <li>Choose Accept, Reject, or Reshoot.</li>
                    </ol>
                  </div>
                </div>
                <button type="button" onClick={() => setHelpOpen(false)} className="grid h-10 w-10 place-items-center rounded-full border border-black/15" aria-label="Close help">
                  <X />
                </button>
              </div>
              <button type="button" className="btn-lime mt-5 w-full py-3" onClick={() => setHelpOpen(false)}>
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
