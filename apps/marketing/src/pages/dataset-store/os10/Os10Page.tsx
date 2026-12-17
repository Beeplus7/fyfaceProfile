import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { buildEvidence, chainFromHandoff, evidenceHref, listEvidence, saveEvidence, type EvidenceCert } from '../../../lib/os10/evidenceCert';
import { loadLegalHandoff, saveLegalHandoff, type LegalHandoff } from '../../../lib/os10/legalHandoff';
import { submitAdminReview } from '../../../lib/os10/adminReview';
import { writeUprmEvent } from '../../../lib/uprm/db';
import { getCertificates, getProofs } from '../../../lib/os10/db';
import { verifyChain } from '../../../lib/os10/proof';
import { buildSeedProofs } from '../../../lib/os10/seed';
import type { LegalCertificate, LegalProof } from '../../../lib/os10/schema';
import ProofWizard from './ProofWizard';
import type { Lang } from './legalCopy';
import { pipelineHandoffFromUrl } from '../../../lib/pipeline/handoffFromUrl';
import PipelineTaskGate from '../shared/PipelineTaskGate';
import SystemPipelineRibbon from '../shared/SystemPipelineRibbon';
import './os10.css';

type ChainRow = {
  key: string;
  packageCode: string;
  taskName: string;
  proofs: LegalProof[];
  fromPay: boolean;
  preview: boolean;
};

function hideBuyer(p: LegalProof): LegalProof {
  return { ...p, buyerCompany: '[Buyer]' };
}

const SEED = buildSeedProofs([], [], []);
const SEED_PROOFS = SEED.proofs.map(hideBuyer);
const SEED_CERTS = SEED.certificates;

function groupChains(proofs: LegalProof[], preview: boolean): ChainRow[] {
  const map = new Map<string, LegalProof[]>();
  for (const p of proofs) {
    const k = p.packageCode || p.packageId || p.dataset;
    map.set(k, [...(map.get(k) || []), p]);
  }
  return [...map.entries()].map(([packageCode, rows]) => {
    const ordered = [...rows].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return {
      key: packageCode,
      packageCode,
      taskName: ordered[0]?.datasetLabel || packageCode,
      proofs: ordered,
      fromPay: false,
      preview,
    };
  });
}

