import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Camera,
  Check,
  ChevronDown,
  CircleHelp,
  Clock3,
  Hand,
  Lock,
  Mic,
  Pause,
  Play,
  ShieldCheck,
  Square,
  Wrench,
} from 'lucide-react';
import { DEMO_PLAYLIST } from '../../../lib/os05/captureHandoff';
import DemoTakePlayer from '../shared/DemoTakePlayer';
import SaveProgressButton from '../shared/SaveProgressButton';
import {
  CAMERA_CHECKS,
  COPY,
  DURATION_CHIPS,
  LANGS,
  LIGHT_CHIPS,
  LOCATIONS,
  MOUNT_CHIPS,
  Q_TEXT,
  TOOL_CHIPS,
  fmt,
  timelineFor,
  type Lang,
} from './captureCopy';

export type WizardBrief = {
  id: string;
  task: string;
  skill: string;
  mount: string;
  pay: number;
  deadline: string;
  place: string;
  steps: string[];
  mustShow: string[];
  mustNot: string[];
  contributor: string;
};

export type Answers = {
  permission: 'yes' | 'no' | '';
  task: string;
  location: string;
  mount: string;
  expected: string;
  expected_minutes: string;
  steps: string[];
  tools: string[];
  lightingSound: string[];
};

type Stage = 'chat' | 'qa' | 'wizard';
type Msg = { id: number; from: 'bot' | 'user'; text: string };

type Props = {
  brief: WizardBrief;
  lang: Lang;
  busy: boolean;
  onLang: (l: Lang) => void;
  onSaveNote: (stepIndex: number, note: string) => void;
  onSend: (payload: {
    blob: Blob | null;
    answers: Answers;
    filmedSeconds: number;
    trimStart: number;
    trimEnd: number;
    checksPass: boolean;
    videoUrl: string | null;
    playlist: string[];
    source: 'demo' | 'camera' | 'file';
  }) => Promise<void>;
  onAnother: () => void;
};

function defaultAnswers(brief: WizardBrief): Answers {
  return {
    permission: '',
    task: brief.task,
    location: '',
    mount: brief.mount.includes('Chest') ? 'Chest-mount' : brief.mount,
    expected: '',
    expected_minutes: '',
    steps: [...brief.steps],
    tools: [...brief.mustShow],
    lightingSound: [],
  };
}

