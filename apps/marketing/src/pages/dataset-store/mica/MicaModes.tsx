import { useMemo, useState } from 'react';
import { Check, Landmark, Settings, Shield, Upload, User, Video } from 'lucide-react';
import { MODULES } from '../../../lib/mica/academy';
import { QUIZ } from '../../../lib/mica/quiz';
import { inspectDevice, sampleCamera } from '../../../lib/mica/device';
import { CONSENT_BANK, type ContributorMemory } from '../../../lib/mica/types';
import { normalizeCurrency, normalizeMethod, normalizeUiLang, type BankMethod, type SystemSettings } from '../../../lib/account/store';

function Panel({ children }: { children: React.ReactNode }) {
  return <div className="mt-3 space-y-3">{children}</div>;
}

export function KycPanel({
  onPass,
}: {
  onPass: (result: 'passed' | 'failed') => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Panel>
      <div className="rounded-[20px] border border-white/10 bg-[#0B0B0B]/90 p-4">
        <p className="font-mono2 text-[10px] tracking-[0.16em] text-[#8FFF4A]">PROVIDER · DEMO</p>
        <h3 className="font-display mt-1 text-[20px] font-black">Identity check</h3>
        <p className="mt-2 text-[13px] leading-relaxed text-white/55">
          Passport, driving licence or national ID. Liveness is risk-based. The file stays with the
          provider. MyFace stores a token, expiry and match result — not the document.
        </p>
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          {['National ID', 'Passport', 'Driving licence'].map((t) => (
            <div key={t} className="rounded-2xl border border-white/10 bg-white/5 px-3 py-4 text-center text-[12px] font-bold">
              {t}
            </div>
          ))}
        </div>
        <button
          type="button"
          disabled={busy}
          className="mt-4 w-full min-h-12 rounded-full bg-[#FFE500] text-[14px] font-extrabold text-black disabled:opacity-60"
          onClick={() => {
            setBusy(true);
            window.setTimeout(() => onPass('passed'), 900);
          }}
        >
          {busy ? 'Provider reviewing…' : 'Simulate provider pass'}
        </button>
      </div>
    </Panel>
  );
}

export function ConsentPanel({
  mem,
  onSave,
}: {
  mem: ContributorMemory;
  onSave: (next: ContributorMemory) => void;
}) {
  const [items, setItems] = useState(mem.consents.items);
  const accepted = items.filter((i) => i.accepted).length;
  return (
    <Panel>
      <p className="text-[12px] text-white/45">
        {accepted} / {items.length} · each toggle writes its own version and time. Not one bundle.
      </p>
      <div className="max-h-[360px] space-y-2 overflow-y-auto pr-1">
        {items.map((item, i) => (
          <label
            key={item.id}
            className="flex items-start gap-3 rounded-2xl border border-white/10 bg-[#0B0B0B]/80 px-3 py-3 text-[13px]"
          >
            <input
              type="checkbox"
              className="mt-1"
              checked={item.accepted}
              onChange={(e) => {
                const next = items.map((row, idx) =>
                  idx === i
                    ? {
                        ...row,
                        accepted: e.target.checked,
                        at: e.target.checked ? new Date().toISOString() : undefined,
                      }
                    : row,
                );
                setItems(next);
              }}
            />
            <span>
              <span className="font-mono2 text-[10px] text-[#8FFF4A]">
                {item.id} · {item.scope} · v1.0
              </span>
              <span className="mt-1 block">{item.label}</span>
            </span>
          </label>
        ))}
      </div>
      <button
        type="button"
        className="w-full min-h-12 rounded-full bg-[#8FFF4A] text-[14px] font-extrabold text-black"
        onClick={() =>
          onSave({
            ...mem,
            consents: { items: items.map((i) => ({ ...i, version: 'v1.0' })) },
          })
        }
      >
        Save Consent Memory
      </button>
    </Panel>
  );
}

