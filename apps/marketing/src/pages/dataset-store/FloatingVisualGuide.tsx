import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

type Step = {
  id: number;
  image: string;
  title: string;
  description: string;
  tip: string;
};

const STEPS: Step[] = [
  {
    id: 1,
    image: '/exchange/guide/capture-01.jpg',
    title: 'Use the right camera',
    description:
      'Choose a compatible smartphone, action camera or wearable camera. Secure it with a stable chest or head mount approved for the task. Check battery, storage and lens cleanliness before recording.',
    tip: 'Before you start: confirm the device and mount are permitted for this task.',
  },
  {
    id: 2,
    image: '/exchange/guide/capture-02.jpg',
    title: 'Aim the camera at the work',
    description:
      'Frame the hands, tools and work area clearly. The camera should show the action from the contributor’s natural first-person perspective. The correct angle depends on the task; follow the task brief rather than treating one angle as universal.',
    tip: 'Good framing is task-specific. Keep the relevant work visible without filming unrelated people or spaces.',
  },
  {
    id: 3,
    image: '/exchange/guide/capture-03.jpg',
    title: 'Keep the view steady',
    description:
      'Use a secure mount and avoid unnecessary head or body movement. Do not sacrifice safe working posture to improve the footage. Pause and reset if the camera shifts or becomes obstructed.',
    tip: 'A stable view helps reviewers understand the sequence. Never compromise safety for camera placement.',
  },
  {
    id: 4,
    image: '/exchange/guide/capture-04.jpg',
    title: 'Record clear, usable footage',
    description:
      'Use the task’s required resolution and frame rate; where accepted, 1080p or higher is a useful starting point. Prefer even lighting, clean focus and minimal background noise. Avoid glare, darkness and motion blur.',
    tip: 'Check focus and exposure before beginning. Follow the exact task brief for technical settings.',
  },
  {
    id: 5,
    image: '/exchange/guide/capture-05.jpg',
    title: 'Capture the complete task',
    description:
      'Record the required sequence from preparation through key actions to completion. Keep task boundaries clear, avoid jump cuts, and follow the instructions for timestamps, metadata and any required spoken or visual markers.',
    tip: 'Do not stop at attractive highlights: capture the full required action sequence and task completion.',
  },
];

