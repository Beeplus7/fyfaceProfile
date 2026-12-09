import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, Loader2 } from 'lucide-react';
import PortalChrome from './PortalChrome';
import { FIELDS, eligibleFields, type PortalField } from './fields';
import {
  SIDES,
  enterPortalDemo,
  isOnboardingDone,
  loadOnboarding,
  loadPortalSession,
  markOnboardingDone,
  roomPath,
  saveOnboarding,
  type PortalSide,
} from './session';

function isSide(v: string | null): v is PortalSide {
  return v === 'demand' || v === 'supply' || v === 'control';
}

function StepInput({
  field,
  value,
  onChange,
}: {
  field: PortalField;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  if (field.type === 'text') {
    return (
      <input
        value={(value as string) || ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder={field.placeholder}
        className="w-full min-h-12 rounded-[14px] border border-white/10 bg-white/[0.06] px-4 py-3 text-[15px] outline-none focus:border-[#FFE500]/50"
      />
    );
  }
  const options = field.options || [];
  const isMulti = field.type === 'multi';
  return (
    <div className="grid gap-2">
      {options.map((opt) => {
        const selected = isMulti
          ? Array.isArray(value) && value.includes(opt)
          : value === opt;
        return (
          <button
            key={opt}
            type="button"
            onClick={() => {
              if (!isMulti) onChange(opt);
              else {
                const cur = Array.isArray(value) ? [...value] : [];
                onChange(cur.includes(opt) ? cur.filter((x) => x !== opt) : [...cur, opt]);
              }
            }}
            className={`min-h-12 rounded-[12px] border px-4 py-3 text-left text-[14px] font-medium ${
              selected ? 'border-transparent bg-[#FFE500] text-black' : 'border-white/10 bg-white/[0.04]'
            }`}
          >
            {opt} {selected ? <Check className="ml-2 inline h-4 w-4" /> : null}
          </button>
        );
      })}
    </div>
  );
}

export default function PortalOnboardingPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const requested = params.get('side');
  const side: PortalSide = isSide(requested) ? requested : loadPortalSession()?.primary || 'supply';
  const meta = SIDES.find((s) => s.id === side)!;
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [value, setValue] = useState<unknown>(undefined);
  const [thinking, setThinking] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const session = loadPortalSession();
    if (!session) return;
    if (!session.sides.includes(side)) enterPortalDemo(side, session.name, session.email);
    const saved = loadOnboarding(side);
    if (saved.__done) {
      navigate(roomPath(side), { replace: true });
      return;
    }
    setAnswers(saved);
  }, [navigate, side]);

  const session = loadPortalSession();
  const remaining = useMemo(() => eligibleFields(side, answers), [side, answers]);
  const current = remaining[0] || null;
  const total = FIELDS[side].length;
  const doneCount = total - remaining.length;

  if (side === 'supply') {
    return <Navigate to="/dataset-store/contributors/onboarding" replace />;
  }
  if (side === 'demand') {
    return <Navigate to="/dataset-store/buyers/onboarding" replace />;
  }
  if (!session) {
    return <Navigate to={`/dataset-store/portal/signup?side=${side}`} replace />;
  }
  if (isOnboardingDone(side)) {
    return <Navigate to={roomPath(side)} replace />;
  }

  const advance = async () => {
    if (!current) return;
    if (current.required && (value === undefined || value === '' || (Array.isArray(value) && !value.length))) {
      setToast('Please answer before continuing.');
      setTimeout(() => setToast(null), 2200);
      return;
    }
    if (side === 'control' && current.id === 'invite' && String(value).trim().toUpperCase() !== 'MX-CONTROL') {
      setToast('Invitation code not recognised.');
      setTimeout(() => setToast(null), 2200);
      return;
    }
    const nextAnswers = { ...answers, [current.id]: value };
    setAnswers(nextAnswers);
    saveOnboarding(side, nextAnswers);
    setThinking(true);
    await new Promise((r) => setTimeout(r, 420));
    const next = eligibleFields(side, nextAnswers);
    if (next.length === 0) {
      markOnboardingDone(side, nextAnswers);
      setThinking(false);
      navigate(roomPath(side), { replace: true });
      return;
    }
    setValue(nextAnswers[next[0].id]);
    setThinking(false);
  };

  return (
    <PortalChrome>
      <div className="relative z-[1] mx-auto max-w-3xl px-4 py-8 lg:px-0">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-mono2 text-[11px] font-bold tracking-[0.16em] text-[#8FFF4A]">
              AI ONBOARDING · {meta.code} · VISA SEQUENCE
            </p>
            <h1 className="font-display mt-1 text-[24px] font-black tracking-[-0.04em]">
              {meta.who}
            </h1>
            <p className="text-[12px] text-white/45">
              {doneCount} / {total} · one question at a time
            </p>
          </div>
          <Link to="/dataset-store/portal" className="text-[12px] font-semibold text-white/50">
            All doors
          </Link>
        </div>
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full bg-gradient-to-r from-[#8FFF4A] via-[#00E5C0] to-[#FFE500]"
            style={{ width: `${(doneCount / total) * 100}%` }}
          />
        </div>

        <div className="mt-6 flex items-start gap-3">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#FFE500] text-[13px] font-black text-black">
            M
          </div>
          <div className="max-w-[92%] rounded-2xl rounded-tl-md border border-white/10 bg-[#111]/90 px-4 py-3 backdrop-blur-md">
            <p className="text-[10px] uppercase tracking-[0.16em] text-white/40">Why we ask</p>
            <p className="mt-1 text-sm text-white/85">{current?.why || 'Opening your room…'}</p>
            {thinking ? (
              <p className="mt-2 flex items-center gap-2 text-xs text-white/40">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Choosing next field…
              </p>
            ) : null}
          </div>
        </div>

        {current && !thinking ? (
          <div className="mt-5 rounded-2xl border border-white/10 bg-[#111]/90 p-5 sm:p-6 backdrop-blur-md">
            <h2 className="text-[22px] font-bold leading-snug">{current.label}</h2>
            <div className="mt-4">
              <StepInput field={current} value={value} onChange={setValue} />
            </div>
            <div className="mt-6 flex justify-end border-t border-white/10 pt-5">
              <button
                type="button"
                aria-label="Continue onboarding"
                onClick={() => void advance()}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#8FFF4A] px-6 font-extrabold text-black"
              >
                Continue <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="grid place-items-center py-16 text-white/40">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        )}
      </div>
      {toast ? (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[#FFE500]/40 bg-black px-4 py-2 text-sm">
          {toast}
        </div>
      ) : null}
    </PortalChrome>
  );
}