export function AcademyPanel({
  mem,
  onSave,
}: {
  mem: ContributorMemory;
  onSave: (next: ContributorMemory) => void;
}) {
  const [i, setI] = useState(() => MODULES.findIndex((m) => !mem.quality.modules[m.id]?.done));
  const [pick, setPick] = useState<string | null>(null);
  const idx = i < 0 ? MODULES.length : i;
  const mod = MODULES[Math.min(idx, MODULES.length - 1)];
  const done = Object.values(mem.quality.modules).filter((m) => m.done).length;

  if (done >= 6) {
    return (
      <Panel>
        <p className="text-[14px] font-bold text-[#8FFF4A]">Academy complete · 6 / 6</p>
        <button
          type="button"
          className="mt-3 w-full min-h-12 rounded-full bg-[#8FFF4A] font-extrabold text-black"
          onClick={() => onSave(mem)}
        >
          Continue →
        </button>
      </Panel>
    );
  }

  return (
    <Panel>
      <p className="font-mono2 text-[10px] text-white/45">
        MODULE {mod.n} · {done} / 6
      </p>
      <img src={mod.img} alt="" className="h-40 w-full rounded-[20px] object-cover" />
      <h3 className="font-display text-[22px] font-black">{mod.t}</h3>
      <p className="text-[13px] leading-relaxed text-white/60">{mod.d}</p>
      <p className="text-[14px] font-bold">{mod.q}</p>
      <div className="grid gap-2">
        {mod.options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => setPick(opt)}
            className={`rounded-2xl border px-4 py-3 text-left text-[13px] font-semibold ${
              pick === opt ? 'border-transparent bg-[#FFE500] text-black' : 'border-white/10 bg-white/5'
            }`}
          >
            {opt}
          </button>
        ))}
      </div>
      <button
        type="button"
        disabled={!pick}
        className="w-full min-h-12 rounded-full bg-[#8FFF4A] font-extrabold text-black disabled:opacity-40"
        onClick={() => {
          const ok = pick === mod.a;
          const modules = {
            ...mem.quality.modules,
            [mod.id]: { done: true, score: ok ? 100 : 60, at: new Date().toISOString() },
          };
          onSave({ ...mem, quality: { ...mem.quality, modules } });
          setPick(null);
          setI(idx + 1);
        }}
      >
        Lock module {mod.n}
      </button>
    </Panel>
  );
}

