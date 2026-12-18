import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, BadgeCheck, Download, FileText, QrCode, ShieldCheck } from 'lucide-react';
import { buildEvidence, chainFromHandoff, evidenceHref, evidenceJson, loadEvidence, qrSrc, type EvidenceCert } from '../../../lib/os10/evidenceCert';
import { loadLegalHandoff } from '../../../lib/os10/legalHandoff';
import { listAdminReviews } from '../../../lib/os10/adminReview';
import '../os08/blueprint.css';

function tone(v: string): { bg: string; fg: string } {
  const s = v.toLowerCase();
  if (s.includes('verif') || s.includes('accept') || s.includes('complet') || s.includes('packed') || s.includes('issued') || s.includes('confirm') || s.includes('pass') || s.includes('approv')) {
    return { bg: 'rgba(143,255,74,.16)', fg: '#8FFF4A' };
  }
  if (s.includes('queue') || s.includes('pending') || s.includes('eligible')) return { bg: 'rgba(255,230,0,.16)', fg: '#FFE600' };
  return { bg: 'rgba(255,255,255,.08)', fg: '#F6F3FF' };
}

function Field({ k, v }: { k: string; v: string }) {
  const t = tone(v);
  return (
    <div className="glass p-4">
      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8E86AD]">{k}</p>
      <p className="mt-1.5 text-sm font-bold [overflow-wrap:anywhere]" style={{ color: t.fg }}>
        {v}
      </p>
    </div>
  );
}

function resolveEvidence(id: string | null): EvidenceCert | null {
  const saved = loadEvidence(id);
  if (saved) return saved;
  const h = loadLegalHandoff();
  if (!h) return null;
  return buildEvidence(h, chainFromHandoff(h));
}

