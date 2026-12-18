/**
 * Physical AI Data Exchange — local + live production readiness web view.
 * Route: /dataset-store/readiness (no auth gate — for build monitor)
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import '../dataset-store/uprm/uprm.css';
import {
  DATASET_STORE_READINESS,
  DS_CIRCLES,
  DS_LEFT_NOW,
  DS_PHASES,
  datasetStoreOverall,
  type DsItem,
  type DsStatus,
} from './datasetStoreReadinessData';

const GRADIENT =
  'linear-gradient(102deg, #8FFF4A 0%, #00E5C0 25%, #00BFFF 50%, #FFE600 75%, #FF8A00 100%)';

const NOTES_KEY = 'myface_dataset_store_build_notes';

type LocalNote = { id: string; text: string; created: string };

function Circle({ pct, color, size = 76 }: { pct: number; color: string; size?: number }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const off = c - (pct / 100) * c;
  return (
    <div className="relative mx-auto" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="rotate-[-90deg]">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.12)" strokeWidth="6" fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth="6"
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={off}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <span className="font-head text-lg font-extrabold" style={{ color }}>
          {pct}%
        </span>
      </div>
    </div>
  );
}

function StatusPill({ status, pct }: { status: DsStatus; pct: number }) {
  const map: Record<DsStatus, { bg: string; fg: string }> = {
    DONE: { bg: 'rgba(143,255,74,.18)', fg: '#8FFF4A' },
    WIP: { bg: 'rgba(0,229,192,.15)', fg: '#00E5C0' },
    TODO: { bg: 'rgba(255,255,255,.08)', fg: '#B9B0D6' },
    NEXT: { bg: 'rgba(255,138,0,.18)', fg: '#FF8A00' },
  };
  const t = map[status];
  return (
    <span className="rounded-full px-2.5 py-1 text-[10px] font-extrabold tracking-wide" style={{ background: t.bg, color: t.fg }}>
      {status} · {pct}%
    </span>
  );
}

export default function DatasetStoreReadinessPage() {
  const overall = datasetStoreOverall();
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(DS_PHASES.slice(0, 4).map((p) => [p.title, true])),
  );
  const [notes, setNotes] = useState<LocalNote[]>([]);
  const [newNote, setNewNote] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const counts = useMemo(() => {
    const items = DS_PHASES.flatMap((p) => p.items);
    return {
      done: items.filter((i) => i.status === 'DONE').length,
      wip: items.filter((i) => i.status === 'WIP' || i.status === 'NEXT').length,
      todo: items.filter((i) => i.status === 'TODO').length,
    };
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(NOTES_KEY);
      if (raw) setNotes(JSON.parse(raw) as LocalNote[]);
    } catch {
      /* ignore */
    }
  }, []);

  function persistNotes(next: LocalNote[]) {
    setNotes(next);
    try {
      localStorage.setItem(NOTES_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }

  function addNote() {
    if (!newNote.trim()) return;
    persistNotes([...notes, { id: `${Date.now()}`, text: newNote.trim(), created: new Date().toISOString() }]);
    setNewNote('');
    setToast('Note saved locally');
    setTimeout(() => setToast(null), 2000);
  }

  function exportJson() {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            project: DATASET_STORE_READINESS,
            overall,
            circles: DS_CIRCLES,
            phases: DS_PHASES,
            leftNow: DS_LEFT_NOW,
            notes,
            generated: new Date().toISOString(),
          },
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `myface-dataset-store-readiness-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setToast('JSON exported');
    setTimeout(() => setToast(null), 2000);
  }

  function renderItem(item: DsItem) {
    return (
      <li key={item.id} className="glass rounded-2xl p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <ItemTitle item={item} />
          <StatusPill status={item.status} pct={item.pct} />
        </div>
        {item.desc ? <p className="mt-2 text-sm text-[#B9B0D6]">{item.desc}</p> : null}
        {item.left ? <p className="mt-2 text-xs font-semibold text-[#FFE600]">Left: {item.left}</p> : null}
        {item.files ? <p className="mt-1 font-mono2 text-[10px] text-[#8E86AD]">{item.files}</p> : null}
      </li>
    );
  }

  return (
    <div className="px-uprm min-h-screen pb-16">
      <header className="border-b border-white/10 bg-[#0b0b1e]/90 backdrop-blur-md sticky top-0 z-20">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <p className="text-[11px] font-bold tracking-[0.18em] text-white/50">SYSTEM CODE · PRODUCTION READINESS</p>
            <h1 className="font-head text-xl font-bold sm:text-2xl">{DATASET_STORE_READINESS.name}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/readiness" className="rounded-full border border-white/15 px-4 py-2 text-xs font-bold hover:bg-white/10">
              MyFace tree
            </Link>
            <Link
              to="/dataset-store/uprm?role=contributor"
              className="rounded-full px-4 py-2 text-xs font-extrabold text-[#0B0B1E]"
              style={{ background: '#8FFF4A' }}
            >
              Open UPRM
            </Link>
            <button
              type="button"
              onClick={exportJson}
              className="rounded-full px-4 py-2 text-xs font-extrabold text-[#0B0B1E]"
              style={{ background: GRADIENT }}
            >
              Export JSON
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 pt-8 sm:px-6">
        {toast ? (
          <div className="mb-4 rounded-2xl border border-[#8FFF4A]/40 bg-[#8FFF4A]/10 px-4 py-2 text-sm">{toast}</div>
        ) : null}

        <section className="grid gap-8 lg:grid-cols-[1.1fr_.9fr]">
          <div>
            <p className="text-sm text-[#B9B0D6] max-w-[640px]">{DATASET_STORE_READINESS.summary}</p>
            <div className="mt-4 flex flex-wrap gap-2 text-[11px] text-[#8E86AD]">
              <span className="rounded-full border border-white/10 px-3 py-1">
                Live:{' '}
                <a href={DATASET_STORE_READINESS.liveUrl} className="text-[#00E5C0] underline">
                  uprm
                </a>
              </span>
              <span className="rounded-full border border-white/10 px-3 py-1">
                Local: <span className="text-[#FFE600]">{DATASET_STORE_READINESS.localUrl}</span>
              </span>
              <span className="rounded-full border border-white/10 px-3 py-1">Scanned {DATASET_STORE_READINESS.scannedAt}</span>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="glass p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#8E86AD]">Overall</p>
                <p className="font-head mt-1 text-3xl font-extrabold">{overall}%</p>
              </div>
              <div className="glass p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#8E86AD]">Done</p>
                <p className="font-head mt-1 text-3xl font-extrabold text-[#8FFF4A]">{counts.done}</p>
              </div>
              <div className="glass p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#8E86AD]">WIP / Next</p>
                <p className="font-head mt-1 text-3xl font-extrabold text-[#00E5C0]">{counts.wip}</p>
              </div>
              <div className="glass p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#8E86AD]">TODO</p>
                <p className="font-head mt-1 text-3xl font-extrabold text-[#B9B0D6]">{counts.todo}</p>
              </div>
            </div>

            <div className="glass-strong mt-6 p-5">
              <h2 className="font-head text-lg font-bold">What&apos;s left now</h2>
              <ul className="mt-3 space-y-2">
                {DS_LEFT_NOW.map((row) => (
                  <li key={row.pri} className="flex gap-3 rounded-xl border border-white/10 bg-white/5 p-3">
                    <span
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-black text-[#0B0B1E]"
                      style={{ background: GRADIENT }}
                    >
                      {row.pri}
                    </span>
                    <div>
                      <p className="text-sm font-bold">{row.title}</p>
                      <p className="mt-1 text-xs text-[#B9B0D6]">{row.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="glass mt-6 p-5">
              <h2 className="font-head text-lg font-bold">Build notes (local)</h2>
              <textarea
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="VPS migrate notes, test MF code, buyer sprint…"
                rows={3}
                className="mt-3 w-full rounded-xl border border-white/15 bg-[#0b0b1e] px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={addNote}
                className="mt-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#0B0B1E]"
              >
                Save note
              </button>
              {notes.length ? (
                <ul className="mt-4 space-y-2 text-sm text-[#B9B0D6]">
                  {notes.slice().reverse().map((n) => (
                    <li key={n.id} className="border-b border-white/8 pb-2">
                      <span className="text-[10px] text-[#8E86AD]">{new Date(n.created).toLocaleString()}</span>
                      <p className="mt-0.5">{n.text}</p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>

          <div className="glass-strong p-6">
            <h2 className="font-head text-center text-lg font-bold">Scoreboard</h2>
            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
              {DS_CIRCLES.map((c) => (
                <div key={c.label} className="text-center">
                  <Circle pct={c.pct} color={c.color} size={72} />
                  <p className="mt-2 text-[11px] font-bold">{c.label}</p>
                  <p className="text-[10px] text-[#8E86AD]">{c.sub}</p>
                </div>
              ))}
            </div>
            <div className="mt-6 rounded-xl border border-white/10 bg-black/20 p-3 text-[11px] text-[#8E86AD]">
              <p className="font-bold text-[#B9B0D6]">System code files</p>
              <ul className="mt-2 list-inside list-disc space-y-1 font-mono2">
                {DATASET_STORE_READINESS.repoFiles.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="font-head text-xl font-bold">Phases</h2>
          {DS_PHASES.map((phase) => {
            const open = expanded[phase.title] ?? false;
            return (
              <PhaseBlock
                key={phase.title}
                phase={phase}
                open={open}
                onToggle={() => setExpanded((e) => ({ ...e, [phase.title]: !open }))}
                renderItem={renderItem}
              />
            );
          })}
        </section>
      </main>
    </div>
  );
}

function ItemTitle({ item }: { item: DsItem }) {
  if (item.href) {
    return (
      <Link to={item.href} className="font-head text-sm font-bold text-[#8FFF4A] hover:underline [overflow-wrap:anywhere]">
        {item.label}
      </Link>
    );
  }
  return <p className="font-head text-sm font-bold [overflow-wrap:anywhere]">{item.label}</p>;
}

function PhaseBlock({
  phase,
  open,
  onToggle,
  renderItem,
}: {
  phase: (typeof DS_PHASES)[0];
  open: boolean;
  onToggle: () => void;
  renderItem: (item: DsItem) => ReactNode;
}) {
  return (
    <article className="glass overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-3 px-4 py-4 text-left hover:bg-white/5"
      >
        <span className="font-head text-sm font-bold sm:text-base [overflow-wrap:anywhere]">{phase.title}</span>
        <span className="shrink-0 font-head text-lg font-extrabold text-[#00E5C0]">{phase.pct}%</span>
      </button>
      {open ? <ul className="space-y-2 border-t border-white/10 px-4 pb-4 pt-2">{phase.items.map((i) => renderItem(i))}</ul> : null}
    </article>
  );
}