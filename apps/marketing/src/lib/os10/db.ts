/** OS 10 DB — same supabase-js client as OS 04–09. No IndexedDB. Evidence record only. */

import { getContributorTags, getPipeline } from '../os04/db';
import type { Actor } from '../os04/schema';
import { listSessions } from '../os05/db';
import { listReviews } from '../os06/db';
import { getPackage, getPackages } from '../os07/db';
import type { DatasetPackage } from '../os07/schema';
import { getDeliveries } from '../os08/db';
import { getPayments } from '../os09/db';
import { supabase, isSupabaseConfigured } from '../supabase';
import {
  createProof as createPure,
  getProofForBuyer,
  getProofForContributor,
  issueCertificate as issuePure,
  linkedTypeFor,
  revokeCertificate as revokeCertPure,
  revokeProof as revokeProofPure,
  verifyChain as verifyPure,
  type LinkedObject,
} from './proof';
import type { LegalCertificate, LegalProof, Os10ProofStatus, Os10ProofType } from './schema';
import { buildSeedProofs, type SeedDel, type SeedPay, type SeedPkg } from './seed';

const T_PRF = 'os10_legal_proofs';
const T_CERT = 'os10_certificates';

function mustClient() {
  if (!supabase || !isSupabaseConfigured) throw new Error('Supabase is not configured');
  return supabase;
}

const adminActor: Actor = { role: 'admin', id: 'os10' };

function toProofRow(p: LegalProof) {
  return {
    id: p.id,
    proof_id: p.proofId,
    linked_type: p.linkedType,
    linked_id: p.linkedId,
    package_id: p.packageId,
    proof_type: p.proofType,
    hash: p.hash,
    previous_hash: p.previousHash,
    manifest_checksum: p.manifestChecksum,
    status: p.status,
    payload: p,
    created_at: p.createdAt,
    updated_at: p.updatedAt,
  };
}

function fromProofRow(r: { payload?: LegalProof }): LegalProof {
  if (r.payload && r.payload.id) return r.payload;
  throw new Error('Proof row missing payload');
}

function toCertRow(c: LegalCertificate) {
  return {
    id: c.id,
    certificate_id: c.certificateId,
    package_id: c.packageId,
    package_code: c.packageCode,
    task_name: c.taskName,
    licence: c.licence,
    video_count: c.videoCount,
    total_duration_hours: c.totalDurationHours,
    checksums_verified: c.checksumsVerified,
    consent_verified: c.consentVerified,
    qa_passed: c.qaPassed,
    delivery_confirmed: c.deliveryConfirmed,
    payment_released: c.paymentReleased,
    proof_hashes: c.proofHashes,
    status: c.status,
    issued_at: c.issuedAt || null,
    revoked_at: c.revokedAt || null,
    revoked_reason: c.revokedReason || '',
    payload: c,
    created_at: c.createdAt,
  };
}

function fromCertRow(r: { payload?: LegalCertificate }): LegalCertificate {
  if (r.payload && r.payload.id) return r.payload;
  throw new Error('Certificate row missing payload');
}

async function upsertProof(p: LegalProof) {
  const { error } = await mustClient().from(T_PRF).upsert(toProofRow(p), { onConflict: 'id' });
  if (error) throw new Error(error.message);
}

async function upsertCert(c: LegalCertificate) {
  const { error } = await mustClient().from(T_CERT).upsert(toCertRow(c), { onConflict: 'id' });
  if (error) throw new Error(error.message);
}

async function listProofs(): Promise<LegalProof[]> {
  const { data, error } = await mustClient().from(T_PRF).select('payload, created_at').order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data || []).map((row) => fromProofRow(row as { payload: LegalProof }));
}

async function listCerts(): Promise<LegalCertificate[]> {
  const { data, error } = await mustClient().from(T_CERT).select('payload, created_at').order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data || []).map((row) => fromCertRow(row as { payload: LegalCertificate }));
}

