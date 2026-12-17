import { Activity, Fingerprint, Package, ShieldCheck, Wallet } from 'lucide-react';
import './processAnalysis.css';

export type AnalysisKind = 'pack' | 'delivery' | 'wallet' | 'legal' | 'memory';

export type AnalysisRow = { k: string; v: string; ok?: boolean };

type Props = {
  kind: AnalysisKind;
  title: string;
  subtitle?: string;
  rows: AnalysisRow[];
  bars?: number[];
};

const KIND: Record<AnalysisKind, { label: string; Icon: typeof Activity }> = {
  pack: { label: 'PACK READ', Icon: Package },
  delivery: { label: 'DELIVERY TELEMETRY', Icon: Fingerprint },
  wallet: { label: 'HOURS LEDGER', Icon: Wallet },
  legal: { label: 'CHAIN READ', Icon: ShieldCheck },
  memory: { label: 'MEMORY TRACE', Icon: Activity },
};

const DEFAULT_BARS = [28, 52, 40, 78, 61, 88, 44, 70, 36, 92, 55, 73, 48, 81, 33, 66];

export default function ProcessAnalysisPanel({ kind, title, subtitle, rows, bars }: Props) {
  const meta = KIND[kind];
  const Icon = meta.Icon;
  const signal = bars?.length ? bars : DEFAULT_BARS;

  return (
    <div className="mf-analysis overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between gap-2 px-4 pt-3">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#8FFF4A] text-[#0b0b1e]">
            <Icon size={16} />
          </span>
          <div>
            <p className="text-[10px] font-extrabold tracking-[0.16em] text-[#8FFF4A]">{meta.label}</p>
            <p className="text-sm font-extrabold leading-tight [overflow-wrap:anywhere]">{title}</p>
          </div>
        </div>
        <span className="rounded-full border border-[#8FFF4A]/40 bg-[#8FFF4A]/10 px-2 py-0.5 text-[10px] font-extrabold text-[#8FFF4A]">NO VIDEO</span>
      </div>
      {subtitle ? <p className="px-4 pt-1 text-[11px] text-[#8E86AD] [overflow-wrap:anywhere]">{subtitle}</p> : null}

      <div className="mx-4 mt-3 flex h-24 items-end gap-1 rounded-xl bg-[#0b0b1e]/70 px-3 py-2" aria-hidden>
        {signal.map((h, i) => (
          <span
            key={`${kind}-bar-${i}`}
            className="mf-analysis-bar min-w-0 flex-1 rounded-sm bg-gradient-to-t from-[#8b5cf6] via-[#00e5c0] to-[#8fff4a]"
            style={{ height: `${Math.max(12, Math.min(100, h))}%`, animationDelay: `${i * 0.08}s` }}
          />
        ))}
      </div>

      <dl className="grid gap-2 p-4 sm:grid-cols-2">
        {rows.map((row) => (
          <div key={row.k} className="rounded-xl bg-white/5 px-3 py-2.5">
            <dt className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8E86AD]">{row.k}</dt>
            <dd className={`mt-1 text-sm font-extrabold [overflow-wrap:anywhere] ${row.ok === false ? 'text-red-300' : row.ok ? 'text-[#8FFF4A]' : 'text-[#F6F3FF]'}`}>{row.v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
