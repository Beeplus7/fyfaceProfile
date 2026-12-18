import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck } from 'lucide-react';
import { allocateReview, listAdminReviews, type AdminReview } from '../../../lib/os10/adminReview';
import './os10.css';

export default function AdminReviewPage() {
  const [rows, setRows] = useState(() => listAdminReviews());
  const [hours, setHours] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const queued = useMemo(() => rows.filter((r) => r.status === 'queued'), [rows]);

  function refresh() {
    setRows(listAdminReviews());
  }

  function act(row: AdminReview, status: 'approved' | 'held') {
    const n = Number(hours[row.certificateId] ?? row.eligibleHours);
    const next = allocateReview(row.certificateId, status, Number.isFinite(n) ? n : row.eligibleHours, '');
    if (!next) {
      setNotice('Could not update this review.');
      return;
    }
    setNotice(
      status === 'approved'
        ? `${next.certificateId} approved · ${next.allocatedHours} eligible hours allocated (spend-only, never owed).`
        : `${next.certificateId} held. No hours allocated.`,
    );
    refresh();
  }

  return (
    <div className="px-os10 relative">
      <div className="mx-auto max-w-[1280px] px-4 pb-16 pt-6 sm:px-6">
        <p className="text-[11px] font-bold tracking-[0.18em] text-white/60">MAIN SYSTEM ADMIN · FINAL REVIEW</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-head text-[clamp(1.6rem,3.4vw,2.35rem)] font-extrabold leading-tight">Review + allocation</h1>
            <p className="mt-1 max-w-xl text-sm text-[#B9B0D6]">Completed Legal Proof tasks land here. Allocate eligible hours only — spend-only MFC, never guaranteed, never owed, no cash-out.</p>
          </div>
          <span className="rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-extrabold">{queued.length} queued</span>
        </div>
        {notice && <div className="mt-4 rounded-2xl border border-[#8FFF4A]/30 bg-[#8FFF4A]/10 p-3 text-sm">{notice}</div>}

        {rows.length === 0 ? (
          <div className="glass card mt-6 p-6">
            <p className="font-head text-xl font-extrabold">No certifications in the queue</p>
            <p className="mt-2 text-sm text-[#B9B0D6]">When a contributor creates a digital certificate, it is sent here for final review.</p>
          </div>
        ) : (
          <ul className="mt-6 space-y-3">
            {rows.map((r) => (
              <li key={r.id} className="glass card p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono2 text-[11px] text-[#8FFF4A]">{r.certificateId} · {r.contributorCode}</p>
                    <h2 className="font-head mt-1 text-lg font-extrabold [overflow-wrap:anywhere]">{r.taskName}</h2>
                    <p className="mt-1 text-xs text-[#B9B0D6]">
                      {r.videoId} · {r.packageId} · {r.eligibleHours} eligible hrs
                    </p>
                  </div>
                  <span className="rounded-full bg-white/10 px-2 py-1 text-[10px] font-extrabold">{r.status}</span>
                </div>
                <p className="mt-2 text-xs text-[#8E86AD]">{r.note}</p>
                {r.status === 'queued' ? (
                  <div className="mt-4 flex flex-wrap items-end gap-2">
                    <label className="text-[11px] font-bold text-[#8E86AD]">
                      Allocate eligible hours
                      <input
                        className="mt-1 block w-32"
                        type="number"
                        min={0}
                        step={0.01}
                        value={hours[r.certificateId] ?? String(r.eligibleHours)}
                        onChange={(e) => setHours((p) => ({ ...p, [r.certificateId]: e.target.value }))}
                      />
                    </label>
                    <button type="button" className="btn-lime px-4 py-2 text-sm" onClick={() => act(r, 'approved')}>
                      Approve + allocate
                    </button>
                    <button type="button" className="btn-ghost px-4 py-2 text-sm" onClick={() => act(r, 'held')}>
                      Hold
                    </button>
                    <Link to={r.verifyPath} className="btn-ghost px-4 py-2 text-sm">
                      Vis certificate
                    </Link>
                  </div>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <p className="text-sm font-bold">
                      {r.status === 'approved' ? `${r.allocatedHours} eligible hours allocated` : 'Held'}
                    </p>
                    <Link to={r.verifyPath} className="text-sm font-extrabold text-[#8FFF4A]">
                      Vis certificate
                    </Link>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        <p className="mt-8 flex items-center justify-center gap-2 text-center text-xs text-[#8E86AD]">
          <BadgeCheck size={14} /> Eligible hours only · never owed · no cash-out · buyer hidden
        </p>
      </div>
    </div>
  );
}
