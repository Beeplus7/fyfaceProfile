/** Wired from Downloads/Myface+Os+10+Legal.tar.gz App.tsx — UI kept, records API → VPS Postgres. */
import React, { useEffect, useMemo, useState } from 'react';
import { ShieldCheck, Hash, FileCheck2, Link2, Search, ChevronDown, ChevronUp, Lock, Eye, Plus, RefreshCw, CircleCheck, CircleAlert, Ban, Database, Fingerprint } from 'lucide-react';
import type { Actor } from '../../../lib/os04/schema';
import { GENESIS } from '../../../lib/os10/schema';
import type { LegalCertificate, LegalProof } from '../../../lib/os10/schema';
import {
  createProofInDb,
  getCertificates,
  getEligibleObjects,
  getProofs,
  issueCertificateInDb,
  revokeCertificateInDb,
  revokeProofInDb,
  seedIfEmpty as seedDb,
  verifyChainInDb,
} from '../../../lib/os10/db';
import { hashProof, linkedTypeFor, manifestChecksumOf, codesOf } from '../../../lib/os10/proof';
import type { DatasetPackage } from '../../../lib/os07/schema';
import './os10.css';

type ProofType = 'Consent' | 'Capture' | 'QA' | 'Package' | 'Delivery' | 'Payment';
type LinkedType = 'Package' | 'Delivery' | 'Payment';
type Status = 'Verified' | 'Tampered' | 'Revoked';
type Role = 'Contributor' | 'Buyer' | 'Admin';
interface Proof {
  id?: string;
  proofId: string;
  linkedType: LinkedType;
  linkedId: string;
  proofType: ProofType;
  hash: string;
  previousHash: string;
  manifestChecksum: string;
  status: Status;
  createdAt: string;
  dataset: string;
  datasetLabel: string;
  ownerRole: 'Contributor' | 'Buyer';
  ownerCode: string;
  tamperReason?: string;
  packageUuid?: string;
  codes?: string;
  videoCount?: number;
}
interface Eligible {
  id: string;
  type: LinkedType;
  state: string;
  dataset: string;
  uuid: string;
  packageUuid: string;
}

const FALLBACK_LABEL: Record<string, string> = {
  'PKG-003': 'Ankara-50',
  'PKG-002': 'Brake-200',
  'PKG-001': 'Jollof-100',
  'PKG-TAMPER': 'Tampered example',
};

function actorOf(role: Role): Actor {
  if (role === 'Admin') return { role: 'admin', id: 'ADMIN-001' };
  if (role === 'Buyer') return { role: 'buyer', id: 'B-014' };
  return { role: 'contributor', id: 'MF-0001' };
}

function toUi(p: LegalProof): Proof {
  return {
    id: p.id,
    proofId: p.proofId,
    linkedType: p.linkedType,
    linkedId: p.linkedId,
    proofType: p.proofType,
    hash: p.hash,
    previousHash: p.previousHash,
    manifestChecksum: p.manifestChecksum,
    status: p.status,
    createdAt: p.createdAt,
    dataset: p.packageCode || p.dataset,
    datasetLabel: FALLBACK_LABEL[p.packageCode] || p.datasetLabel,
    ownerRole: p.ownerRole,
    ownerCode: p.ownerCode,
    tamperReason: p.tamperReason,
    packageUuid: p.packageId,
    codes: p.codes,
    videoCount: p.videoCount,
  };
}

