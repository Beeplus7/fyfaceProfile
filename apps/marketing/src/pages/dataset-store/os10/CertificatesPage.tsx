import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BadgeCheck, ExternalLink, ShieldCheck } from 'lucide-react';
import { evidenceHref, listEvidence } from '../../../lib/os10/evidenceCert';
import { listAdminReviews } from '../../../lib/os10/adminReview';
import './os10.css';

export default function CertificatesPage() {
  const [sp] = useSearchParams();
  const code = sp.get('user') || '';
  const [copied, setCopied] = useState('');
  const rows = useMemo(() => listEvidence(code || undefined), [code]);
  const reviews = useMemo(() => listAdminReviews(), []);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  function vis(path: string) {
    return path.startsWith('http') ? path : `${origin}${path}`;
  }

  function copyLink(path: string, id: string) {
    const url = vis(path);
    void navigator.clipboard?.writeText(url).then(() => {
      setCopied(id);
      window.setTimeout(() => setCopied(''), 1400);
    });
  }

  return (
    <div className="px-os10 relative">
      <div className="mx-auto max-w-[1280px] px-4 pb-16 pt-6 sm:px-6">
        <p className="text-[11px] font-bold tracking-[0.18em] text-white/60">OS 10 · SAVED DIGITAL CERTIFICATES</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-head text-[clamp(1.6rem,3.4vw,2.35rem)] font-extrabold leading-tight">Processed certifications</h1>
            <p className="mt-1 max-w-xl text-sm text-[#B9B0D6]">Saved digital certificates from Legal Proof. Open the vis link or QR page. Admin review status sits with each record.</p>
          </div>
          <Link to="/dataset-store/os10" className="btn-lime px-4 py-2 text-sm">
            Create certification
          </Link>
        </div>

        {rows.length === 0 ? (
          <div className="glass card mt-6 p-6">
            <p className="font-head text-xl font-extrabold">No saved certificates yet</p>
            <p className="mt-2 text-sm text-[#B9B0D6]">Walk the Legal Proof wizard and tap Create certification. The full digital record lands here with a vis link.</p>
          </div>
        ) : (
          <ul className="mt-6 grid gap-4 lg:grid-cols-2">
            {rows.map((c) => {
              const href = c.verifyPath || evidenceHref(c);
              const url = vis(href);
              const rev = reviews.find((r) => r.certificateId === c.certificateId);
              return (
                <li key={c.certificateId} className="glass card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono2 text-[11px] text-[#8FFF4A]">{c.certificateId}</p>
                      <h2 className="font-head mt-1 text-lg font-extrabold [overflow-wrap:anywhere]">{c.taskName}</h2>
                      <p className="mt-1 text-xs text-[#B9B0D6]">
                        {c.videoId} · {c.packageId} · {c.contributorCode}
                      </p>
                    </div>
                    <span className="rounded-full bg-white/10 px-2 py-1 text-[10px] font-extrabold">
                      {rev?.status === 'approved' ? 'Admin approved' : rev?.status === 'held' ? 'Admin held' : 'Admin queued'}
                    </span>
                  </div>
                  <p className="mt-3 break-all text-[11px] text-[#8E86AD]">{url}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link to={href} className="btn-lime inline-flex items-center gap-1 px-3 py-2 text-xs">
                      <ShieldCheck size={14} /> Open certificate
                    </Link>
                    <a href={url} className="btn-ghost inline-flex items-center gap-1 px-3 py-2 text-xs" target="_blank" rel="noreferrer">
                      <ExternalLink size={14} /> Vis link
                    </a>
                    <button type="button" onClick={() => copyLink(href, c.certificateId)} className="btn-ghost px-3 py-2 text-xs">
                      {copied === c.certificateId ? 'Copied' : 'Copy vis link'}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <p className="mt-8 flex items-center justify-center gap-2 text-center text-xs text-[#8E86AD]">
          <BadgeCheck size={14} /> Evidence records only · vis link reopens the digital certificate
        </p>
      </div>
    </div>
  );
}