export async function getChain(packageId: string): Promise<LegalProof[]> {
  const rows = await listProofs();
  return rows
    .filter((p) => p.packageId === packageId || p.packageCode === packageId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.proofId.localeCompare(b.proofId));
}

export async function getProofs(
  actor: Actor = adminActor,
  packageId?: string,
  proofType?: Os10ProofType,
  status?: Os10ProofStatus,
): Promise<LegalProof[]> {
  let rows = await listProofs();
  if (packageId) rows = rows.filter((p) => p.packageId === packageId || p.packageCode === packageId);
  if (proofType) rows = rows.filter((p) => p.proofType === proofType);
  if (status) rows = rows.filter((p) => p.status === status);
  if (actor.role === 'buyer') rows = rows.filter((p) => p.buyerId === actor.id || p.ownerRole === 'Buyer');
  if (actor.role === 'contributor') {
    rows = rows.filter((p) => p.ownerCode === actor.id || p.codes.split(',').includes(actor.id));
  }
  return rows;
}

export async function getProof(id: string): Promise<LegalProof> {
  const rows = await listProofs();
  const p = rows.find((r) => r.id === id || r.proofId === id);
  if (!p) throw new Error(`Unknown proof ${id}`);
  return p;
}

export async function getCertificates(actor: Actor = adminActor, packageId?: string): Promise<LegalCertificate[]> {
  let rows = await listCerts();
  if (packageId) rows = rows.filter((c) => c.packageId === packageId || c.packageCode === packageId);
  if (actor.role === 'contributor') {
    const proofs = await getProofs(actor);
    const ids = new Set(proofs.map((p) => p.packageId));
    rows = rows.filter((c) => ids.has(c.packageId));
  }
  return rows;
}

async function loadPackage(id: string): Promise<DatasetPackage> {
  const pkg = await getPackage(id, adminActor);
  if (!pkg) throw new Error(`Unknown package ${id}`);
  return pkg;
}

async function linkedFor(pkg: DatasetPackage, linkedType: LinkedObject['linkedType'], linkedId: string): Promise<LinkedObject> {
  const [contributors, sessions, reviews, pipeline, deliveries, payments] = await Promise.all([
    getContributorTags(),
    listSessions(),
    listReviews(),
    getPipeline(),
    getDeliveries(adminActor),
    getPayments(adminActor),
  ]);
  const delRows = deliveries.map((d) => d.delivery);
  const payRows = payments.map((p) => p.payment);
  const delivery =
    delRows.find((d) => d.deliveryId === linkedId || d.id === linkedId) ||
    delRows.find((d) => d.packageId === pkg.id || d.packageCode === pkg.packageId);
  const payment =
    payRows.find((p) => p.paymentId === linkedId || p.id === linkedId) ||
    payRows.find((p) => p.packageId === pkg.id || p.packageCode === pkg.packageId);
  return {
    linkedType,
    linkedId,
    contributors: contributors.map((c) => ({ contributorCode: c.contributorCode, consentVersions: c.legal?.consentVersions })),
    sessions: sessions.map((s) => ({
      pipelineVideoId: s.pipelineVideoId,
      contributorCode: s.contributorCode,
      status: s.status,
      uploadStatus: s.uploadStatus,
    })),
    reviews: reviews.map((r) => ({ pipelineVideoId: r.pipelineVideoId, videoId: r.videoId, status: r.status })),
    pipeline: pipeline.map((v) => ({ contributorCode: v.contributorCode, consentProof: v.consentProof })),
    delivery,
    payment,
  };
}

export async function createProofInDb(
  packageId: string,
  linkedType: LinkedObject['linkedType'],
  linkedId: string,
  proofType: Os10ProofType,
): Promise<LegalProof> {
  const pkg = await loadPackage(packageId);
  const chain = await getChain(pkg.id);
  const linked = await linkedFor(pkg, linkedType || linkedTypeFor(proofType), linkedId);
  const { proof } = createPure(pkg, linked, proofType, chain);
  await upsertProof(proof);
  return proof;
}