export default function FloatingVisualGuide() {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [tip, setTip] = useState(true);
  const dragX = useRef<number | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const step = STEPS[index];
  const total = STEPS.length;
  const last = index === total - 1;

  const go = useCallback(
    (n: number) => {
      setIndex(((n % total) + total) % total);
    },
    [total],
  );

  useEffect(() => {
    const t = window.setTimeout(() => setTip(false), 6000);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(index + 1);
      if (e.key === 'ArrowLeft') go(index - 1);
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    dialogRef.current?.focus();
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, index, go]);

  const ui = (
    <div className="pointer-events-none fixed inset-0 z-[80] overflow-hidden" aria-live="polite">
      <div className="pointer-events-auto fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
        <div
          className={`hidden max-w-[min(280px,calc(100vw-2rem))] rounded-[16px] border border-white/10 bg-[#111] p-3.5 shadow-[0_16px_40px_rgba(0,0,0,0.4)] transition-all duration-300 md:block ${
            tip ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-2 opacity-0'
          }`}
        >
          <p className="text-[13px] font-bold leading-tight">Open the capture guide</p>
          <p className="mt-1 text-[11px] leading-4 text-white/50">
            Five steps. How to record quality first-person video.
          </p>
        </div>
        <div className="relative">
          <div className="px-guide-ping absolute inset-0 hidden rounded-full bg-[#FFE500] md:block" />
          <button
            type="button"
            aria-label="Open first-person capture guide"
            onMouseEnter={() => setTip(true)}
            onMouseLeave={() => setTip(false)}
            onClick={() => {
              setOpen(true);
              setTip(false);
            }}
            className="px-guide-fab relative grid h-12 w-12 place-items-center rounded-full bg-[#FFE500] text-[22px] text-black shadow-[0_12px_32px_rgba(255,229,0,0.35)] md:h-[64px] md:w-[64px] md:text-[26px]"
          >
            📖
          </button>
        </div>
        <div className="mr-1 rounded-full bg-black px-2 py-1 text-[10px] font-bold tracking-wide text-white md:mr-2 md:text-[11px]">
          Guide
        </div>
      </div>

      {open ? (
        <div
          className="pointer-events-auto fixed inset-0 z-[100] flex items-center justify-center bg-[#050505]/70 p-3 backdrop-blur-[12px] sm:p-6"
          onClick={() => setOpen(false)}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="px-guide-title"
            tabIndex={-1}
            className="px-guide-drop relative flex max-h-[92vh] w-full max-w-[1080px] flex-col overflow-hidden rounded-[28px] bg-[#FFFDF8] text-[#091B36] shadow-[0_28px_90px_rgba(0,0,0,0.55)] outline-none"
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => {
              dragX.current = e.clientX;
            }}
            onPointerUp={(e) => {
              if (dragX.current === null) return;
              const dx = e.clientX - dragX.current;
              if (dx < -80) go(index + 1);
              if (dx > 80) go(index - 1);
              dragX.current = null;
            }}
          >
            <header className="flex shrink-0 items-center justify-between gap-4 bg-[#091B36] px-4 py-4 text-white sm:px-6">
              <div className="min-w-0">
                <p className="text-[11px] font-black tracking-[0.18em] text-[#FFE500]">
                  MY<span className="text-white">FACE</span>
                  <span className="ml-2 font-bold tracking-[0.16em] text-white/45">
                    PHYSICAL AI DATA EXCHANGE
                  </span>
                </p>
                <h2
                  id="px-guide-title"
                  className="font-display mt-1 text-[clamp(20px,3.4vw,32px)] font-black leading-[1.05] tracking-[-0.04em]"
                >
                  How to record quality first-person video
                </h2>
                <p className="mt-1 text-[12px] text-white/60">
                  A visual step-by-step guide for contributors.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close guide"
                onClick={() => setOpen(false)}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#FFE500] text-black"
              >
                <X size={16} />
              </button>
            </header>

            <div className="min-h-0 flex-1 overflow-auto px-4 py-4 sm:px-6 sm:py-5">
              <div className="flex items-center justify-between gap-3">
                <p className="font-mono2 text-[11px] font-bold tracking-[0.16em] text-[#07885F]">
                  STEP {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
                </p>
                <p className="hidden text-[11px] font-semibold text-[#657187] sm:block">Swipe or use arrows</p>
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-[#E8DFCE]">
                <div
                  className="h-full rounded-full bg-[#07885F] transition-[width] duration-300"
                  style={{ width: `${((index + 1) / total) * 100}%` }}
                />
              </div>

              <div className="mt-4 grid items-center gap-5 lg:grid-cols-[minmax(240px,0.92fr)_1.08fr]">
                <figure className="px-guide-shot">
                  <img
                    key={step.image}
                    src={step.image}
                    alt={`Step ${step.id}: ${step.title}`}
                    className="px-guide-fade"
                  />
                </figure>
                <div className="min-w-0">
                  <h3 className="font-display text-[clamp(24px,4vw,38px)] font-black leading-[1.05] tracking-[-0.04em]">
                    {step.title}
                  </h3>
                  <p className="mt-3 text-[15px] leading-[1.7] text-[#657187]">{step.description}</p>
                  <div className="mt-4 rounded-[12px] border-l-4 border-[#22C98B] bg-[#EAF8F1] px-3.5 py-3 text-[12px] leading-[1.6] text-[#091B36]">
                    {step.tip}
                  </div>
                  {last ? (
                    <Link
                      to="/dataset-store/contributors"
                      onClick={() => setOpen(false)}
                      className="mt-4 inline-flex rounded-full bg-[#8FFF4A] px-4 py-3 text-[13px] font-extrabold text-black"
                    >
                      I WANT TO CONTRIBUTE →
                    </Link>
                  ) : null}
                </div>
              </div>

              <div className="mt-4 rounded-[14px] border border-[#F0DFA8] bg-[#FFF7DF] px-3.5 py-3 text-[11px] leading-[1.65] text-[#091B36]">
                <b>Important:</b> Follow the recording specification for each assigned task. Camera
                angle, resolution, frame rate and any sensor requirements must be set by the buyer’s
                task protocol; the examples in this guide are general starting points, not universal
                acceptance rules. Always prioritise workplace safety, privacy and permission to
                record.
              </div>
              <p className="mt-3 text-[11px] leading-[1.6] text-[#657187]">
                Illustrative images. Actual device compatibility and capture standards must be
                confirmed for each task.
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2 border-t border-[#E8DFCE] bg-[#FFFDF8] px-4 py-3 sm:gap-3 sm:px-6">
              <button
                type="button"
                aria-label="Previous step"
                disabled={index === 0}
                onClick={() => go(index - 1)}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#091B36] px-3 py-2.5 text-[12px] font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-35 sm:px-4 sm:py-3 sm:text-[13px]"
              >
                <ChevronLeft size={16} /> <span className="hidden sm:inline">Previous</span>
              </button>
              <div className="flex min-w-0 flex-1 justify-center gap-2">
                {STEPS.map((s, i) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`Go to step ${i + 1}`}
                    aria-current={i === index ? 'step' : undefined}
                    onClick={() => go(i)}
                    className={`h-2.5 rounded-full transition-all ${
                      i === index ? 'w-8 bg-[#07885F]' : 'w-2.5 bg-[#CBD3DF]'
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                aria-label={last ? 'Start again' : 'Next step'}
                onClick={() => go(last ? 0 : index + 1)}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FFE500] px-3 py-2.5 text-[12px] font-extrabold text-[#091B36] sm:px-4 sm:py-3 sm:text-[13px]"
              >
                {last ? 'Start again' : 'Next step'}
                {last ? null : <ChevronRight size={16} />}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );

  return createPortal(ui, document.body);
}