export default function CaptureWizard({ brief, lang, busy, onLang, onSaveNote, onSend, onAnother }: Props) {
  const t = COPY[lang];
  const [stage, setStage] = useState<Stage>('chat');
  const [answers, setAnswers] = useState<Answers>(() => defaultAnswers(brief));
  const [chatStep, setChatStep] = useState(0);
  const [messages, setMessages] = useState<Msg[]>([
    { id: 1, from: 'bot', text: t.micaHi },
    { id: 2, from: 'bot', text: Q_TEXT[0] },
  ]);
  const [input, setInput] = useState('');
  const [awaitingTask, setAwaitingTask] = useState(false);
  const [stepDraft, setStepDraft] = useState<string[]>(brief.steps);
  const [stepInput, setStepInput] = useState('');
  const [toolsDraft, setToolsDraft] = useState<string[]>(brief.mustShow);
  const [lightDraft, setLightDraft] = useState<string[]>([]);
  const [timelineConfirm, setTimelineConfirm] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [localFile, setLocalFile] = useState<File | null>(null);
  const msgId = useRef(3);

  const [step, setStep] = useState(1);
  const [filmStep, setFilmStep] = useState(1);
  const [checked, setChecked] = useState<boolean[]>([false, false, false, false]);
  const [showHow, setShowHow] = useState(false);
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [filmed, setFilmed] = useState(0);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(20);
  const [note, setNote] = useState('');
  const [savedNotes, setSavedNotes] = useState<string[]>([]);
  const [noteMsg, setNoteMsg] = useState('');
  const [sent, setSent] = useState(false);
  const [apiMsg, setApiMsg] = useState('');
  const [helpOpen, setHelpOpen] = useState(false);
  const [whereOpen, setWhereOpen] = useState(false);
  const [notOpen, setNotOpen] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [camReady, setCamReady] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [usedDemo, setUsedDemo] = useState(false);
  const [demoPlaying, setDemoPlaying] = useState(false);
  const [demoSeconds, setDemoSeconds] = useState(0);
  const timerRef = useRef<number | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    setAnswers(defaultAnswers(brief));
    setStepDraft(brief.steps);
    setToolsDraft(brief.mustShow);
    setStage('chat');
    setChatStep(0);
    setSent(false);
    setStep(1);
    setFilmStep(1);
    setChecked([false, false, false, false]);
    setFilmed(0);
    setLocalFile(null);
    setUsedDemo(false);
    setDemoPlaying(false);
    setMessages([
      { id: 1, from: 'bot', text: COPY[lang].micaHi },
      { id: 2, from: 'bot', text: Q_TEXT[0] },
    ]);
    msgId.current = 3;
    setSaveMsg('');
  }, [brief.id]);

  useEffect(() => {
    if (recording && !paused) {
      timerRef.current = window.setInterval(() => setElapsed((v) => v + 1), 1000);
    }
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [recording, paused]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const tools = useMemo(() => {
    const extra = brief.mustShow.filter((x) => !TOOL_CHIPS.includes(x));
    return [...TOOL_CHIPS, ...extra];
  }, [brief.mustShow]);

  const filmSteps = (answers.steps.length ? answers.steps : brief.steps).map((title, i) => ({
    n: i + 1,
    title,
    line: 'Show your hands + tools',
  }));
  const timeline = timelineFor(answers.steps.length ? answers.steps : brief.steps);
  const allChecked = checked.every(Boolean);
  const shownProgress = step === 1 ? 20 : step === 2 ? 40 : step === 3 ? 60 : step === 4 ? 80 : 100;
  const stepTitles = [t.s1title, t.s2title, t.s3title, t.s4title, t.s5title];
  const botText = step === 1 ? t.bot1 : step === 2 ? t.bot2 : step === 3 ? t.bot3 : step === 4 ? t.bot4 : t.bot5;
  const lightWarn = answers.lightingSound.includes('Light dark');
  const soundWarn = answers.lightingSound.includes('Noisy');

  function persist(next: Answers, nextStage: Stage, nextChat: number) {
    setSaveMsg('Your answers stay on this screen until you Send.');
    try {
      sessionStorage.setItem(
        `mf-os05-intake-${brief.id}`,
        JSON.stringify({ answers: next, stage: nextStage, chatStep: nextChat }),
      );
    } catch {
      /* private mode */
    }
  }

  const push = (from: 'bot' | 'user', text: string) => {
    const id = msgId.current++;
    setMessages((p) => [...p, { id, from, text }]);
  };

  const goChat = (nextStep: number, nextAnswers: Answers, botLines: string[], nextStage: Stage = 'chat') => {
    setAnswers(nextAnswers);
    setChatStep(nextStep);
    setStage(nextStage);
    botLines.forEach((l) => push('bot', l));
    persist(nextAnswers, nextStage, nextStep);
  };

  const choose = (label: string) => {
    push('user', label);
    if (chatStep === 0) {
      const next = { ...answers, permission: label.startsWith('Yes') ? ('yes' as const) : ('no' as const) };
      const reply = label.startsWith('Yes') ? 'Thank you. I now have permission to guide you.' : 'OK, I will only watch and help if you ask.';
      goChat(1, next, [reply, Q_TEXT[1]]);
    } else if (chatStep === 1) {
      if (label.startsWith('Yes')) {
        const next = { ...answers, task: brief.task };
        goChat(2, next, [`Got it — ${brief.task}.`, Q_TEXT[2]]);
      } else {
        setAwaitingTask(true);
        push('bot', 'Tell me your task below — type it and press Send.');
      }
    } else if (chatStep === 2) {
      const next = { ...answers, location: label };
      goChat(3, next, [`Filming at: ${label}.`, Q_TEXT[3]]);
    } else if (chatStep === 3) {
      const next = { ...answers, mount: label };
      goChat(4, next, [`Mount: ${label}.`, Q_TEXT[4]]);
    } else if (chatStep === 4) {
      const mins = label === '3-5 min' ? '4' : label === '5-10 min' ? '7' : label === '10-15 min' ? '12' : '18';
      const next = { ...answers, expected: label, expected_minutes: mins };
      setStepDraft(next.steps);
      goChat(5, next, [`Expected time: ${label}. I will plan around that.`, Q_TEXT[5]]);
    } else if (chatStep === 5 && timelineConfirm) {
      if (label.startsWith('Yes')) {
        setToolsDraft(answers.tools);
        setTimelineConfirm(false);
        goChat(6, answers, ['Timeline locked in. Thank you.', Q_TEXT[6]]);
      } else {
        setTimelineConfirm(false);
        push('bot', 'OK, change it below. Tap steps to keep or remove, add your own, then Continue.');
      }
    }
  };

  const sendText = () => {
    const v = input.trim();
    if (!v) return;
    setInput('');
    push('user', v);
    if (awaitingTask && chatStep === 1) {
      setAwaitingTask(false);
      const next = { ...answers, task: v };
      goChat(2, next, [`Got it — ${v}.`, Q_TEXT[2]]);
      return;
    }
    if (chatStep === 2) {
      const next = { ...answers, location: v };
      goChat(3, next, [`Filming at: ${v}.`, Q_TEXT[3]]);
      return;
    }
    if (chatStep === 5 && !timelineConfirm) {
      if (!stepDraft.includes(v)) setStepDraft((p) => [...p, v]);
      push('bot', `Added step: ${v}.`);
      return;
    }
    if (chatStep === 6) {
      if (!toolsDraft.includes(v)) setToolsDraft((p) => [...p, v]);
      push('bot', `Added tool: ${v}.`);
      return;
    }
    push('bot', 'Thanks — I noted that. Tap a chip to continue.');
  };

  const continueSteps = () => {
    const next = { ...answers, steps: stepDraft.length ? stepDraft : brief.steps };
    setAnswers(next);
    setTimelineConfirm(true);
    const tl = timelineFor(next.steps)
      .map((x) => `${x.time} ${x.title}`)
      .join(', ');
    push('bot', `So your timeline is: ${tl} — Is that right?`);
    persist(next, 'chat', 5);
  };

  const continueTools = () => {
    const next = { ...answers, tools: toolsDraft };
    setLightDraft(next.lightingSound);
    goChat(7, next, [toolsDraft.length ? `Tools: ${toolsDraft.join(', ')}.` : 'No tools listed yet.', Q_TEXT[7]]);
  };

  const continueLight = () => {
    const next = { ...answers, lightingSound: lightDraft };
    let tip = '';
    if (lightDraft.includes('Light dark')) tip = ' Tip for dark light: move near a window or bright light, and keep the light behind the phone.';
    if (lightDraft.includes('Noisy')) tip += ' Tip for noise: speak close to the phone and pause when machines are loud.';
    goChat(8, next, [`${tip || 'Light and sound noted.'} ${Q_TEXT[8]}`, 'Or film fresh in the wizard — I already know your plan, so I will guide you.']);
  };

  const continueUpload = () => goChat(9, answers, ['Your plan is ready to check. See the summary below.']);
  const startQA = () => {
    setStage('qa');
    persist(answers, 'qa', 9);
  };
  const launchWizard = () => {
    setStage('wizard');
    setStep(1);
    persist(answers, 'wizard', 9);
  };

  const goNext = () => {
    if (step === 2 && !allChecked) return;
    if (step < 5) setStep(step + 1);
  };
  const goBack = () => {
    if (step > 1) setStep(step - 1);
  };

  async function ensureCamera() {
    if (streamRef.current) return streamRef.current;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError('Camera is not available in this browser. Use the timer to practise this step.');
      return null;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: true,
      });
      streamRef.current = stream;
      setCamReady(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setCamError(null);
      return stream;
    } catch {
      setCamError('Camera permission was not granted. Use the timer to practise this step.');
      return null;
    }
  }

  const toggleRec = async () => {
    if (!recording) {
      const stream = await ensureCamera();
      chunksRef.current = [];
      if (stream && typeof MediaRecorder !== 'undefined') {
        const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
          ? 'video/webm;codecs=vp9,opus'
          : MediaRecorder.isTypeSupported('video/webm')
            ? 'video/webm'
            : '';
        const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        rec.ondataavailable = (e) => {
          if (e.data.size) chunksRef.current.push(e.data);
        };
        rec.onstop = () => {
          const nextBlob = new Blob(chunksRef.current, { type: rec.mimeType || 'video/webm' });
          if (previewUrl) URL.revokeObjectURL(previewUrl);
          const url = URL.createObjectURL(nextBlob);
          setPreviewUrl(url);
          setBlob(nextBlob);
        };
        rec.start(250);
        recorderRef.current = rec;
      }
      setRecording(true);
      setPaused(false);
      setElapsed(0);
      return;
    }
    if (!paused) {
      recorderRef.current?.pause();
      setPaused(true);
    } else {
      recorderRef.current?.resume();
      setPaused(false);
    }
  };

  const stopRec = () => {
    if (elapsed > 0) setFilmed((f) => f + elapsed);
    try {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop();
    } catch {
      /* already stopped */
    }
    setRecording(false);
    setPaused(false);
    setElapsed(0);
  };

  const saveNote = () => {
    if (!note.trim()) return;
    setSavedNotes((p) => [...p, note.trim()]);
    onSaveNote(filmStep - 1, note.trim());
    setNoteMsg(t.saved);
    setNote('');
  };

  const sendVideo = async () => {
    setApiMsg('');
    try {
      await onSend({
        blob: usedDemo ? null : blob || localFile,
        answers,
        filmedSeconds: Math.max(filmed, elapsed, demoSeconds),
        trimStart,
        trimEnd,
        checksPass: allChecked || usedDemo,
        videoUrl: usedDemo ? DEMO_PLAYLIST[0] : null,
        playlist: usedDemo ? [...DEMO_PLAYLIST] : [],
        source: usedDemo ? 'demo' : localFile ? 'file' : 'camera',
      });
      setSent(true);
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    } catch (e: unknown) {
      setApiMsg(e instanceof Error ? e.message : 'Could not send. Try again.');
    }
  };

  const resetAll = () => {
    setSent(false);
    setStep(1);
    setFilmStep(1);
    setChecked([false, false, false, false]);
    setFilmed(0);
    setNote('');
    setNoteMsg('');
    setApiMsg('');
  };

  const qaItems = [
    { label: 'Task clear', ok: !!answers.task, warn: false, note: answers.task },
    {
      label: `Timeline has ${answers.steps.length} steps`,
      ok: answers.steps.length >= 2,
      warn: false,
      note: timeline.map((x) => `${x.time} ${x.title}`).join(' • '),
    },
    { label: 'Mount chosen', ok: !!answers.mount, warn: false, note: answers.mount || 'Not chosen yet' },
    {
      label: 'Light OK',
      ok: !lightWarn,
      warn: lightWarn,
      note: lightWarn ? 'Tip: move near a window or bright light' : 'Light good',
    },
    {
      label: 'Sound OK',
      ok: !soundWarn,
      warn: soundWarn,
      note: soundWarn ? 'Tip: speak close to the phone' : 'Quiet / clear',
    },
    {
      label: 'File attached',
      ok: !!localFile || !!blob,
      warn: false,
      note: localFile ? localFile.name : blob ? 'Camera take ready' : 'None yet — film in the wizard, or attach a file',
    },
    {
      label: 'Permission granted',
      ok: answers.permission === 'yes',
      warn: false,
      note: answers.permission === 'yes' ? 'Guided YES' : answers.permission === 'no' ? 'Guided NO — help only if asked' : 'Not answered yet',
    },
  ];

  const summaryCard = (
    <div className="wizard-script rounded-2xl p-4 text-left">
      <p className="font-extrabold">PRE-RECORDING SUMMARY</p>
      <dl className="mt-3 space-y-2 text-[15px]">
        <div className="flex justify-between gap-3">
          <dt>Task</dt>
          <dd className="text-right font-bold [overflow-wrap:anywhere]">{answers.task}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Location</dt>
          <dd className="font-bold">{answers.location || '—'}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Mount</dt>
          <dd className="font-bold">{answers.mount || '—'}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Expected minutes</dt>
          <dd className="font-bold">{answers.expected || '—'}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Permission</dt>
          <dd className="font-bold">Guided {answers.permission === 'yes' ? 'YES' : answers.permission === 'no' ? 'NO' : '—'}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Tools</dt>
          <dd className="text-right font-bold [overflow-wrap:anywhere]">{answers.tools.join(', ') || '—'}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Lighting / Sound</dt>
          <dd className="text-right font-bold">{answers.lightingSound.join(', ') || '—'}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Attached file</dt>
          <dd className="text-right font-bold">{localFile?.name || (blob ? 'Camera take' : 'None yet')}</dd>
        </div>
      </dl>
      <p className="mt-3 font-extrabold">Action Timeline</p>
      <ol className="mt-2 space-y-1">
        {timeline.map((x) => (
          <li key={x.time + x.title} className="flex gap-3">
            <span className="font-black tabular-nums">{x.time}</span>
            <span className="[overflow-wrap:anywhere]">{x.title}</span>
          </li>
        ))}
      </ol>
    </div>
  );

  return (
    <div className="px-os05-wizard">
      <section className="glass card overflow-hidden p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#8FFF4A] px-3 py-1 text-[12px] font-extrabold text-[#0b0b1e]">
              {brief.id} · {brief.skill}
            </span>
            <Wrench className="text-[#8FFF4A]" size={18} />
            <span className="rounded-full border border-white/12 px-2 py-1 text-[12px] text-[#B9B0D6]">{brief.contributor}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex overflow-hidden rounded-full border border-white/12 bg-white/[0.04]" role="group" aria-label="Language">
              {LANGS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => onLang(l.id)}
                  className={`px-3 py-1.5 text-[12px] font-bold ${lang === l.id ? 'bg-[#8FFF4A] text-[#0b0b1e]' : 'text-white/70'}`}
                >
                  {l.label}
                </button>
              ))}
            </div>
            <SaveProgressButton
              snapshot={{
                os: 'OS 05',
                stage: stage === 'wizard' ? `film-${filmStep}` : stage,
                title: `${brief.id} • Capture ${stage === 'wizard' ? `film ${filmStep}` : stage}`,
                desc: `${brief.task} — ${brief.place}. ${brief.mount}.`,
                videoId: brief.id,
                taskName: brief.task,
                contributorCode: brief.contributor,
                href: '/dataset-store/os05',
              }}
            />
            <button type="button" onClick={() => setHelpOpen(true)} className="btn-ghost flex min-h-[40px] items-center gap-2 px-4 text-sm">
              <CircleHelp size={16} /> {t.help}
            </button>
          </div>
        </div>
        <h2 className="font-head mt-3 text-[clamp(1.4rem,3vw,2rem)] font-extrabold leading-tight [overflow-wrap:anywhere]">{brief.task}</h2>
        <p className="mt-1 text-sm text-[#B9B0D6]">{brief.place}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="rounded-xl bg-[#0b0b1e]/60 px-3 py-2 text-sm font-bold text-[#8FFF4A]">{t.youMake(brief.pay)}</span>
          <span className="flex items-center gap-2 rounded-xl bg-[#0b0b1e]/60 px-3 py-2 text-sm">
            <Clock3 size={16} /> {t.deadline(brief.deadline)}
          </span>
        </div>
      </section>

      {stage !== 'wizard' && (
        <div className="mt-4 flex items-center gap-3 rounded-[20px] border border-[#FFE600]/40 bg-[#FFE600]/12 px-4 py-3">
          <Lock size={20} className="shrink-0 text-[#FFE600]" />
          <p className="text-sm font-extrabold">{t.locked}</p>
        </div>
      )}

      {stage === 'chat' && (
        <section className="glass card mt-4 overflow-hidden">
          <div className="flex items-start gap-3 border-b border-white/10 p-4">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#8FFF4A] text-lg font-black text-[#0b0b1e]">M</div>
            <div>
              <p className="text-[12px] font-bold text-[#8E86AD]">MICA · pre-recording</p>
              <p className="mt-1 text-[17px] font-semibold leading-snug">{t.micaHi}</p>
              <p className="mt-1 text-sm text-[#B9B0D6]">
                {chatStep + 1} of 10 · {saveMsg}
              </p>
            </div>
          </div>

          <div className="space-y-3 p-4">
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.from === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[88%] rounded-2xl px-4 py-3 text-[16px] leading-snug [overflow-wrap:anywhere] ${m.from === 'user' ? 'bg-[#8FFF4A] font-bold text-[#0b0b1e]' : 'wizard-script'}`}>
                  {m.text}
                </div>
              </div>
            ))}

            {chatStep === 5 && !timelineConfirm && (
              <div className="wizard-script rounded-2xl p-4">
                <p className="font-extrabold">Your steps — tap to keep or remove</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {brief.steps.concat(stepDraft.filter((s) => !brief.steps.includes(s))).map((s) => {
                    const on = stepDraft.includes(s);
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setStepDraft((p) => (on ? p.filter((x) => x !== s) : [...p, s]))}
                        aria-pressed={on}
                        className={`rounded-full border-2 px-4 py-2 text-sm font-bold ${on ? 'border-[#0b0b1e] bg-[#0b0b1e] text-white' : 'border-black/15 bg-white line-through opacity-60'}`}
                      >
                        {s} {on ? '✓' : '✕'}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <input value={stepInput} onChange={(e) => setStepInput(e.target.value)} placeholder="Add your own step" className="min-w-0 flex-1" />
                  <button
                    type="button"
                    onClick={() => {
                      if (stepInput.trim() && !stepDraft.includes(stepInput.trim())) setStepDraft((p) => [...p, stepInput.trim()]);
                      setStepInput('');
                    }}
                    className="rounded-xl bg-[#0b0b1e] px-5 py-3 font-extrabold text-white"
                  >
                    Add step
                  </button>
                </div>
                <button type="button" onClick={continueSteps} className="btn-lime mt-3 w-full px-5 py-3">
                  Continue with these steps →
                </button>
                <ol className="mt-3 space-y-1 text-sm">
                  {timelineFor(stepDraft.length ? stepDraft : brief.steps).map((x) => (
                    <li key={x.title} className="flex gap-3">
                      <span className="font-black">{x.time}</span>
                      <span className="[overflow-wrap:anywhere]">{x.title}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {chatStep === 6 && (
              <div className="wizard-script rounded-2xl p-4">
                <p className="font-extrabold">Tap all tools you will use</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {tools.map((x) => {
                    const on = toolsDraft.includes(x);
                    return (
                      <button
                        key={x}
                        type="button"
                        onClick={() => setToolsDraft((p) => (on ? p.filter((v) => v !== x) : [...p, x]))}
                        aria-pressed={on}
                        className={`rounded-full border-2 px-4 py-2 text-sm font-bold ${on ? 'border-[#0b0b1e] bg-[#0b0b1e] text-white' : 'border-black/15 bg-white'}`}
                      >
                        {x} {on ? '✓' : ''}
                      </button>
                    );
                  })}
                </div>
                <button type="button" onClick={continueTools} className="btn-lime mt-3 w-full px-5 py-3">
                  Continue →
                </button>
              </div>
            )}

            {chatStep === 7 && (
              <div className="wizard-script rounded-2xl p-4">
                <p className="font-extrabold">Tap one for light and one for sound</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {LIGHT_CHIPS.map((x) => {
                    const on = lightDraft.includes(x);
                    return (
                      <button
                        key={x}
                        type="button"
                        onClick={() => setLightDraft((p) => (on ? p.filter((v) => v !== x) : [...p, x]))}
                        aria-pressed={on}
                        className={`rounded-full border-2 px-4 py-2 text-sm font-bold ${on ? 'border-[#0b0b1e] bg-[#0b0b1e] text-white' : 'border-black/15 bg-white'}`}
                      >
                        {x} {on ? '✓' : ''}
                      </button>
                    );
                  })}
                </div>
                {(lightDraft.includes('Light dark') || lightDraft.includes('Noisy')) && (
                  <p className="mt-3 rounded-xl bg-[#FFE600]/30 px-3 py-2 text-sm font-bold">
                    Tip: {lightDraft.includes('Light dark') ? 'Move near a window or bright light. ' : ''}
                    {lightDraft.includes('Noisy') ? 'Speak close to the phone.' : ''}
                  </p>
                )}
                <button type="button" onClick={continueLight} className="btn-lime mt-3 w-full px-5 py-3">
                  Continue →
                </button>
              </div>
            )}

            {chatStep === 8 && (
              <div className="wizard-script rounded-2xl p-4">
                <p className="text-xl font-extrabold">Already filmed it? Attach it here</p>
                <p className="mt-2 text-sm">The file stays on this device until you Send. Nothing is posted until then.</p>
                <label className="mt-3 block rounded-xl border border-dashed border-black/20 bg-white/70 px-4 py-3 text-sm font-bold">
                  <input
                    type="file"
                    accept="video/*,.mp4,.mov,.webm"
                    className="text-xs"
                    onChange={(e) => setLocalFile(e.target.files?.[0] || null)}
                  />
                  {localFile ? <span className="mt-1 block text-[#0b0b1e]">{localFile.name}</span> : <span className="mt-1 block text-black/50">Choose a video file</span>}
                </label>
                <p className="mt-3 text-sm">Or film fresh in the wizard — I already know your plan, so I will guide you.</p>
                <button type="button" onClick={continueUpload} className="btn-lime mt-3 w-full px-5 py-3">
                  Continue to summary →
                </button>
              </div>
            )}

            {chatStep === 9 && (
              <div>
                {summaryCard}
                <button type="button" onClick={startQA} className="btn-lime mt-3 w-full px-5 py-4 text-lg">
                  Yes, start Bot QA →
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChatStep(5);
                    setTimelineConfirm(false);
                  }}
                  className="btn-ghost mt-2 w-full px-5 py-3"
                >
                  Change my plan
                </button>
              </div>
            )}
          </div>

          <div className="px-4 pb-3">
            {chatStep === 0 && (
              <div className="flex flex-wrap gap-2">
                {['Yes, guide me', 'No, I will do it alone'].map((c) => (
                  <button key={c} type="button" onClick={() => choose(c)} className="rounded-full bg-[#8FFF4A] px-5 py-3 text-[15px] font-extrabold text-[#0b0b1e]">
                    {c}
                  </button>
                ))}
              </div>
            )}
            {chatStep === 1 && !awaitingTask && (
              <div className="flex flex-wrap gap-2">
                {['Yes, that one', 'Different task'].map((c) => (
                  <button key={c} type="button" onClick={() => choose(c)} className="rounded-full bg-[#8FFF4A] px-5 py-3 text-[15px] font-extrabold text-[#0b0b1e]">
                    {c}
                  </button>
                ))}
              </div>
            )}
            {chatStep === 2 && (
              <div className="flex flex-wrap gap-2">
                {LOCATIONS.map((c) => (
                  <button key={c} type="button" onClick={() => choose(c)} className="rounded-full bg-[#8FFF4A] px-4 py-3 text-sm font-extrabold text-[#0b0b1e]">
                    {c}
                  </button>
                ))}
              </div>
            )}
            {chatStep === 3 && (
              <div className="flex flex-wrap gap-2">
                {MOUNT_CHIPS.map((c) => (
                  <button key={c} type="button" onClick={() => choose(c)} className="rounded-full bg-[#8FFF4A] px-4 py-3 text-sm font-extrabold text-[#0b0b1e]">
                    {c}
                  </button>
                ))}
              </div>
            )}
            {chatStep === 4 && (
              <div className="flex flex-wrap gap-2">
                {DURATION_CHIPS.map((c) => (
                  <button key={c} type="button" onClick={() => choose(c)} className="rounded-full bg-[#8FFF4A] px-4 py-3 text-sm font-extrabold text-[#0b0b1e]">
                    {c}
                  </button>
                ))}
              </div>
            )}
            {chatStep === 5 && timelineConfirm && (
              <div className="flex flex-wrap gap-2">
                {['Yes, correct', 'Change it'].map((c) => (
                  <button key={c} type="button" onClick={() => choose(c)} className="rounded-full bg-[#8FFF4A] px-5 py-3 text-[15px] font-extrabold text-[#0b0b1e]">
                    {c}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-white/10 p-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendText();
              }}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={chatStep === 1 && awaitingTask ? 'Type your task…' : chatStep === 2 ? 'Type where you are filming…' : 'Type your answer…'}
                className="min-w-0 flex-1"
              />
              <button type="submit" className="btn-lime px-6 py-3">
                Send
              </button>
            </form>
          </div>

          <div className="border-t border-white/10 p-4">
            <div className="flex items-center gap-2 font-extrabold">
              <Lock size={16} /> Production Wizard locked
            </div>
            <p className="mt-1 text-sm text-[#B9B0D6]">{t.lockedBody}</p>
            <ol className="mt-3 space-y-1 opacity-70">
              {stepTitles.map((label, i) => (
                <li key={label} className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2">
                  <span className="grid h-8 w-8 place-items-center rounded-full border border-white/15 text-sm font-bold">{i + 1}</span>
                  <span className="text-sm">{label}</span>
                  <Lock size={14} className="ml-auto" />
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {stage === 'qa' && (
        <section className="glass card mt-4 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#8FFF4A] text-lg font-black text-[#0b0b1e]">M</div>
            <div>
              <p className="text-[12px] font-bold text-[#8E86AD]">MICA · Bot QA</p>
              <p className="text-[17px] font-semibold">Before we film, let me check your plan.</p>
            </div>
          </div>
          <div className="mt-4 space-y-2">
            {qaItems.map((item) => (
              <div key={item.label} className="wizard-script rounded-2xl p-4">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-extrabold">{item.label}</p>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-extrabold ${item.ok ? 'bg-[#8FFF4A] text-[#0b0b1e]' : item.warn ? 'bg-[#FFE600] text-[#0b0b1e]' : 'bg-black/10'}`}>
                    {item.ok ? '✓ Pass' : item.warn ? '⚠ Tip' : '—'}
                  </span>
                </div>
                <p className="mt-1 text-sm [overflow-wrap:anywhere]">{item.note}</p>
              </div>
            ))}
          </div>
          {(lightWarn || soundWarn) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {lightWarn && (
                <button
                  type="button"
                  onClick={() => {
                    const next = { ...answers, lightingSound: [...answers.lightingSound.filter((x) => x !== 'Light dark'), 'Light good'] };
                    setAnswers(next);
                    setLightDraft(next.lightingSound);
                  }}
                  className="rounded-full bg-[#FFE600] px-5 py-3 font-extrabold text-[#0b0b1e]"
                >
                  Fix light tip
                </button>
              )}
              {soundWarn && (
                <button
                  type="button"
                  onClick={() => {
                    const next = { ...answers, lightingSound: [...answers.lightingSound.filter((x) => x !== 'Noisy'), 'Quiet'] };
                    setAnswers(next);
                    setLightDraft(next.lightingSound);
                  }}
                  className="rounded-full bg-[#FFE600] px-5 py-3 font-extrabold text-[#0b0b1e]"
                >
                  Fix sound tip
                </button>
              )}
            </div>
          )}
          <div className="wizard-script mt-4 rounded-2xl p-4">
            <p className="text-[16px] leading-snug">
              I now know: you will film {answers.expected || 'a few'} minutes, {answers.steps.length} actions, starting with {answers.steps[0] || brief.steps[0]}. I will remind you at each step and help edit after. Ready?
            </p>
          </div>
          {summaryCard}
          <button type="button" onClick={launchWizard} className="btn-lime mt-4 w-full px-5 py-4 text-lg">
            Launch Production Wizard →
          </button>
          <button type="button" onClick={() => setStage('chat')} className="btn-ghost mt-2 w-full px-5 py-3">
            Back to chat
          </button>
        </section>
      )}

      {stage === 'wizard' && (
        <div className="mt-4 grid gap-4 lg:grid-cols-[300px_1fr] lg:items-start">
          <aside className="space-y-4 lg:sticky lg:top-4">
            <section className="glass card overflow-hidden">
              <div className="border-b border-white/10 p-4">
                <p className="flex items-center gap-2 font-extrabold text-[#8FFF4A]">
                  <BadgeCheck size={18} /> Unlocked — MICA knows your plan
                </p>
                <p className="mt-2 text-sm text-[#B9B0D6]">
                  {answers.expected || '—'}, {answers.steps.length} actions, {answers.mount || '—'}, {answers.location || '—'}
                </p>
              </div>
              <div className="p-4">
                <div className="flex items-center justify-between">
                  <p className="font-bold">{t.stepOf(step)}</p>
                  <span className="font-extrabold text-[#8FFF4A]">{shownProgress}%</span>
                </div>
                <div className="mt-2 h-3 overflow-hidden rounded-full bg-black/40">
                  <div className="h-full rounded-full bg-[#8FFF4A] transition-all" style={{ width: `${shownProgress}%` }} />
                </div>
                <ol className="mt-5 space-y-1">
                  {stepTitles.map((label, i) => {
                    const n = i + 1;
                    const done = n < step;
                    const active = n === step;
                    return (
                      <li key={label}>
                        <button
                          type="button"
                          onClick={() => setStep(n)}
                          className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left ${active ? 'bg-[#8FFF4A] font-extrabold text-[#0b0b1e]' : 'hover:bg-white/5'}`}
                        >
                          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-extrabold ${done ? 'bg-[#8FFF4A] text-[#0b0b1e]' : active ? 'bg-[#0b0b1e] text-white' : 'border border-white/15'}`}>
                            {done ? <Check size={16} /> : n}
                          </span>
                          <span className="text-sm">{label}</span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
                <div className="mt-4 rounded-xl bg-[#0b0b1e]/50 p-3 text-sm">
                  <p className="font-extrabold text-[#8FFF4A]">Your Action Timeline</p>
                  <ol className="mt-2 space-y-1">
                    {timeline.map((x) => (
                      <li key={x.title} className="flex gap-2">
                        <span className="font-bold">{x.time}</span>
                        <span className="[overflow-wrap:anywhere]">{x.title}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </section>
            <section className="glass card overflow-hidden">
              <button type="button" onClick={() => setWhereOpen((v) => !v)} aria-expanded={whereOpen} className="flex w-full items-center justify-between gap-2 p-4 text-left font-extrabold">
                {t.where}
                <ChevronDown className={`transition ${whereOpen ? 'rotate-180' : ''}`} />
              </button>
              {whereOpen && (
                <div className="border-t border-white/10 p-4 text-sm">
                  <ul className="space-y-2">
                    <li>✅ Accepted</li>
                    <li className="rounded-lg bg-[#8FFF4A] px-2 py-1 font-bold text-[#0b0b1e]">● Filming — You are here</li>
                    <li>○ Checking</li>
                    <li>○ Sent</li>
                  </ul>
                  <p className="mt-3 flex gap-2 text-[#B9B0D6]">
                    <ShieldCheck className="shrink-0 text-[#8FFF4A]" size={18} /> {t.whereBody}
                  </p>
                </div>
              )}
            </section>
            <section className="glass card overflow-hidden">
              <button type="button" onClick={() => setNotOpen((v) => !v)} aria-expanded={notOpen} className="flex w-full items-center justify-between gap-2 p-4 text-left font-extrabold">
                {t.notFilm}
                <ChevronDown className={`transition ${notOpen ? 'rotate-180' : ''}`} />
              </button>
              {notOpen && (
                <div className="border-t border-white/10 p-4">
                  <ul className="space-y-2 text-sm">
                    {brief.mustNot.map((x) => (
                      <li key={x}>🚫 {x}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          </aside>

          <section className="min-w-0">
            <div className="glass card flex items-start gap-3 p-4">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#8FFF4A] text-lg font-black text-[#0b0b1e]">M</div>
              <div>
                <p className="text-[12px] font-bold text-[#8E86AD]">MICA · {t.stepOf(step)}</p>
                <p className="mt-1 text-[16px] font-semibold leading-snug">{botText}</p>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-center gap-2" aria-label="Progress">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setStep(n)}
                  aria-label={`Go to step ${n}`}
                  className={`h-3 rounded-full transition-all ${n === step ? 'w-10 bg-[#8FFF4A]' : n < step ? 'w-3 bg-[#8FFF4A]/60' : 'w-3 bg-white/20'}`}
                />
              ))}
            </div>
            <div className="wizard-script mt-4 rounded-[24px] p-4 sm:p-6">
              {!sent ? (
                <>
                  <p className="text-[12px] font-extrabold tracking-[0.14em] text-[#6B21A8]">STEP {step} OF 5</p>
                  <h3 className="font-head mt-1 text-[28px] font-extrabold leading-tight sm:text-[32px]">
                    {stepTitles[step - 1]}
                    {step === 2 && <span className="ml-2 text-base font-bold text-black/50">· {t.s2sub}</span>}
                  </h3>
                  {step === 1 && (
                    <div className="mt-5 grid gap-3 sm:grid-cols-2">
                      {filmSteps.map((s) => (
                        <article key={s.n} className="rounded-2xl border-2 border-[#0b0b1e] bg-white p-4">
                          <div className="flex items-center gap-3">
                            <span className="grid h-12 w-12 place-items-center rounded-full bg-[#0b0b1e] text-xl font-black text-white">{s.n}</span>
                            <Camera size={26} />
                          </div>
                          <h4 className="mt-3 text-lg font-extrabold [overflow-wrap:anywhere]">{s.title}</h4>
                          <p className="mt-1 text-sm">{s.line}</p>
                          <p className="mt-2 text-xs font-bold text-black/50">Start at {timeline[s.n - 1]?.time || '00:00'}</p>
                        </article>
                      ))}
                      <button type="button" onClick={goNext} className="btn-lime mt-2 w-full px-5 py-4 text-lg sm:col-span-2">
                        {t.understand}
                      </button>
                    </div>
                  )}
                  {step === 2 && (
                    <div className="mt-5">
                      <div className="grid gap-3">
                        {CAMERA_CHECKS.map((c, i) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setChecked((prev) => prev.map((v, j) => (j === i ? !v : v)))}
                            aria-pressed={checked[i]}
                            className={`flex min-h-[56px] items-center gap-3 rounded-2xl border-2 px-4 text-left text-[16px] font-bold ${checked[i] ? 'border-[#0b0b1e] bg-[#8FFF4A]' : 'border-black/15 bg-white'}`}
                          >
                            <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${checked[i] ? 'bg-[#0b0b1e] text-[#8FFF4A]' : 'border-2 border-black/20'}`}>
                              {checked[i] && <Check size={16} />}
                            </span>
                            {c}
                          </button>
                        ))}
                      </div>
                      {!allChecked && <p className="mt-4 rounded-xl bg-[#FFE600]/40 px-4 py-3 text-sm font-bold">{t.tickAll}</p>}
                      {showHow && <p className="mt-3 rounded-xl bg-[#8b5cf6]/15 px-4 py-3 text-sm">{t.howText}</p>}
                      <div className="mt-4 flex flex-wrap gap-3">
                        <button type="button" onClick={() => setShowHow((v) => !v)} className="rounded-2xl border-2 border-[#0b0b1e] px-5 py-3 text-[16px] font-extrabold">
                          {t.showHow}
                        </button>
                        <button type="button" onClick={goNext} disabled={!allChecked} className={`rounded-2xl px-6 py-3 text-[16px] font-extrabold ${allChecked ? 'bg-[#8FFF4A] text-[#0b0b1e]' : 'cursor-not-allowed bg-black/10 text-black/40'}`}>
                          {t.next}
                        </button>
                      </div>
                    </div>
                  )}
                  {step === 3 && (
                    <div className="mt-5">
                      <div className="rounded-2xl bg-white p-4">
                        <p className="font-extrabold">Your Action Timeline from MICA chat</p>
                        <ol className="mt-2 space-y-1 text-sm">
                          {timeline.map((x) => (
                            <li key={x.title} className="flex gap-3">
                              <span className="font-black">{x.time}</span>
                              <span className="[overflow-wrap:anywhere]">{x.title}</span>
                            </li>
                          ))}
                        </ol>
                        <p className="mt-2 text-xs text-black/50">
                          Mount: {answers.mount} · Location: {answers.location} · Expected: {answers.expected}
                        </p>
                      </div>
                      <div className="mt-4 overflow-hidden rounded-2xl bg-[#0b0b1e] p-4 text-center text-white">
                        <video ref={videoRef} muted playsInline className={`mx-auto max-h-64 w-full rounded-xl bg-black object-cover ${camReady ? '' : 'hidden'}`} />
                        <p className="mt-3 text-[12px] font-bold tracking-widest text-white/50">{recording ? (paused ? 'PAUSED' : '● RECORDING') : 'READY'}</p>
                        <p className="my-2 font-head text-[56px] font-black tabular-nums leading-none">{fmt(elapsed)}</p>
                        <p className="text-sm">
                          STEP {filmStep} of {filmSteps.length} — {filmSteps[filmStep - 1]?.title}
                        </p>
                        {camError && <p className="mt-2 text-xs text-[#FFE600]">{camError}</p>}
                        <button
                          type="button"
                          onClick={() => {
                            setUsedDemo(true);
                            setChecked([true, true, true, true]);
                            setFilmed(90);
                            setDemoPlaying(true);
                          }}
                          className="mt-4 w-full rounded-2xl border border-[#8FFF4A]/50 bg-[#8FFF4A]/15 px-4 py-3 text-sm font-extrabold text-[#8FFF4A]"
                        >
                          Use AI demo take → MICA will send this to QA
                        </button>
                        {usedDemo && (
                          <div className="mt-4 text-left">
                            <DemoTakePlayer
                              sources={[...DEMO_PLAYLIST]}
                              playing={demoPlaying}
                              onPlayingChange={setDemoPlaying}
                              onTime={(t, d) => {
                                setDemoSeconds(d || t);
                                setFilmed(Math.max(1, Math.round(d || t)));
                              }}
                              label="AI demo take"
                            />
                          </div>
                        )}
                        <div className="mt-5 flex flex-wrap justify-center gap-3">
                          <button
                            type="button"
                            onClick={() => void toggleRec()}
                            className={`flex min-h-[64px] min-w-[140px] items-center justify-center gap-2 rounded-full px-6 text-[16px] font-extrabold ${recording && !paused ? 'bg-[#FFE600] text-[#0b0b1e]' : 'bg-[#ef4444] text-white'}`}
                          >
                            {recording && !paused ? (
                              <>
                                <Pause /> {t.pause}
                              </>
                            ) : recording ? (
                              <>
                                <Play /> {t.resume}
                              </>
                            ) : (
                              <>
                                <span className="h-4 w-4 rounded-full bg-white" /> {t.record}
                              </>
                            )}
                          </button>
                          <button type="button" onClick={stopRec} disabled={!recording} className="flex min-h-[64px] items-center gap-2 rounded-full bg-white px-6 text-[16px] font-extrabold text-[#0b0b1e] disabled:opacity-40">
                            <Square size={18} /> {t.stop}
                          </button>
                        </div>
                      </div>
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/10 bg-white p-4">
                        <div>
                          <p className="font-extrabold">
                            STEP {filmStep} of {filmSteps.length} — {filmSteps[filmStep - 1]?.title}
                          </p>
                          <p className="text-sm text-black/50">
                            {t.filmed} {fmt(filmed)} — {t.good}
                          </p>
                        </div>
                        <button type="button" onClick={() => setFilmStep((s) => Math.min(filmSteps.length, s + 1))} disabled={filmStep === filmSteps.length} className="rounded-xl bg-[#0b0b1e] px-5 py-3 font-extrabold text-white disabled:opacity-40">
                          {t.nextStep}
                        </button>
                      </div>
                      <button type="button" onClick={goNext} className="btn-lime mt-4 w-full px-5 py-4 text-lg">
                        {t.finished}
                      </button>
                    </div>
                  )}
                  {step === 4 && (
                    <div className="mt-5">
                      <div className="rounded-2xl bg-[#FFE600]/40 p-4 font-bold">
                        Expected minutes from your plan: {answers.expected || '—'} · Your timeline has {answers.steps.length} actions.
                      </div>
                      <div className="mt-4 rounded-2xl bg-[#0b0b1e] p-4 text-white">
                        {usedDemo ? (
                          <div className="mb-3">
                            <DemoTakePlayer sources={[...DEMO_PLAYLIST]} playing={demoPlaying} onPlayingChange={setDemoPlaying} label="AI demo take" />
                          </div>
                        ) : previewUrl ? (
                          <video src={previewUrl} controls className="mb-3 max-h-56 w-full rounded-xl bg-black" />
                        ) : null}
                        <div className="flex items-center gap-2">
                          <Play size={18} /> <span className="font-bold">Preview · {fmt(Math.max(filmed, trimEnd))}</span>
                          <span className="ml-auto rounded-full bg-[#8FFF4A] px-2 py-1 text-[12px] font-bold text-[#0b0b1e]">{fmt(Math.max(0, trimEnd - trimStart))}</span>
                        </div>
                        <div className="relative mt-4 h-3 rounded-full bg-white/25">
                          <div className="absolute inset-y-0 rounded-full bg-[#8FFF4A]" style={{ left: `${(trimStart / 30) * 100}%`, right: `${100 - (trimEnd / 30) * 100}%` }} />
                        </div>
                        <p className="mt-2 text-xs text-white/60">
                          Kept part: {fmt(trimStart)} → {fmt(trimEnd)}
                        </p>
                      </div>
                      <label className="mt-5 block font-extrabold">
                        Start — cut bad part <span className="ml-2 rounded bg-black/10 px-2 py-1 text-sm">{fmt(trimStart)}</span>
                        <input type="range" min={0} max={20} value={trimStart} onChange={(e) => setTrimStart(Math.min(Number(e.target.value), trimEnd - 1))} className="mt-2" />
                      </label>
                      <label className="mt-4 block font-extrabold">
                        End — cut bad part <span className="ml-2 rounded bg-black/10 px-2 py-1 text-sm">{fmt(trimEnd)}</span>
                        <input type="range" min={5} max={30} value={trimEnd} onChange={(e) => setTrimEnd(Math.max(Number(e.target.value), trimStart + 1))} className="mt-2" />
                      </label>
                      <label className="mt-5 block font-extrabold">
                        <span className="flex items-center gap-2">
                          <Mic size={18} /> {t.voice}
                        </span>
                        <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder={t.voiceHint} rows={3} className="mt-2" />
                      </label>
                      <div className="mt-3 flex flex-wrap gap-3">
                        <button type="button" onClick={saveNote} disabled={!note.trim()} className="rounded-2xl bg-[#0b0b1e] px-5 py-3 font-extrabold text-white disabled:opacity-40">
                          {t.saveNote}
                        </button>
                        {noteMsg && <span className="self-center font-bold text-[#166534]">{noteMsg}</span>}
                      </div>
                      {savedNotes.length > 0 && (
                        <ul className="mt-3 space-y-2">
                          {savedNotes.map((n) => (
                            <li key={n} className="rounded-xl bg-white p-3 text-sm [overflow-wrap:anywhere]">
                              ✓ {n}
                            </li>
                          ))}
                        </ul>
                      )}
                      <button type="button" onClick={goNext} className="btn-lime mt-5 w-full px-5 py-4 text-lg">
                        {t.looksGood}
                      </button>
                    </div>
                  )}
                  {step === 5 && (
                    <div className="mt-5">
                      <div className="rounded-2xl border-2 border-[#0b0b1e] bg-white p-5">
                        <p className="font-extrabold">{t.summary}</p>
                        <dl className="mt-3 space-y-2 text-[16px]">
                          <div className="flex justify-between gap-3">
                            <dt>Task</dt>
                            <dd className="text-right font-bold [overflow-wrap:anywhere]">{answers.task}</dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt>{t.filmedTime}</dt>
                            <dd className="font-bold">{fmt(Math.max(filmed, trimEnd - trimStart))}</dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt>{t.steps}</dt>
                            <dd className="font-bold">
                              {answers.steps.length}/{answers.steps.length}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt>{t.pay}</dt>
                            <dd className="text-right font-bold">{t.youMake(brief.pay)}</dd>
                          </div>
                        </dl>
                      </div>
                      <div className="mt-4">{summaryCard}</div>
                      <p className="mt-3 text-sm font-bold">MICA will help check this take against your timeline. Eligible credits only — spend-only, never guaranteed.</p>
                      <button type="button" onClick={() => void sendVideo()} disabled={busy} className="btn-lime mt-5 flex w-full items-center justify-center gap-2 px-5 py-4 text-lg disabled:opacity-60">
                        {busy ? 'Sending…' : t.send}
                      </button>
                      {apiMsg && <p className="mt-3 font-bold text-red-700">{apiMsg}</p>}
                      <p className="mt-3 flex gap-2 text-sm text-black/60">
                        <ShieldCheck className="shrink-0" /> {t.sendNote}
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <div className="py-4 text-center">
                  <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-[#8FFF4A] text-[#0b0b1e]">
                    <Check size={44} />
                  </div>
                  <h3 className="font-head mt-4 text-3xl font-extrabold">{t.sent}</h3>
                  <div className="mx-auto mt-5 max-w-[560px] rounded-2xl bg-white p-5 text-left">
                    <p className="font-extrabold">{t.nextTitle}</p>
                    <ol className="mt-3 list-decimal space-y-2 pl-5 text-[15px]">
                      <li>We check it in AutoQA</li>
                      <li>If it passes, eligible credits may show in wallet — spend-only, never guaranteed, no cash-out</li>
                      <li>If not, we ask you to film again — no punishment.</li>
                    </ol>
                  </div>
                  <div className="mt-5 flex flex-wrap justify-center gap-3">
                    <a href="/dataset-store/os06?id=qa-handoff" className="btn-lime px-5 py-3">
                      Open QA — MICA received your take
                    </a>
                    <a href="/dataset-store/os04" className="rounded-2xl border-2 border-[#0b0b1e] px-5 py-3 font-extrabold">
                      {t.backTasks}
                    </a>
                    <button type="button" onClick={onAnother} className="btn-lime px-5 py-3">
                      {t.another}
                    </button>
                    <button type="button" onClick={resetAll} className="btn-ghost px-5 py-3">
                      Film this task again
                    </button>
                  </div>
                </div>
              )}
            </div>
            <div className="sticky bottom-0 mt-4 flex gap-3 border-t border-white/10 bg-[#0b0b1e]/80 py-3 backdrop-blur">
              <button type="button" onClick={goBack} disabled={step === 1 || sent} className="btn-ghost flex flex-1 items-center justify-center gap-2 px-4 py-4 text-[16px] font-extrabold disabled:opacity-40">
                <ArrowLeft /> {t.back}
              </button>
              <button type="button" onClick={goNext} disabled={(step === 2 && !allChecked) || step === 5 || sent} className="btn-lime flex flex-1 items-center justify-center gap-2 px-4 py-4 text-[16px] disabled:opacity-40">
                {t.next} <ArrowRight />
              </button>
            </div>
            <button type="button" onClick={() => setStage('chat')} className="btn-ghost mt-2 w-full px-4 py-3 text-sm">
              Back to MICA chat
            </button>
            <p className="flex items-center gap-2 pb-2 text-xs text-[#8E86AD]">
              <Hand size={14} /> One step at a time. Your original is never changed.
            </p>
          </section>
        </div>
      )}

      {helpOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Help">
          <div className="mx-auto flex min-h-full w-[min(92vw,560px)] items-center justify-center">
            <div className="w-full rounded-[24px] bg-[#F6F3FF] p-5 text-[#0b0b1e]">
              <div className="flex items-start justify-between gap-3">
                <div className="flex gap-3">
                  <span className="grid h-12 w-12 place-items-center rounded-full bg-[#8FFF4A] font-black">M</span>
                  <div>
                    <h2 className="font-head text-2xl font-extrabold">{t.helpTitle}</h2>
                    <p className="text-[15px]">{t.helpText}</p>
                  </div>
                </div>
                <button type="button" onClick={() => setHelpOpen(false)} className="rounded-full border border-black/15 px-3 py-2 font-bold">
                  Close ✕
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setHelpOpen(false);
                  setStep(1);
                  setStage('wizard');
                }}
                className="btn-lime mt-5 w-full py-4"
              >
                Start from Step 1
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