export async function verifyChainInDb(packageId: string): Promise<{ verified: boolean; failures: string[] }> {
  const chain = await getChain(packageId);
  return verifyPure(chain);
}

export async function issueCertificateInDb(packageId: string): Promise<LegalCertificate> {
  const pkg = await loadPackage(packageId);
  const chain = await getChain(pkg.id);
  const { certificate } = issuePure(pkg, chain);
  await upsertCert(certificate);
  return certificate;
}

export async function revokeCertificateInDb(certificateId: string, adminId: string, reason: string): Promise<LegalCertificate> {
  const rows = await listCerts();
  const cur = rows.find((c) => c.id === certificateId || c.certificateId === certificateId);
  if (!cur) throw new Error(`Unknown certificate ${certificateId}`);
  const { certificatePatch } = revokeCertPure(cur, { code: adminId || 'ADMIN-001' }, reason);
  await upsertCert(certificatePatch);
  return certificatePatch;
}

export async function revokeProofInDb(proofId: string, adminId: string, reason: string): Promise<LegalProof> {
  const cur = await getProof(proofId);
  const { proofPatch } = revokeProofPure(cur, { code: adminId || 'ADMIN-001' }, reason);
  await upsertProof(proofPatch);
  return proofPatch;
}

export function proofView(proof: LegalProof, chain: LegalProof[], actor: Actor) {
  if (actor.role === 'buyer') return getProofForBuyer(proof, chain);
  if (actor.role === 'contributor') return getProofForContributor(proof, chain, actor.id);
  return { ...proof, chain };
}

export async function getEligibleObjects(actor: Actor = adminActor) {
  const [packages, deliveries, payments] = await Promise.all([
    getPackages(actor) as Promise<DatasetPackage[]>,
    getDeliveries(actor),
    getPayments(actor),
  ]);
  const pkgs = packages.filter((p) => ['Sealed', 'ReadyForDelivery', 'Delivered'].includes(p.status));
  const dels = deliveries.map((d) => d.delivery).filter((d) => d.status === 'Confirmed' && d.checksumVerified);
  const pays = payments.map((p) => p.payment).filter((p) => p.status === 'Released');
  return { packages: pkgs, deliveries: dels, payments: pays };
}

export async function seedIfEmpty(): Promise<{ seeded: boolean; proofs: number; certificates: number }> {
  const db = mustClient();
  const { count, error } = await db.from(T_PRF).select('id', { count: 'exact', head: true });
  if (error) throw new Error(error.message);
  if ((count || 0) > 0) return { seeded: false, proofs: count || 0, certificates: 0 };

  const pkgs = (await getPackages(adminActor)) as DatasetPackage[];
  const dels = (await getDeliveries(adminActor)).map((d) => d.delivery);
  const pays = (await getPayments(adminActor)).map((p) => p.payment);
  const seedPkgs: SeedPkg[] = pkgs.map((p) => ({
    id: p.id,
    packageId: p.packageId,
    packageName: p.packageName,
    taskName: p.taskName,
    buyerId: p.buyerId,
    buyerCompany: p.buyerCompany,
    licence: p.licence,
    videoCount: p.videoCount,
    totalDurationSec: p.totalDurationSec,
    videos: (p.videos || []).map((v) => ({ contributorCode: v.contributorCode, checksum: v.checksum })),
  }));
  const seedDels: SeedDel[] = dels.map((d) => ({
    id: d.id,
    deliveryId: d.deliveryId,
    packageId: d.packageId,
    packageCode: d.packageCode,
  }));
  const seedPays: SeedPay[] = pays.map((p) => ({
    id: p.id,
    paymentId: p.paymentId,
    packageId: p.packageId,
    packageCode: p.packageCode,
  }));
  const { proofs, certificates } = buildSeedProofs(seedPkgs, seedDels, seedPays);
  for (const p of proofs) await upsertProof(p);
  for (const c of certificates) await upsertCert(c);
  return { seeded: true, proofs: proofs.length, certificates: certificates.length };
}

export type { LegalCertificate, LegalProof };