export default function Os10Page() {
  const [role, setRole] = useState<Role>('Admin');
  const [proofs, setProofs] = useState<Proof[]>([]);
  const [certs, setCerts] = useState<LegalCertificate[]>([]);
  const [packages, setPackages] = useState<DatasetPackage[]>([]);
  const [eligible, setEligible] = useState<Eligible[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'All' | ProofType>('All');
  const [selectedId, setSelectedId] = useState<string>('PRF-016');
  const [linkedChoice, setLinkedChoice] = useState('');
  const [proofType, setProofType] = useState<ProofType>('Package');
  const [previewHash, setPreviewHash] = useState<string | null>(null);
  const [previewPrev, setPreviewPrev] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [seedResult, setSeedResult] = useState<{ saved: number; remaining: number; error: string | null; reloadError: string | null } | null>(null);
  const [createMsg, setCreateMsg] = useState<string | null>(null);
  const [verifyInput, setVerifyInput] = useState('PRF-016');
  const [verifyResult, setVerifyResult] = useState<{ proof: Proof; ok: boolean; reason: string } | null>(null);
  const [certGenerated, setCertGenerated] = useState(false);
  const [schemaOpen, setSchemaOpen] = useState(false);
  const [revokeMsg, setRevokeMsg] = useState<string | null>(null);

  const reloadRecords = async () => {
    const actor = actorOf(role);
    const [rows, certificates, objects] = await Promise.all([getProofs(actor), getCertificates(actor), getEligibleObjects(actor)]);
    const list = rows.map(toUi).sort((a, b) => a.proofId.localeCompare(b.proofId));
    setProofs(list);
    setCerts(certificates);
    setPackages(objects.packages);
    const items: Eligible[] = [
      ...objects.packages.map((p) => ({
        id: p.packageId, type: 'Package' as const, state: p.status, dataset: p.packageId, uuid: p.id, packageUuid: p.id,
      })),
      ...objects.deliveries.map((d) => ({
        id: d.deliveryId, type: 'Delivery' as const, state: d.status, dataset: d.packageCode, uuid: d.id, packageUuid: d.packageId,
      })),
      ...objects.payments.map((p) => ({
        id: p.paymentId, type: 'Payment' as const, state: p.status, dataset: p.packageCode, uuid: p.id, packageUuid: p.packageId,
      })),
    ];
    setEligible(items);
    if (!linkedChoice && items[0]) setLinkedChoice(items[0].id);
    return list;
  };

  useEffect(() => {
    (async () => {
      try {
        const seed = await seedDb();
        if (seed.seeded) setSeedResult({ saved: seed.proofs, remaining: 0, error: null, reloadError: null });
        const list = await reloadRecords();
        if (list[0]) setSelectedId(list[list.length - 1]?.proofId || list[0].proofId);
        setApiError(null);
      } catch (e: unknown) {
        setApiError(e instanceof Error ? e.message : 'Records API unavailable');
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (loading) return;
    reloadRecords().catch((e) => setApiError(e instanceof Error ? e.message : String(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role]);

  const visible = useMemo(
    () => proofs.filter((p) => filter === 'All' || p.proofType === filter),
    [proofs, role, filter],
  );
  const selected = proofs.find((p) => p.proofId === selectedId) || visible[0];
  const chainFor = (dataset: string) => proofs.filter((p) => p.dataset === dataset).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const selectedChain = selected ? chainFor(selected.dataset) : [];
  const chainOk = (dataset: string) => {
    const c = chainFor(dataset);
    if (!c.length) return false;
    return c.every((p) => p.status === 'Verified') && c[0].previousHash === GENESIS && c.every((p, i) => i === 0 || p.previousHash === c[i - 1].hash);
  };
  const selectedChainVerified = selected ? chainOk(selected.dataset) : false;
  const selectedPkg = packages.find((p) => p.id === selected?.packageUuid || p.packageId === selected?.dataset);
  const selectedCert = certs.find((c) => c.packageId === selected?.packageUuid || c.packageCode === selected?.dataset);
  const linked = eligible.find((e) => e.id === linkedChoice) || eligible[0];
  const linkedPkg = packages.find((p) => p.id === linked?.packageUuid || p.packageId === linked?.dataset);

  const generateHash = () => {
    if (!linked || !linkedPkg) {
      setCreateMsg('Select a Sealed / Delivered package, Confirmed delivery or Released payment.');
      return;
    }
    const chain = chainFor(linked.dataset);
    const prev = chain.length ? chain[chain.length - 1].hash : GENESIS;
    const now = new Date().toISOString();
    const checksum = manifestChecksumOf(linkedPkg);
    const codes = codesOf(linkedPkg);
    const linkedId = linked.id;
    const hash = hashProof(prev, linkedId, proofType, checksum, now, codes);
    setPreviewHash(hash);
    setPreviewPrev(prev);
    setCreateMsg(`Preview · manifest checksum ${checksum.slice(0, 16)}…`);
  };

  const createProof = async () => {
    if (!linked) return;
    setBusy(true);
    setCreateMsg(null);
    try {
      const created = await createProofInDb(linked.packageUuid, linkedTypeFor(proofType), linked.id, proofType);
      await reloadRecords();
      setSelectedId(created.proofId);
      setCreateMsg(`${created.proofId} saved to os10_legal_proofs.`);
      setPreviewHash(null);
    } catch (e: unknown) {
      setCreateMsg(`Not saved: ${e instanceof Error ? e.message : String(e)}`);
    }
    setBusy(false);
  };

  const doVerify = async () => {
    const q = verifyInput.trim();
    const p = proofs.find((x) => x.proofId === q || x.hash === q);
    if (!p) {
      setVerifyResult(null);
      return;
    }
    try {
      const v = await verifyChainInDb(p.packageUuid || p.dataset);
      const ok = v.verified && p.status === 'Verified';
      let reason = 'Hash chain, manifest checksum and timestamps check out.';
      if (p.status === 'Revoked') reason = 'Certificate / proof revoked by Admin.';
      else if (p.status === 'Tampered') reason = p.tamperReason || 'Stored status is not Verified.';
      else if (!v.verified) reason = v.failures.join(' · ') || 'Chain did not verify.';
      setVerifyResult({ proof: p, ok, reason });
      setSelectedId(p.proofId);
    } catch (e: unknown) {
      setVerifyResult({ proof: p, ok: false, reason: e instanceof Error ? e.message : String(e) });
    }
  };

  const generateCert = async () => {
    if (!selected?.packageUuid) return;
    setBusy(true);
    try {
      await issueCertificateInDb(selected.packageUuid);
      await reloadRecords();
      setCertGenerated(true);
      setCreateMsg(`Certificate issued for ${selected.datasetLabel}.`);
    } catch (e: unknown) {
      setCertGenerated(false);
      setCreateMsg(`Certificate not saved: ${e instanceof Error ? e.message : String(e)}`);
    }
    setBusy(false);
  };

  const revoke = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      const cert = certs.find((c) => c.packageId === selected.packageUuid && c.status === 'Issued');
      if (cert) {
        await revokeCertificateInDb(cert.id, 'ADMIN-001', 'Revoked by Admin');
        setRevokeMsg(`${cert.certificateId} revoked.`);
      } else if (selected.id) {
        await revokeProofInDb(selected.id, 'ADMIN-001', 'Revoked by Admin');
        setRevokeMsg(`${selected.proofId} revoked.`);
      }
      await reloadRecords();
    } catch (e: unknown) {
      setRevokeMsg(`Revoke failed: ${e instanceof Error ? e.message : String(e)}`);
    }
    setBusy(false);
  };

  const filters: ('All' | ProofType)[] = ['All', 'Consent', 'Capture', 'QA', 'Package', 'Delivery', 'Payment'];
  const certVideos = selectedCert?.videoCount || selectedPkg?.videoCount || selectedChain[0]?.videoCount || '—';
  const certHours =
    selectedCert?.totalDurationHours ??
    (selectedPkg ? Math.round(((selectedPkg.totalDurationSec || 0) / 3600) * 100) / 100 : undefined);
  const certCodes = selectedChain.map((p) => p.ownerCode).filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(' · ') || 'MF-XXXX';

  return (
    <div data-safe-area-inset-root style={{ boxSizing: 'border-box', paddingTop: 'var(--safe-area-inset-top)', minHeight: '100vh', background: '#050505' }} className="px-os10 overflow-x-clip">
      <div className="max-w-[1480px] mx-auto px-3 sm:px-5 pb-8">
        <header className="flex flex-wrap items-center gap-3 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#FFE600] text-black grid place-items-center font-head font-extrabold text-xl shrink-0">M</div>
            <div className="min-w-0"><div className="text-[11px] tracking-[0.18em] text-zinc-400 font-mono2">MYFACE PHYSICAL AI DATA EXCHANGE × AiKOVA</div><div className="font-head font-extrabold text-lg leading-tight">OS 10 — Legal Proof</div></div>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs bg-white/10 border border-white/15 rounded-full px-3 py-1.5"><span className="w-2 h-2 rounded-full bg-[#8FFF4A] inline-block" />Chain live · OS 04–09 unchanged</span>
            <div className="flex bg-white/10 border border-white/15 rounded-full p-1" role="group" aria-label="View as role">
              {(['Contributor', 'Buyer', 'Admin'] as Role[]).map((r) => (
                <button key={r} onClick={() => setRole(r)} className={`px-3 py-1.5 rounded-full text-xs font-semibold ${role === r ? 'bg-[#FFE600] text-black' : 'text-white'}`}>{r}</button>
              ))}
            </div>
          </div>
        </header>
        <div className="mb-4"><h1 className="font-head font-extrabold leading-[0.95] text-[clamp(2rem,5vw,3.4rem)]">Proof, not <span className="grad-text">promises.</span></h1><p className="text-zinc-400 mt-2 max-w-3xl text-sm sm:text-base">Intelligence before production. Guidance during production. Validated data after production. Guide the objective. Preserve the human behaviour. Validate the evidence.</p></div>
        {apiError && <div className="mb-3 bg-red-500/15 border border-red-500/40 rounded-2xl px-4 py-3 text-sm">Records unavailable: {apiError}. Changes are not saved locally.</div>}
        {seedResult && <div className="mb-3 bg-[#FFE600]/10 border border-[#FFE600]/40 rounded-2xl px-4 py-3 text-sm">Seed: {seedResult.saved} saved · {seedResult.remaining} remaining{seedResult.error ? ` · ${seedResult.error}` : ''}{seedResult.reloadError ? ` · reload: ${seedResult.reloadError}` : ''}</div>}

        <div className="grid gap-4 lg:grid-cols-[330px_minmax(0,1fr)_360px] items-start">
          <section className="glass p-4" aria-label="Proof ledger">
            <div className="flex items-center justify-between"><h2 className="font-head font-bold text-lg">Proof Ledger</h2><span className="font-mono2 text-xs bg-white/10 rounded-full px-2 py-1">{visible.length} shown</span></div>
            <p className="text-xs text-zinc-400 mt-1">Hashes + codes + timestamps only. No names, faces or personal data in proof.</p>
            <div className="flex flex-wrap gap-1.5 mt-3">{filters.map((f) => <button key={f} onClick={() => setFilter(f)} className={`px-2.5 py-1 rounded-full text-xs font-semibold ${filter === f ? 'bg-white text-black' : 'bg-white/10'}`}>{f}</button>)}</div>
            <div className="mt-3 space-y-2 max-h-[560px] overflow-y-auto pr-1">
              {loading && <p className="text-sm text-zinc-400">Loading saved proofs…</p>}
              {!loading && visible.length === 0 && <p className="text-sm text-zinc-400">No proofs for this view.</p>}
              {visible.map((p) => (
                <button key={p.proofId} onClick={() => { setSelectedId(p.proofId); setVerifyInput(p.proofId); }} className={`w-full text-left rounded-2xl border p-3 ${selectedId === p.proofId ? 'border-[#FFE600] bg-[#FFE600]/10' : 'border-white/10 bg-black/30 hover:bg-white/5'}`}>
                  <div className="flex justify-between gap-2"><span className="font-mono2 font-bold text-sm">{p.proofId}</span><span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${p.status === 'Verified' ? 'bg-[#8FFF4A]/20 text-[#8FFF4A]' : p.status === 'Tampered' ? 'bg-red-500/20 text-red-300' : 'bg-zinc-500/30 text-zinc-300'}`}>{p.status}</span></div>
                  <div className="text-xs mt-1 text-zinc-300">{p.datasetLabel} · {p.proofType} Proof · {p.linkedType} {p.linkedId}</div>
                  <div className="font-mono2 text-[10px] text-zinc-500 hash mt-1.5">{p.hash.slice(0, 28)}…</div>
                  <div className="flex justify-between text-[11px] text-zinc-500 mt-1"><span>{new Date(p.createdAt).toLocaleDateString()}</span><span>{p.ownerCode} · [Buyer]</span></div>
                </button>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2 text-xs text-zinc-400"><Link2 size={14} /> Each proof links to its previous hash. <span className="text-[#FFE600] font-mono2">GENESIS → chain</span></div>
          </section>

          <div className="space-y-4 min-w-0">
            <section className="glass p-4 sm:p-5" aria-label="Proof builder">
              <div className="flex items-center gap-2"><Fingerprint className="text-[#FFE600]" /><h2 className="font-head font-bold text-xl">Proof Builder</h2><span className="ml-auto text-xs bg-[#FFE600] text-black font-bold rounded-full px-2 py-1">CENTRE</span></div>
              <p className="text-sm text-zinc-400 mt-1">Select a final-state object. Only Sealed / Delivered packages, Confirmed deliveries and Released payments can create proof.</p>
              <div className="grid sm:grid-cols-2 gap-3 mt-4">
                <label className="text-xs font-semibold">Linked object — final state only<select value={linkedChoice} onChange={(e) => setLinkedChoice(e.target.value)}>{eligible.map((e) => <option key={`${e.type}-${e.id}`} value={e.id}>{e.id} · {e.type} · {e.state} · {e.dataset}</option>)}</select></label>
                <label className="text-xs font-semibold">Proof type<select value={proofType} onChange={(e) => setProofType(e.target.value as ProofType)}>{(['Consent', 'Capture', 'QA', 'Package', 'Delivery', 'Payment'] as ProofType[]).map((t) => <option key={t}>{t}</option>)}</select></label>
              </div>
              <div className="grid sm:grid-cols-2 gap-3 mt-3 text-xs">
                <div className="rounded-2xl bg-black/40 border border-white/10 p-3"><div className="font-bold text-[#8FFF4A] flex gap-1 items-center"><Lock size={13} /> WHAT IS HASHED</div><p className="text-zinc-400 mt-1">Codes + checksums + timestamps + linked object ID + proof type + previous hash.</p></div>
                <div className="rounded-2xl bg-black/40 border border-white/10 p-3"><div className="font-bold text-red-300">WHAT IS NEVER HASHED</div><p className="text-zinc-400 mt-1">Names, faces, personal data. Never in proof or certificate.</p></div>
              </div>
              <div className="flex flex-wrap gap-2 mt-4">
                <button onClick={generateHash} className="bg-[#FFE600] text-black font-bold px-4 py-2.5 rounded-xl flex gap-2 items-center"><Hash size={16} /> Generate hash</button>
                <button onClick={createProof} disabled={!previewHash || busy} className="bg-white text-black font-bold px-4 py-2.5 rounded-xl flex gap-2 items-center"><Plus size={16} /> Create Proof</button>
              </div>
              {previewHash && <div className="mt-3 bg-black/50 border border-[#FFE600]/40 rounded-2xl p-3"><div className="text-xs text-zinc-400">New hash</div><div className="font-mono2 text-xs hash text-[#FFE600]">{previewHash}</div><div className="text-xs text-zinc-400 mt-2">Previous hash</div><div className="font-mono2 text-xs hash text-zinc-300">{previewPrev}</div></div>}
              {createMsg && <p className="text-sm mt-2 text-zinc-300">{createMsg}</p>}
              <p className="text-xs text-zinc-500 mt-2">Payment language: eligible only, never guaranteed. Proof is an evidence record, not a court guarantee.</p>
            </section>

            <section className="glass p-4 sm:p-5" aria-label="Verify proof">
              <div className="flex items-center gap-2"><Search className="text-[#00E5C0]" /><h2 className="font-head font-bold text-xl">Verify</h2></div>
              <div className="flex gap-2 mt-3"><input value={verifyInput} onChange={(e) => setVerifyInput(e.target.value)} placeholder="Paste hash or enter PRF-xxx" aria-label="Hash or proof ID" /><button onClick={doVerify} className="shrink-0 bg-white text-black font-bold px-4 rounded-xl">Verify</button></div>
              {verifyResult && (
                <div className={`mt-3 rounded-2xl border p-3 ${verifyResult.ok ? 'border-[#8FFF4A]/50 bg-[#8FFF4A]/10' : 'border-red-500/50 bg-red-500/10'}`}>
                  <div className="flex gap-2 items-center font-bold">{verifyResult.ok ? <CircleCheck className="text-[#8FFF4A]" /> : <CircleAlert className="text-red-400" />}{verifyResult.ok ? 'Verified — Green' : 'Tampered — Red'}</div>
                  <p className="text-sm mt-1">{verifyResult.reason}</p><p className="font-mono2 text-xs mt-1 hash">{verifyResult.proof.proofId} · {verifyResult.proof.hash}</p>
                </div>
              )}
              {!verifyResult && <p className="text-xs text-zinc-500 mt-2">Checks: previous hash matches · manifest checksum matches · timestamps in order · no tamper.</p>}
              <div className="mt-4"><div className="text-xs font-bold tracking-wide text-zinc-400">CHAIN — {selected?.datasetLabel || '—'}</div>
                <div className="flex flex-wrap items-center gap-1.5 mt-2">{selectedChain.map((p, i) => <React.Fragment key={p.proofId}><button onClick={() => { setSelectedId(p.proofId); setVerifyInput(p.proofId); }} className={`px-2.5 py-1.5 rounded-full text-xs font-mono2 font-bold ${p.proofId === selectedId ? 'bg-[#FFE600] text-black' : p.status === 'Verified' ? 'bg-[#8FFF4A]/20 text-[#8FFF4A]' : 'bg-red-500/20 text-red-300'}`}>{p.proofId}</button>{i < selectedChain.length - 1 && <span className="text-zinc-500">→</span>}</React.Fragment>)}</div>
                <div className="font-mono2 text-[10px] text-zinc-500 hash mt-2">{selectedChain.map((p) => p.hash.slice(0, 8)).join(' → ')}</div>
              </div>
            </section>
          </div>

          <section className="glass p-4 sm:p-5" aria-label="Legal certificate">
            <div className="flex items-center gap-2"><FileCheck2 className="text-[#FFE600]" /><h2 className="font-head font-bold text-xl">Certificate</h2></div>
            <p className="text-sm text-zinc-400 mt-1">For a verified package. MF-XXXX codes only.</p>
            {selected ? (
              <>
                <div className="mt-3 rounded-2xl bg-white text-black p-4">
                  <div className="flex justify-between"><span className="font-head font-extrabold">MYFACE × AiKOVA</span><ShieldCheck className="text-emerald-600" /></div>
                  <div className="text-[11px] tracking-widest text-zinc-500 mt-1">LEGAL PROOF CERTIFICATE</div>
                  <div className="grad-bar h-1.5 rounded-full my-3" />
                  <div className="font-head font-extrabold text-lg leading-tight">{selected.datasetLabel}</div>
                  <div className="text-xs text-zinc-600 mt-1">{selectedCert?.licence || selectedPkg?.licence || 'Commercial — Dataset Licence v2'}</div>
                  <dl className="text-sm mt-3 space-y-1.5">
                    <div className="flex justify-between gap-2"><dt className="text-zinc-500">Package</dt><dd className="font-mono2 font-bold">{selected.linkedType} {selected.linkedId}</dd></div>
                    <div className="flex justify-between gap-2"><dt className="text-zinc-500">Video count</dt><dd className="font-bold">{certVideos}</dd></div>
                    <div className="flex justify-between gap-2"><dt className="text-zinc-500">Duration</dt><dd>{typeof certHours === 'number' ? `${certHours} h` : '—'}</dd></div>
                    <div className="flex justify-between gap-2"><dt className="text-zinc-500">Codes</dt><dd className="font-mono2 text-xs">{certCodes}</dd></div>
                    <div className="flex justify-between gap-2"><dt className="text-zinc-500">Consent</dt><dd className="font-bold">{selectedChain.some((p) => p.proofType === 'Consent') ? 'Verified' : '—'}</dd></div>
                    <div className="flex justify-between gap-2"><dt className="text-zinc-500">QA</dt><dd className="font-bold">{selectedChain.some((p) => p.proofType === 'QA' && p.status === 'Verified') ? 'Passed' : '—'}</dd></div>
                    <div className="flex justify-between gap-2"><dt className="text-zinc-500">Delivery</dt><dd className="font-bold">{selectedChain.some((p) => p.proofType === 'Delivery') ? 'Confirmed' : '—'}</dd></div>
                    <div className="flex justify-between gap-2"><dt className="text-zinc-500">Payment</dt><dd className="font-bold">{selectedChain.some((p) => p.proofType === 'Payment') ? 'Released' : '—'}</dd></div>
                    <div className="flex justify-between gap-2"><dt className="text-zinc-500">Chain</dt><dd className={`font-bold ${selectedChainVerified ? 'text-emerald-600' : 'text-red-600'}`}>{selectedChainVerified ? 'Verified' : 'Not verified'}</dd></div>
                  </dl>
                  <div className="mt-3 border-t pt-2"><div className="text-[11px] text-zinc-500">Proof hashes</div><div className="font-mono2 text-[10px] hash text-zinc-700">{selectedChain.map((p) => p.hash.slice(0, 12)).join(' · ')}</div></div>
                  <p className="text-[11px] text-zinc-500 mt-2">Evidence record only. Not a court guarantee. No personal data in this certificate.</p>
                </div>
                <div className="flex flex-wrap gap-2 mt-3">
                  <button disabled={!selectedChainVerified || busy} onClick={generateCert} className="bg-[#FFE600] text-black font-bold px-4 py-2.5 rounded-xl">Generate Certificate</button>
                  {role === 'Admin' && <button onClick={revoke} disabled={busy || selected.status === 'Revoked'} className="bg-red-500 text-white font-bold px-4 py-2.5 rounded-xl flex gap-1 items-center"><Ban size={16} /> Revoke Certificate</button>}
                </div>
                {certGenerated && selectedChainVerified && <p className="text-sm mt-2 text-[#8FFF4A] flex gap-1 items-center"><CircleCheck size={16} /> Certificate prepared for {selected.datasetLabel}.</p>}
                {selectedCert?.status === 'Issued' && <p className="text-sm mt-2 text-[#8FFF4A] flex gap-1 items-center"><CircleCheck size={16} /> {selectedCert.certificateId} issued.</p>}
                {selectedCert?.status === 'Revoked' && <p className="text-sm mt-2 text-red-300">{selectedCert.certificateId} revoked.</p>}
                {!selectedChainVerified && <p className="text-xs mt-2 text-amber-300">Certificate requires a fully Verified chain.</p>}
                {revokeMsg && <p className="text-sm mt-2">{revokeMsg}</p>}
                {role !== 'Admin' && <p className="text-xs text-zinc-500 mt-2">Revoke is Admin only, when tamper is found.</p>}
              </>
            ) : <p className="text-sm text-zinc-400 mt-3">Select a proof to view its certificate.</p>}
            <div className="mt-4 flex items-start gap-2 text-xs text-zinc-400"><Eye size={14} className="shrink-0 mt-0.5" /> {role === 'Admin' ? 'Admin sees full chain.' : role === 'Contributor' ? 'Contributor sees own proofs only + [Buyer].' : 'Buyer sees own proofs only.'}</div>
          </section>
        </div>

        <section className="glass p-4 mt-4">
          <button onClick={() => setSchemaOpen((v) => !v)} className="w-full flex items-center justify-between text-left"><span className="flex gap-2 items-center font-head font-bold"><Database size={18} className="text-[#FFE600]" /> Schema Panel — LegalProofs · collection os10_legal_proofs</span>{schemaOpen ? <ChevronUp /> : <ChevronDown />}</button>
          {schemaOpen && (
            <div className="mt-3 grid md:grid-cols-2 gap-4 text-sm">
              <pre className="font-mono2 text-xs bg-black/50 border border-white/10 rounded-2xl p-3 overflow-x-auto hash">{`LegalProofs {
  id
  proofId e.g. PRF-001
  linkedType [Package, Delivery, Payment]
  linkedId
  proofType [Consent, Capture, QA, Package, Delivery, Payment]
  hash
  previousHash
  manifestChecksum
  status [Verified, Tampered, Revoked]
  createdAt
  dataset, datasetLabel, ownerRole, ownerCode
}`}</pre>
              <div><p className="text-zinc-300">Same shared Postgres as OS 04–09: VPS via supabase-js, tables <span className="font-mono2 text-[#FFE600]">os10_legal_proofs</span> + <span className="font-mono2 text-[#FFE600]">os10_certificates</span>, seed only if empty. No browser storage.</p><p className="text-zinc-400 mt-2 text-xs">Privacy: proof contains hashes + codes + timestamps ONLY. No legalName / displayName / phone / email / address / face in proof or certificate. Evidence record — not a court guarantee.</p><button onClick={() => { setBusy(true); reloadRecords().finally(() => setBusy(false)); }} className="mt-3 bg-white/10 border border-white/15 px-3 py-2 rounded-xl text-xs font-bold flex gap-1 items-center"><RefreshCw size={13} /> Reload saved proofs</button></div>
            </div>
          )}
        </section>
        <footer className="text-center text-xs text-zinc-500 mt-5">MyFace Physical AI Data Exchange × AiKOVA · OS 10 sits on top of OS 04–09 · Onboardings MICA / MICA-B unchanged.</footer>
      </div>
    </div>
  );
}