function SavedCertsPanel({ contributorCode }: { contributorCode: string }) {
  const saved = listEvidence(contributorCode);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return (
    <div className="glass card p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold text-[#8E86AD]">SAVED CERTIFICATES</p>
        <Link to="/dataset-store/os10/certificates" className="text-[11px] font-extrabold text-[#8FFF4A]">
          Open vault
        </Link>
      </div>
      {saved.length === 0 ? (
        <p className="mt-2 text-[11px] text-[#8E86AD]">Create certification to store the vis link here.</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {saved.slice(0, 4).map((c) => {
            const href = c.verifyPath || evidenceHref(c);
            return (
              <li key={c.certificateId}>
                <Link to={href} className="block rounded-xl bg-white/5 p-2 hover:bg-white/10">
                  <span className="block text-[11px] font-extrabold text-[#8FFF4A]">{c.certificateId}</span>
                  <span className="block truncate text-[10px] text-[#B9B0D6]">{c.taskName}</span>
                  <span className="mt-1 block truncate text-[10px] text-white/40">{origin}{href}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function fromHandoff(h: LegalHandoff): ChainRow {
  const proofs = chainFromHandoff(h).map(hideBuyer);
  return {
    key: 'LEGAL-HANDOFF',
    packageCode: h.packageId || h.videoId,
    taskName: h.taskName,
    proofs,
    fromPay: true,
    preview: true,
  };
}

export default function Os10Page() {
  const [params] = useSearchParams();
  const preferCode = params.get('user') || params.get('contributor') || 'MF-859411';
  const [rows, setRows] = useState<LegalProof[]>([]);
  const [certs, setCerts] = useState<LegalCertificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [handoff, setHandoff] = useState<LegalHandoff | null>(() => loadLegalHandoff());
  const [selectedId, setSelectedId] = useState(() => {
    const q = params.get('id') || params.get('package') || '';
    const h = loadLegalHandoff();
    if (!q || q === 'legal-handoff') return h ? 'LEGAL-HANDOFF' : '';
    return q;
  });
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [lang, setLang] = useState<Lang>('en');

  const polish = rows.length === 0;
  const received = handoff ? fromHandoff(handoff) : null;

  const all = useMemo(() => {
    const src = groupChains(rows.length ? rows : SEED_PROOFS, polish);
    const extra = received ? [received] : [];
    const rest = src.filter((c) => !extra.some((e) => e.key === c.key || (e.packageCode && e.packageCode === c.packageCode && e.fromPay)));
    return [...extra, ...rest];
  }, [rows, polish, received]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((c) => !q || `${c.packageCode} ${c.taskName} ${c.proofs.map((p) => p.proofId).join(' ')}`.toLowerCase().includes(q));
  }, [all, query]);

  const current = filtered.find((c) => c.key === selectedId) || all.find((c) => c.key === selectedId) || filtered[0] || all[0];
  const liveCerts = polish ? SEED_CERTS : certs;
  const selectedCert =
    liveCerts.find((c) => c.packageCode === current?.packageCode || c.packageId === current?.proofs[0]?.packageId) || null;
  const currentHandoff = current?.fromPay ? handoff : null;

  async function reload() {
    try {
      const actor = { role: 'contributor' as const, id: preferCode };
      const [proofs, certificates] = await Promise.all([getProofs(actor), getCertificates(actor)]);
      setRows(proofs.map(hideBuyer));
      setCerts(certificates);
      setApiError(null);
    } catch (e: unknown) {
      setApiError(e instanceof Error ? e.message : 'Records unavailable');
    }
    setLoading(false);
  }

  useEffect(() => {
    void reload();
    const h = loadLegalHandoff();
    setHandoff(h);
    const q = params.get('id') || params.get('package') || '';
    if (h && (!q || q === 'legal-handoff')) setSelectedId('LEGAL-HANDOFF');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onVerify() {
    if (!current) throw new Error('No chain to verify.');
    return verifyChain(current.proofs);
  }

  async function onIssue(): Promise<EvidenceCert> {
    if (!current) throw new Error('No chain to certify.');
    setBusy(true);
    try {
      const h: LegalHandoff =
        currentHandoff || {
          videoId: current.proofs.find((p) => p.proofType === 'Capture')?.linkedId || current.packageCode,
          taskId: current.packageCode,
          taskName: current.taskName,
          contributorCode: current.proofs[0]?.ownerCode || preferCode,
          durationSec: Math.round((current.proofs[0]?.totalDurationHours || 0.03) * 3600),
          packageId: current.packageCode,
          packageUuid: current.proofs[0]?.packageId || current.packageCode,
          packageName: current.taskName,
          licence: current.proofs[0]?.licence || 'Non-exclusive',
          licenceScope: 'AI training, worldwide, no redistribution unless licensed',
          deliveryId: current.proofs.find((p) => p.proofType === 'Delivery')?.linkedId || '',
          invoiceId: current.proofs.find((p) => p.proofType === 'Payment')?.linkedId || '',
          certificateId: selectedCert?.certificateId || '',
          checksum: current.proofs[0]?.manifestChecksum || 'sha256:preview',
          eligibleHours: current.proofs[0]?.totalDurationHours || 0.03,
          receivedAt: current.proofs[0]?.createdAt || new Date().toISOString(),
        };
      saveLegalHandoff(h);
      const evidence = buildEvidence(h, current.proofs);
      saveEvidence(evidence);
      submitAdminReview(evidence);
      try {
        await writeUprmEvent(h.contributorCode || preferCode, 'contributor', 'certified', evidence.certificateId);
      } catch {
        /* REST down — admin queue is still local */
      }
      if (!polish && !current.preview) await pipelineHandoffFromUrl(params, 'legal_proof');
      setNotice(
        polish || current.preview
          ? `Preview — ${evidence.certificateId} created and queued for main system admin.`
          : `${evidence.certificateId} created. Sent to main system admin for final review and eligible-hours allocation.`,
      );
      return evidence;
    } finally {
      setBusy(false);
    }
  }

  if (!current) {
    return (
      <div className="px-os10 mx-auto max-w-[1280px] px-4 py-16">
        <p className="font-display text-2xl font-bold">{loading ? 'Opening legal proof…' : apiError || 'No proof chains yet.'}</p>
        <Link to="/dataset-store/os09" className="mt-4 inline-block text-sm font-bold text-[#8FFF4A]">
          Open Wallet
        </Link>
      </div>
    );
  }

  const proofMain = (
    <div className="px-os10 relative">
      <div className="mx-auto max-w-[1280px] px-4 pb-16 pt-6 sm:px-6">
        <p className="text-[11px] font-bold tracking-[0.18em] text-white/60">OS 10 · LEGAL PROOF</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-[clamp(1.6rem,3.4vw,2.35rem)] font-extrabold leading-tight">Legal Proof Wizard</h1>
            <p className="mt-1 max-w-xl text-sm text-[#B9B0D6]">MICA walks your Consent → Payment chain. Hashes and codes only. Evidence record — not a court guarantee.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {polish ? (
              <span className="rounded-full px-3 py-1.5 text-[11px] font-extrabold tracking-wider" style={{ background: 'rgba(255,230,0,.16)', color: '#FFE600' }}>
                Preview
              </span>
            ) : null}
            <Link to="/dataset-store/os09" className="btn-ghost px-3 py-2 text-xs">
              Wallet
            </Link>
            <Link to="/dataset-store/os10/certificates" className="btn-ghost px-3 py-2 text-xs">
              Saved certs
            </Link>
          </div>
        </div>

        {apiError && (
          <div className="mt-3 rounded-2xl border border-orange-500/30 bg-orange-500/10 p-3 text-sm">
            {polish ? 'Postgres REST unavailable — legal wizard is open on seed preview. ' : ''}
            {apiError}
          </div>
        )}
        {notice && <div className="mt-3 rounded-2xl border border-[#FFE600]/40 bg-[#FFE600]/10 p-3 text-sm">{notice}</div>}

        <div className="mt-4 grid gap-4 lg:grid-cols-[280px_1fr] lg:items-start">
          <aside className="space-y-3">
            <div className="flex items-end justify-between">
              <h2 className="font-display text-lg font-extrabold">Your chains</h2>
              <span className="rounded-full bg-white/10 px-2 py-1 text-[11px] font-bold">{all.length}</span>
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-[#8E86AD]" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search PKG / PRF" className="!pl-9" aria-label="Search proof chains" />
            </div>
            <div className="space-y-2">
              {filtered.map((c) => {
                const active = c.key === current.key;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setSelectedId(c.key)}
                    className={`w-full rounded-2xl p-3 text-left ${active ? 'glass ring-2 ring-[#8FFF4A]' : 'glass hover:bg-white/10'}`}
                  >
                    <div className="flex justify-between gap-2">
                      <span className="font-mono2 text-[11px] text-[#8E86AD]">{c.packageCode}</span>
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold">{c.proofs.length} proofs</span>
                    </div>
                    <p className="mt-1 text-sm font-semibold [overflow-wrap:anywhere]">{c.taskName}</p>
                    <p className="mt-1 text-[11px] text-[#8E86AD]">{c.proofs.map((p) => p.proofType).join(' → ')}</p>
                    {c.fromPay && <p className="mt-2 text-[11px] font-extrabold text-[#8FFF4A]">Received from Payment</p>}
                  </button>
                );
              })}
              {filtered.length === 0 && <p className="text-sm text-[#8E86AD]">No chains match this search.</p>}
            </div>
            <div className="glass card p-3">
              <p className="text-[11px] font-bold text-[#8E86AD]">CONTRIBUTOR</p>
              <p className="font-display mt-1 font-extrabold">{preferCode}</p>
              <p className="mt-2 text-[11px] text-[#8E86AD]">Hashes + codes + timestamps. No name or face. Buyer hidden. Eligible hours only.</p>
            </div>
            <SavedCertsPanel contributorCode={preferCode} />
          </aside>

          <ProofWizard
            key={`${current.key}-${current.proofs.length}`}
            taskName={current.taskName}
            packageCode={current.packageCode}
            contributorCode={current.proofs[0]?.ownerCode || preferCode}
            chain={current.proofs}
            cert={selectedCert}
            lang={lang}
            busy={busy}
            receivedFromPay={current.fromPay}
            preview={current.preview}
            handoff={currentHandoff}
            onLang={setLang}
            onVerify={onVerify}
            onIssue={onIssue}
          />
        </div>

        <p className="mt-8 text-center text-xs text-[#8E86AD]">OS 10 Legal Proof Wizard · evidence record only — not a court guarantee · eligible hours, never owed.</p>
      </div>
    </div>
  );

  if (polish) return proofMain;

  return (
    <PipelineTaskGate osNum={10}>
      {(ctx) => (
        <>
          <SystemPipelineRibbon ctx={ctx} osNum={10} />
          {proofMain}
        </>
      )}
    </PipelineTaskGate>
  );
}