export function QuizPanel({
  mem,
  onSave,
}: {
  mem: ContributorMemory;
  onSave: (next: ContributorMemory) => void;
}) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const correct = useMemo(
    () => QUIZ.filter((q) => answers[q.id] === q.a).length,
    [answers],
  );
  const filled = Object.keys(answers).length;

  if (submitted) {
    return (
      <Panel>
        <p className="font-display text-[28px] font-black">
          {correct} / 8
        </p>
        <p className="text-[13px] text-white/55">
          {correct >= 6
            ? 'Knowledge gate passed. Practical video is next.'
            : 'Retake is allowed. Production banks will add task-specific scenarios.'}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            className="flex-1 min-h-12 rounded-full border border-white/15 font-bold"
            onClick={() => {
              setAnswers({});
              setSubmitted(false);
            }}
          >
            Retake
          </button>
          {correct >= 6 ? (
            <button
              type="button"
              className="flex-1 min-h-12 rounded-full bg-[#8FFF4A] font-extrabold text-black"
              onClick={() =>
                onSave({
                  ...mem,
                  quality: {
                    ...mem.quality,
                    knowledge: { answered: 8, correct, at: new Date().toISOString() },
                  },
                  level: Math.max(mem.level, 2) as ContributorMemory['level'],
                  status: 'Trained contributor',
                })
              }
            >
              Continue →
            </button>
          ) : null}
        </div>
      </Panel>
    );
  }

  return (
    <Panel>
      <p className="font-mono2 text-[11px] text-white/45">{filled} / 8 answered</p>
      {QUIZ.map((q, i) => (
        <fieldset key={q.id} className="rounded-2xl border border-white/10 bg-[#0B0B0B]/80 p-4">
          <legend className="font-mono2 text-[10px] text-[#8FFF4A]">Q{i + 1}</legend>
          <p className="mt-1 text-[14px] font-bold">{q.q}</p>
          <div className="mt-2 grid gap-1.5">
            {q.options.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setAnswers((a) => ({ ...a, [q.id]: opt }))}
                className={`rounded-xl border px-3 py-2 text-left text-[12px] ${
                  answers[q.id] === opt ? 'border-transparent bg-[#FFE500] text-black' : 'border-white/10'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <button
        type="button"
        disabled={filled < 8}
        className="w-full min-h-12 rounded-full bg-[#FFE500] font-extrabold text-black disabled:opacity-40"
        onClick={() => setSubmitted(true)}
      >
        Submit
      </button>
    </Panel>
  );
}

export function PracticalPanel({
  mem,
  onPatch,
  onComplete,
}: {
  mem: ContributorMemory;
  onPatch: (next: ContributorMemory) => void;
  onComplete: (next: ContributorMemory) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    const auto = await inspectDevice();
    const cam = await sampleCamera().catch(() => ({ ok: false, note: 'skipped' }));
    const duration = file ? Math.min(300, Math.max(80, Math.round(file.size / 180000))) : 120;
    const failName = /fail|child|hospital/i.test(file?.name || '');
    const scores = {
      framing: failName ? 8 : 18,
      sequence: 16,
      hands: 13,
      clarity: 8,
      stability: 8,
      lighting: 4,
      technical: 8,
      metadata: 4,
      instruction: 4,
    };
    const total = Object.values(scores).reduce((a, b) => a + b, 0);
    const gates = {
      privacy: failName ? ('fail' as const) : ('pass' as const),
      safety: 'pass' as const,
      integrity: file ? ('pass' as const) : ('review' as const),
      permissions: mem.environment.permission ? ('pass' as const) : ('review' as const),
    };
    const gateFail = Object.values(gates).includes('fail');
    onPatch({
      ...mem,
      equipment: { ...mem.equipment, auto: { ...auto, sample: cam.note } },
      quality: {
        ...mem.quality,
        practical: {
          fileName: file?.name,
          durationSec: duration,
          scores,
          total,
          gates,
          status: gateFail ? 'fail' : total >= 70 && gates.permissions === 'pass' ? 'pass' : 'review',
        },
        submissions: [
          ...mem.quality.submissions,
          { at: new Date().toISOString(), score: total, status: gateFail ? 'fail' : 'review' },
        ],
      },
    });
    setNote(cam.ok ? `Device sample ${cam.note}` : 'Camera sample skipped or blocked.');
    setBusy(false);
  };

  const p = mem.quality.practical;
  if (p.total != null) {
    return (
      <Panel>
        <p className="font-display text-[28px] font-black">{p.total} / 100</p>
        <p className="text-[13px] text-white/55">
          Status {p.status}. Mandatory gates cannot be offset by points.
        </p>
        <div className="grid grid-cols-2 gap-2 text-[12px]">
          {Object.entries(p.scores).map(([k, v]) => (
            <div key={k} className="rounded-xl border border-white/10 px-3 py-2">
              {k} · {v}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 text-[12px]">
          {Object.entries(p.gates).map(([k, v]) => (
            <div key={k} className={`rounded-xl px-3 py-2 font-bold ${v === 'pass' ? 'bg-[#8FFF4A] text-black' : 'bg-rose-500 text-white'}`}>
              {k} · {v}
            </div>
          ))}
        </div>
        <button
          type="button"
          className="w-full min-h-12 rounded-full bg-[#8FFF4A] font-extrabold text-black"
          onClick={() => onComplete(mem)}
        >
          Continue →
        </button>
      </Panel>
    );
  }

  return (
    <Panel>
      <div className="rounded-[20px] border border-dashed border-white/20 bg-[#0B0B0B]/80 p-5 text-center">
        <Video className="mx-auto h-8 w-8 text-[#FFE500]" />
        <p className="mt-2 text-[14px] font-bold">2–5 min low-risk task</p>
        <p className="mt-1 text-[12px] text-white/45">
          Mock upload in this build. FFmpeg / tus land with the factory. Browser APIs still inspect this device.
        </p>
        <input
          className="mt-3 w-full text-[12px]"
          type="file"
          accept="video/*"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
        />
      </div>
      {note ? <p className="text-[12px] text-white/50">{note}</p> : null}
      <button
        type="button"
        disabled={busy}
        className="inline-flex w-full min-h-12 items-center justify-center gap-2 rounded-full bg-[#FFE500] font-extrabold text-black"
        onClick={() => void run()}
      >
        <Upload className="h-4 w-4" />
        {busy ? 'Scoring…' : 'Run QA matrix'}
      </button>
    </Panel>
  );
}

export function PaymentPanel({
  mem,
  onSave,
}: {
  mem: ContributorMemory;
  onSave: (raw: string) => void;
}) {
  const [displayName, setDisplayName] = useState(mem.identity.displayName || mem.identity.firstName || '');
  const [city, setCity] = useState(mem.identity.city || '');
  const [language, setLanguage] = useState(mem.identity.language || 'English');
  const [beneficiary, setBeneficiary] = useState(
    mem.payment.beneficiary || [mem.identity.firstName, mem.identity.surname].filter(Boolean).join(' '),
  );
  const [country, setCountry] = useState(mem.payment.country || mem.identity.country || '');
  const [method, setMethod] = useState<BankMethod>(normalizeMethod(mem.payment.method || 'MCLWallet'));
  const [currency, setCurrency] = useState(normalizeCurrency(mem.payment.currency || 'MFC'));
  const [bankName, setBankName] = useState(mem.payment.bankName || '');
  const [last4, setLast4] = useState(mem.payment.last4 || '');
  const [uiLanguage, setUiLanguage] = useState<SystemSettings['language']>(mem.payment.uiLanguage || normalizeUiLang(mem.identity.language));
  const [notifyEmail, setNotifyEmail] = useState(mem.payment.notifyEmail ?? true);
  const [notifySms, setNotifySms] = useState(mem.payment.notifySms ?? false);
  const [compactNav, setCompactNav] = useState(mem.payment.compactNav ?? false);

  function commit() {
    onSave(
      JSON.stringify({
        displayName: displayName.trim(),
        city: city.trim(),
        language: language.trim(),
        beneficiary: beneficiary.trim(),
        country: country.trim(),
        currency,
        method,
        bankName: bankName.trim(),
        last4: last4.replace(/\D/g, '').slice(-4),
        notifyEmail,
        notifySms,
        compactNav,
        uiLanguage,
      }),
    );
  }

  return (
    <Panel>
      <div className="space-y-3 rounded-[20px] border border-white/10 bg-[#0B0B0B]/90 p-4">
        <p className="flex items-center gap-2 font-mono2 text-[10px] text-[#8FFF4A]">
          <Shield className="h-3.5 w-3.5" /> ACCOUNT MEMORY · OPENS WITH UPRM · EDITABLE
        </p>
        <p className="text-[13px] text-white/55">
          Profile, payout and settings write onto your Memory. Never a bank password, PIN or login. Eligible licensed hours only — spend-only, never owed.
        </p>

        <p className="flex items-center gap-2 text-[11px] font-extrabold tracking-wider text-white/70">
          <User className="h-3.5 w-3.5 text-[#8FFF4A]" /> PROFILE
        </p>
        <label className="block text-[12px] text-white/45">
          Display name
          <input className="mt-1 w-full rounded-2xl border border-white/12 bg-black/40 px-3 py-2.5 text-sm text-white" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-[12px] text-white/45">
            City
            <input className="mt-1 w-full rounded-2xl border border-white/12 bg-black/40 px-3 py-2.5 text-sm text-white" value={city} onChange={(e) => setCity(e.target.value)} />
          </label>
          <label className="block text-[12px] text-white/45">
            Spoken language
            <input className="mt-1 w-full rounded-2xl border border-white/12 bg-black/40 px-3 py-2.5 text-sm text-white" value={language} onChange={(e) => setLanguage(e.target.value)} />
          </label>
        </div>

        <p className="flex items-center gap-2 pt-1 text-[11px] font-extrabold tracking-wider text-white/70">
          <Landmark className="h-3.5 w-3.5 text-[#8FFF4A]" /> PAYOUT · LAST 4 ONLY
        </p>
        <label className="block text-[12px] text-white/45">
          Beneficiary
          <input className="mt-1 w-full rounded-2xl border border-white/12 bg-black/40 px-3 py-2.5 text-sm text-white" value={beneficiary} onChange={(e) => setBeneficiary(e.target.value)} />
        </label>
        <label className="block text-[12px] text-white/45">
          Country
          <input className="mt-1 w-full rounded-2xl border border-white/12 bg-black/40 px-3 py-2.5 text-sm text-white" value={country} onChange={(e) => setCountry(e.target.value)} />
        </label>
        <div className="flex flex-wrap gap-2">
          {(['MCLWallet', 'StripeConnect', 'BankTransfer'] as BankMethod[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethod(m)}
              className={`rounded-full px-4 py-2 text-[12px] font-bold ${method === m ? 'bg-[#FFE500] text-black' : 'border border-white/15'}`}
            >
              {m === 'MCLWallet' ? 'MCL Wallet' : m === 'StripeConnect' ? 'Stripe Connect' : 'Bank transfer'}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {(['MFC', 'GBP', 'NGN'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCurrency(c)}
              className={`rounded-full px-4 py-2 text-[12px] font-bold ${currency === c ? 'bg-white text-black' : 'border border-white/15'}`}
            >
              {c === 'MFC' ? 'MFC spend-only' : c}
            </button>
          ))}
        </div>
        {method !== 'MCLWallet' ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-[12px] text-white/45">
              Bank name
              <input className="mt-1 w-full rounded-2xl border border-white/12 bg-black/40 px-3 py-2.5 text-sm text-white" value={bankName} onChange={(e) => setBankName(e.target.value)} />
            </label>
            <label className="block text-[12px] text-white/45">
              Account last 4
              <input inputMode="numeric" maxLength={4} className="mt-1 w-full rounded-2xl border border-white/12 bg-black/40 px-3 py-2.5 text-sm text-white" value={last4} onChange={(e) => setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))} />
            </label>
          </div>
        ) : null}

        <p className="flex items-center gap-2 pt-1 text-[11px] font-extrabold tracking-wider text-white/70">
          <Settings className="h-3.5 w-3.5 text-[#8FFF4A]" /> SYSTEM SETTINGS
        </p>
        <div className="flex flex-wrap gap-2">
          {([
            ['en', 'EN'],
            ['yo', 'Yorùbá'],
            ['sw', 'Kiswahili'],
            ['pcm', 'Pidgin'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setUiLanguage(id)}
              className={`rounded-full px-3 py-1.5 text-[12px] font-bold ${uiLanguage === id ? 'bg-[#8FFF4A] text-black' : 'border border-white/15'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setNotifyEmail((v) => !v)} className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-[13px] font-bold ${notifyEmail ? 'border-[#8FFF4A] bg-[#8FFF4A]/10' : 'border-white/12'}`}>
          Email notices <span>{notifyEmail ? 'On' : 'Off'}</span>
        </button>
        <button type="button" onClick={() => setNotifySms((v) => !v)} className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-[13px] font-bold ${notifySms ? 'border-[#8FFF4A] bg-[#8FFF4A]/10' : 'border-white/12'}`}>
          SMS notices <span>{notifySms ? 'On' : 'Off'}</span>
        </button>
        <button type="button" className="flex w-full items-center justify-between rounded-2xl border border-[#8FFF4A] bg-[#8FFF4A]/10 px-4 py-3 text-[13px] font-bold">
          Hide buyer company <span>Locked on</span>
        </button>
        <button type="button" onClick={() => setCompactNav((v) => !v)} className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-[13px] font-bold ${compactNav ? 'border-[#8FFF4A] bg-[#8FFF4A]/10' : 'border-white/12'}`}>
          Compact nav <span>{compactNav ? 'On' : 'Off'}</span>
        </button>

        <button
          type="button"
          className="inline-flex w-full min-h-12 items-center justify-center gap-2 rounded-full bg-[#8FFF4A] font-extrabold text-black"
          onClick={commit}
        >
          <Check className="h-4 w-4" /> Save account memory →
        </button>
      </div>
    </Panel>
  );
}