export default function EvidencePage() {
  const [sp] = useSearchParams();
  const cert = useMemo(() => resolveEvidence(sp.get('id')), [sp]);
  const review = cert ? listAdminReviews().find((r) => r.certificateId === cert.certificateId) : null;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const visPath = cert ? cert.verifyPath || evidenceHref(cert) : '';
  const verifyUrl = visPath ? `${origin}${visPath}` : '';

  function downloadJson() {
    if (!cert) return;
    const blob = new Blob([evidenceJson(cert)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${cert.certificateId}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  if (!cert) {
    return (
      <main className="mx-auto max-w-[1280px] px-4 pb-16 pt-6 sm:px-6">
        <p className="text-[11px] font-bold tracking-[0.18em] text-white/60">OS 10 · DIGITAL CERTIFICATE</p>
        <h1 className="font-head mt-2 text-[clamp(1.6rem,3.4vw,2.35rem)] font-bold">No certificate yet</h1>
        <p className="mt-2 max-w-xl text-sm text-[#B9B0D6]">Finish the Legal Proof wizard with MICA — Create certification writes the full digital record and queues main-system admin review.</p>
        <Link to="/dataset-store/os10" className="mt-6 inline-flex items-center gap-1 rounded-full px-5 py-2.5 text-sm font-extrabold text-[#0B0B1E]" style={{ background: '#8FFF4A' }}>
          Open Legal Proof <ArrowRight size={14} />
        </Link>
      </main>
    );
  }

  const adminLabel = review?.status === 'approved' ? `Approved · ${review.allocatedHours} eligible hrs` : review?.status === 'held' ? 'Held by admin' : 'Queued for admin review';
  const process = cert.process?.length
    ? cert.process
    : [
        { step: 'Legal proof', os: 'OS 10', status: 'Issued', detail: cert.certificateId },
        { step: 'Admin review', os: 'Admin', status: 'Queued', detail: 'Final review + eligible-hours allocation' },
      ];
  const rows: [string, string][] = [
    ['Capture', `${cert.videoId} · original kept`],
    ['QA', 'Accepted · gates Pass'],
    ['Packaging', `${cert.packageId} · ${cert.packageName || cert.taskName}`],
    ['Delivery', `${cert.deliveryId || '—'} · checksum checked`],
    ['Licence', `${cert.licence} · ${cert.licenceScope}`],
    ['Checksum', (cert.checksum || '—').slice(0, 22) + '…'],
    ['Proof chain', `${cert.proofs.length} hashes · Consent→Payment`],
    ['Payment', `${cert.eligibleHours} eligible hours — not claimed as cash`],
  ];

  return (
    <main id="blueprint-print" className="blueprint-page mx-auto max-w-[1280px] px-4 pb-16 pt-6 sm:px-6">
      <p className="text-[11px] font-bold tracking-[0.18em] text-white/60">OS 10 · ACCOUNT STYLE · DIGITAL CERTIFICATE</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-head text-[clamp(1.6rem,3.4vw,2.35rem)] font-bold leading-tight">Digital certification</h1>
          <p className="mt-1 max-w-xl text-sm text-[#B9B0D6]">
            Workforce credential for this production — licence, process data and proof hashes. Evidence record only. Not a court guarantee. Sent to main system admin for final review and eligible-hours allocation.
          </p>
        </div>
        <span className="rounded-full px-3 py-1.5 text-[11px] font-extrabold tracking-wider" style={{ background: 'rgba(143,255,74,.16)', color: '#8FFF4A' }}>
          {cert.verified ? 'Verified' : 'Preview'} · {cert.certificateId}
        </span>
      </div>

      <section className="mt-6 grid items-start gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <article className="glass-strong p-5 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[11px] font-bold tracking-wider text-[#8FFF4A]">{cert.contributorCode}</p>
              <h2 className="font-head mt-1 text-[clamp(1.4rem,3vw,2rem)] font-bold [overflow-wrap:anywhere]">{cert.taskName}</h2>
              <p className="mt-1 text-sm text-[#B9B0D6]">
                {cert.certificateId} · {cert.packageId} · {cert.videoId}
              </p>
            </div>
            <div className="grid w-[120px] flex-none place-items-center rounded-2xl border border-white/12 bg-white/[0.06] p-2">
              {verifyUrl ? (
                <img src={qrSrc(verifyUrl)} alt="Scan to open this certificate" width={96} height={96} className="h-24 w-24 rounded-lg bg-[#0b0b1e]" />
              ) : (
                <QrCode size={36} className="text-white/70" />
              )}
              <span className="mt-1 text-[9px] font-extrabold tracking-wider text-white/40">QR</span>
            </div>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {rows.map(([k, v]) => (
              <Field key={k} k={k} v={v} />
            ))}
          </div>

          <div className="mt-6">
            <div className="flex justify-between text-xs font-bold text-[#8E86AD]">
              <span>Process completeness</span>
              <span>{process.length} / {process.length} recorded</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-[#8FFF4A]" style={{ width: '100%' }} />
            </div>
          </div>
        </article>

        <div className="grid gap-4">
          <article className="glass p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8E86AD]">Production gates</p>
            <ul className="mt-4 space-y-3">
              {process.map((row) => (
                <li key={row.os + row.step} className="flex items-center gap-3 rounded-2xl bg-white/5 px-3 py-3">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-[#8FFF4A]">
                    {row.os === 'Admin' ? <BadgeCheck size={16} /> : <ShieldCheck size={16} />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[11px] text-[#8E86AD]">
                      {row.os} · {row.step}
                    </span>
                    <span className="block text-sm font-bold">{row.status}</span>
                    <span className="block text-[11px] text-[#8E86AD] [overflow-wrap:anywhere]">{row.detail}</span>
                  </span>
                </li>
              ))}
            </ul>
          </article>

          <article className="glass p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8E86AD]">Main system admin</p>
            <p className="mt-2 text-sm font-extrabold" style={{ color: tone(adminLabel).fg }}>
              {adminLabel}
            </p>
            <p className="mt-1 text-xs text-[#B9B0D6]">{review?.note || 'Queued for final review and eligible-hours allocation. Never owed. No cash-out.'}</p>
          </article>

          <div className="no-print flex flex-wrap gap-2">
            <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-full px-5 py-2.5 text-sm font-extrabold text-[#0B0B1E]" style={{ background: '#8FFF4A' }}>
              <Download size={14} /> Download PDF
            </button>
            <button type="button" onClick={downloadJson} className="inline-flex items-center gap-1 rounded-full border border-white/15 px-5 py-2.5 text-sm font-bold">
              <FileText size={14} /> Save certificate
            </button>
            <Link to="/dataset-store/os10/certificates" className="rounded-full bg-white px-5 py-2.5 text-sm font-bold text-[#0B0B1E]">
              Saved certs
            </Link>
            <Link to="/dataset-store/os10" className="rounded-full border border-white/15 px-5 py-2.5 text-sm font-bold">
              Legal Proof
            </Link>
          </div>
        </div>
      </section>

      <section className="glass-strong mt-6 p-5 sm:p-7">
        <h3 className="font-head text-xl font-bold">Legal content · licences</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {(cert.legal || []).map((block) => (
            <article key={block.title} className="glass p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8E86AD]">{block.title}</p>
              <p className="mt-2 text-sm leading-relaxed text-[#F6F3FF]">{block.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="glass mt-4 p-5 sm:p-7">
        <h3 className="font-head text-xl font-bold">Digital proof of production</h3>
        <p className="mt-1 text-sm text-[#B9B0D6]">Hashes only. No personal data. Scan the QR or open the vis link to reopen this page.</p>
        <ol className="mt-4 space-y-2">
          {cert.proofs.map((p) => (
            <li key={p.proofId} className="rounded-2xl bg-white/5 px-4 py-3">
              <p className="text-[11px] font-bold text-[#8FFF4A]">
                {p.type} · {p.proofId}
              </p>
              <p className="mt-1 font-mono2 text-[11px] [overflow-wrap:anywhere] text-[#B9B0D6]">{p.hash}</p>
            </li>
          ))}
        </ol>
        <p className="mt-4 break-all text-[11px] text-[#8E86AD]">{verifyUrl}</p>
        <a href={verifyUrl} className="mt-2 inline-block text-sm font-extrabold text-[#8FFF4A]">
          Visible verify link
        </a>
      </section>

      <p className="mt-8 text-center text-xs text-[#8E86AD]">
        Contributor sees own MF-XXXX data only. Earn is spend-only, no cash-out. Evidence record — not a court guarantee.
      </p>
    </main>
  );
}
