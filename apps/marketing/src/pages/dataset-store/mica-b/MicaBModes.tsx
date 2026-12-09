import { useState } from 'react';
import { Check, Shield } from 'lucide-react';
import { LEGAL_BANK, type BuyerMemory } from '../../../lib/mica-b/types';

function Panel({ children }: { children: React.ReactNode }) {
  return <div className="mt-3 space-y-3">{children}</div>;
}

export function CompanyVerifyPanel({ onPass }: { onPass: (result: string) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Panel>
      <div className="rounded-[20px] border border-white/10 bg-[#0B0B0B]/90 p-4">
        <p className="font-mono2 text-[10px] tracking-[0.16em] text-[#8FFF4A]">REGISTRY PROVIDER · DEMO</p>
        <h3 className="font-display mt-1 text-[20px] font-black">Company check</h3>
        <p className="mt-2 text-[13px] leading-relaxed text-white/55">
          Companies House / equivalent registry. Filing bundle stays with the provider. MyFace stores a
          token, match result and timestamp — not the documents.
        </p>
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          {['Companies House', 'CAC Nigeria', 'Other registry'].map((t) => (
            <div key={t} className="rounded-2xl border border-white/10 bg-white/5 px-3 py-4 text-center text-[12px] font-bold">
              {t}
            </div>
          ))}
        </div>
        <button
          type="button"
          disabled={busy}
          className="mt-4 w-full min-h-12 rounded-full bg-[#FF8A00] text-[14px] font-extrabold text-black disabled:opacity-60"
          onClick={() => {
            setBusy(true);
            window.setTimeout(() => onPass('passed'), 900);
          }}
        >
          {busy ? 'Provider reviewing…' : 'Simulate registry pass'}
        </button>
      </div>
    </Panel>
  );
}

export function LegalPanel({
  mem,
  onSave,
}: {
  mem: BuyerMemory;
  onSave: (next: BuyerMemory) => void;
}) {
  const [items, setItems] = useState(mem.legal.items.length ? mem.legal.items : LEGAL_BANK.map((c) => ({ ...c, accepted: false, version: 'v1.0' })));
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
                setItems(
                  items.map((row, idx) =>
                    idx === i
                      ? { ...row, accepted: e.target.checked, at: e.target.checked ? new Date().toISOString() : undefined }
                      : row,
                  ),
                );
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
        onClick={() => onSave({ ...mem, legal: { ...mem.legal, items: items.map((i) => ({ ...i, version: 'v1.0' })) } })}
      >
        Save Legal Memory
      </button>
    </Panel>
  );
}

export function BuyerPayPanel({
  mem,
  onSave,
}: {
  mem: BuyerMemory;
  onSave: (raw: string) => void;
}) {
  const [method, setMethod] = useState('Invoice');
  return (
    <Panel>
      <div className="rounded-[20px] border border-white/10 bg-[#0B0B0B]/90 p-4">
        <p className="flex items-center gap-2 font-mono2 text-[10px] text-[#8FFF4A]">
          <Shield className="h-3.5 w-3.5" /> STRIPE / INVOICE PATTERN · DEMO
        </p>
        <p className="mt-2 text-[13px] text-white/55">
          Invoice approver {mem.company.spendApprover || 'TBC'}. We never ask for a bank password.
          Connecting a method is not a volume forecast. Pilot first.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {['Invoice', 'Stripe', 'Card', 'Bank'].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setMethod(c)}
              className={`rounded-full px-4 py-2 text-[12px] font-bold ${
                method === c ? 'bg-[#FF8A00] text-black' : 'border border-white/15'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="mt-4 inline-flex w-full min-h-12 items-center justify-center gap-2 rounded-full bg-[#8FFF4A] font-extrabold text-black"
          onClick={() => onSave(method)}
        >
          <Check className="h-4 w-4" /> Connect payment method
        </button>
      </div>
    </Panel>
  );
}

export function PilotPanel({
  mem,
  onStart,
}: {
  mem: BuyerMemory;
  onStart: (raw: string) => void;
}) {
  return (
    <Panel>
      <div className="rounded-[20px] border border-[#FF8A00]/40 bg-[#0B0B0B]/90 p-4">
        <p className="font-mono2 text-[10px] tracking-[0.16em] text-[#FF8A00]">PILOT · 10 VIDEOS · 7 DAYS</p>
        <h3 className="font-display mt-1 text-[20px] font-black">Fixed spec. Fixed price. Then production.</h3>
        <p className="mt-2 text-[13px] text-white/55">
          {mem.demand.request.name || 'First request'} · {mem.demand.spec.resolution || 'res TBC'}{' '}
          {mem.demand.spec.frameRate || ''} · {mem.demand.spec.mount || 'mount TBC'}. No bulk order
          without this loop.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-full bg-[#FF8A00] px-5 py-3 text-[13px] font-extrabold text-black"
            onClick={() => onStart('Start pilot')}
          >
            Start 10-video pilot
          </button>
          <button
            type="button"
            className="rounded-full border border-white/15 px-5 py-3 text-[13px] font-bold"
            onClick={() => onStart('Wait')}
          >
            Stay in spec
          </button>
        </div>
      </div>
    </Panel>
  );
}
