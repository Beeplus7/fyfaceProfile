import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { SEED_BRIEFS, SEED_CONTRIBUTORS } from '../os04/seed.ts';
import { seedIfEmpty as seedOs04 } from '../os04/db.ts';
import { seedIfEmpty as seedOs05 } from '../os05/db.ts';
import { seedIfEmpty as seedOs06 } from '../os06/db.ts';
import { seedIfEmpty as seedOs07 } from '../os07/db.ts';
import { seedIfEmpty as seedOs08 } from '../os08/db.ts';
import { seedIfEmpty as seedOs09 } from '../os09/db.ts';
import { seedPipelineVideo, seedQaReview, seedStudioSession } from '../os07/seed.ts';
import { supabase } from '../supabase.ts';
import type { PipelineVideo } from '../os04/schema.ts';
import type { QaReview } from '../os06/schema.ts';
import type { DatasetPackage } from '../os07/schema.ts';
import { emptyDelivery } from '../os08/schema.ts';
import { emptyPayment } from '../os09/schema.ts';
import {
  createProofInDb,
  getCertificates,
  getChain,
  getProof,
  issueCertificateInDb,
  revokeCertificateInDb,
  seedIfEmpty,
  verifyChainInDb,
} from './db.ts';
import { getProofForBuyer, getProofForContributor, hashProof, sha256Hex, verifyChain } from './proof.ts';
import type { Os10LinkedType, Os10ProofType } from './schema.ts';

const jollof = SEED_BRIEFS[0];
const amina = SEED_CONTRIBUTORS[0];

async function putPipeline(v: PipelineVideo) {
  const { error } = await supabase!.from('os04_pipeline_videos').upsert(
    { id: v.id, payload: v, video_id: v.videoId, task_id: v.taskId, contributor_id: v.contributorId, status: v.status, updated_at: v.updatedAt },
    { onConflict: 'id' },
  );
  if (error) throw new Error(error.message);
}
async function putQa(r: QaReview) {
  const { error } = await supabase!.from('os06_qa_reviews').upsert(
    {
      id: r.id, pipeline_video_id: r.pipelineVideoId, video_id: r.videoId, task_id: r.taskId, task_name: r.taskName,
      contributor_id: r.contributorId, contributor_code: r.contributorCode, studio_session_id: r.studioSessionId || null,
      auto_qa: r.autoQa, qa_min: r.qaMin, mandatory_gates: r.mandatoryGates, human_qa: r.humanQa,
      buyer_decision: r.buyerDecision, status: r.status, version: r.version, payload: r, updated_at: r.updatedAt, created_at: r.createdAt,
    },
    { onConflict: 'id' },
  );
  if (error) throw new Error(error.message);
}
async function putSession(s: ReturnType<typeof seedStudioSession>) {
  const { error } = await supabase!.from('os05_studio_sessions').upsert(
    {
      id: s.id, task_id: s.taskId, pipeline_video_id: s.pipelineVideoId || null, contributor_id: s.contributorId,
      contributor_code: s.contributorCode, brief_snapshot: s.briefSnapshot, original_file_url: s.originalFileUrl || null,
      edited_file_url: s.editedFileUrl || null, original_checksum: s.originalChecksum || null, edited_checksum: s.editedChecksum || null,
      version: s.version, steps: s.steps, checks: s.checks, metadata_json: s.metadataJson, upload_progress: s.uploadProgress,
      upload_status: s.uploadStatus, status: s.status, reshoot_todo: s.reshootTodo || null, payload: s, updated_at: s.updatedAt,
    },
    { onConflict: 'id' },
  );
  if (error) throw new Error(error.message);
}

function stamp() {
  return Date.now().toString(36).slice(-5);
}

async function makePackaged() {
  const videoId = `VID-L${stamp()}${Math.floor(Math.random() * 90 + 10)}`;
  const seed = {
    videoId, task: 'Jollof' as const, taskId: jollof.id, code: amina.contributorCode,
    qaScore: 95, version: 'v1', fileSizeBytes: 1_000_000, durationSec: 3600, checksum: `sha256:${videoId.replace(/[^a-f0-9]/gi, 'a').toLowerCase().padEnd(32, '0').slice(0, 32)}`,
  };
  const pipe = seedPipelineVideo(seed);
  pipe.status = 'Delivered';
  pipe.contributorId = amina.id;
  pipe.contributorCode = amina.contributorCode;
  pipe.consentProof = 'C04:v1.2';
  const qa = seedQaReview(seed);
  qa.contributorId = amina.id;
  qa.contributorCode = amina.contributorCode;
  qa.status = 'Packaged';
  const sess = seedStudioSession(seed);
  sess.contributorId = amina.id;
  sess.contributorCode = amina.contributorCode;
  sess.status = 'Uploaded';
  await putPipeline(pipe);
  await putQa(qa);
  await putSession(sess);
  return { pipe, qa, sess };
}

async function putPackage(status: DatasetPackage['status']) {
  const { pipe, qa } = await makePackaged();
  const now = new Date().toISOString();
  const pkg: DatasetPackage = {
    id: crypto.randomUUID(),
    packageId: `PKG-L${stamp().toUpperCase()}`,
    packageName: `Os10-Jollof-${stamp()}`,
    taskId: jollof.id,
    taskName: 'Jollof',
    buyerId: 'B-014',
    buyerCompany: 'Lagos Fashion Studio',
    licence: 'Exclusive',
    licenceScope: 'AI training',
    licenceVersion: 'v1.2',
    videoCount: 1,
    targetCount: 1,
    totalDurationSec: 3600,
    totalSizeBytes: 1_000_000,
    qaMin: 90,
    manifestJson: {
      packageId: '', taskId: jollof.id, taskName: 'Jollof', licence: 'Exclusive', licenceScope: 'AI training', licenceVersion: 'v1.2',
      videoCount: 1, targetCount: 1, totalDurationSec: 3600, totalSizeBytes: 1_000_000,
      videos: [{ videoId: pipe.videoId, contributorCode: pipe.contributorCode, qaScore: 95, checksum: qa.meta.checksum, durationSec: 3600, metadata: { durationSec: 3600, fileSizeBytes: 1_000_000, version: 'v1' } }],
      createdAt: now,
    },
    certificateUrl: 'cert-os10',
    certificateText: 'licensed',
    status,
    createdAt: now,
    updatedAt: now,
    videos: [{
      id: crypto.randomUUID(), packageId: '', pipelineVideoId: pipe.id, videoId: pipe.videoId, contributorCode: pipe.contributorCode,
      qaScore: 95, checksum: qa.meta.checksum, durationSec: 3600, fileSizeBytes: 1_000_000, version: 'v1', taskId: pipe.taskId, taskName: 'Jollof', addedAt: now,
    }],
  };
  pkg.videos[0].packageId = pkg.id;
  pkg.manifestJson!.packageId = pkg.packageId;
  const { error } = await supabase!.from('os07_dataset_packages').upsert(
    {
      id: pkg.id, package_id: pkg.packageId, task_id: pkg.taskId, task_name: pkg.taskName, buyer_id: pkg.buyerId,
      buyer_company: pkg.buyerCompany, licence: pkg.licence, licence_scope: pkg.licenceScope, licence_version: pkg.licenceVersion,
      video_count: 1, target_count: 1, total_duration_sec: 3600, total_size_bytes: 1_000_000, manifest_json: pkg.manifestJson,
      certificate_url: pkg.certificateUrl, status: pkg.status, payload: pkg, updated_at: pkg.updatedAt,
    },
    { onConflict: 'id' },
  );
  if (error) throw new Error(error.message);
  await supabase!.from('os07_package_videos').upsert({
    id: pkg.videos[0].id, package_id: pkg.id, pipeline_video_id: pipe.id, video_id: pipe.videoId,
    contributor_code: pipe.contributorCode, qa_score: 95, checksum: pkg.videos[0].checksum, added_at: now,
  });
  return { pkg, pipe };
}

async function putDelivery(pkg: DatasetPackage, status: 'Confirmed' | 'LinkCreated', checksumVerified = true) {
  const now = new Date().toISOString();
  const d = emptyDelivery({
    id: crypto.randomUUID(),
    deliveryId: `DEL-L${stamp().toUpperCase()}`,
    packageId: pkg.id,
    packageCode: pkg.packageId,
    taskId: pkg.taskId,
    taskName: pkg.taskName,
    buyerId: pkg.buyerId,
    buyerCode: 'B-014',
    buyerCompany: pkg.buyerCompany,
    licence: pkg.licence,
    status,
    checksumVerified,
    totalFiles: pkg.videoCount,
    downloadedFiles: pkg.videoCount,
    files: pkg.videos.map((v) => ({
      videoId: v.videoId, pipelineVideoId: v.pipelineVideoId, contributorCode: v.contributorCode,
      qaScore: v.qaScore, checksum: v.checksum, fileSizeBytes: v.fileSizeBytes,
    })),
    createdAt: now,
    updatedAt: now,
  });
  const { error } = await supabase!.from('os08_buyer_deliveries').upsert(
    {
      id: d.id, delivery_id: d.deliveryId, package_id: d.packageId, package_code: d.packageCode,
      task_id: d.taskId, task_name: d.taskName, buyer_id: d.buyerId, buyer_code: d.buyerCode, buyer_company: d.buyerCompany,
      licence: d.licence, licence_scope: d.licenceScope, delivery_method: d.deliveryMethod, signed_link: d.signedLink,
      expires_at: null, download_count: 0, total_files: d.totalFiles, downloaded_files: d.downloadedFiles,
      checksum_verified: d.checksumVerified, status: d.status, payload: d, updated_at: d.updatedAt,
    },
    { onConflict: 'id' },
  );
  if (error) throw new Error(error.message);
  return d;
}

async function putPayment(pkg: DatasetPackage, deliveryId: string, status: 'Released' | 'PaidHeld') {
  const now = new Date().toISOString();
  const p = emptyPayment({
    id: crypto.randomUUID(),
    paymentId: `PAY-L${stamp().toUpperCase()}`,
    packageId: pkg.id,
    packageCode: pkg.packageId,
    deliveryId,
    taskId: pkg.taskId,
    taskName: pkg.taskName,
    buyerId: pkg.buyerId,
    buyerCode: 'B-014',
    buyerCompany: pkg.buyerCompany,
    licence: pkg.licence,
    status,
    amountDue: 28,
    eligibleHours: 1,
    ratePerHour: 28,
    paidAt: now,
    releasedAt: status === 'Released' ? now : '',
    createdAt: now,
    updatedAt: now,
  });
  const { error } = await supabase!.from('os09_buyer_payments').upsert(
    {
      id: p.id, payment_id: p.paymentId, package_id: p.packageId, package_code: p.packageCode,
      delivery_id: p.deliveryId, task_id: p.taskId, task_name: p.taskName, buyer_id: p.buyerId,
      buyer_code: p.buyerCode, buyer_company: p.buyerCompany, licence: p.licence, eligible_hours: p.eligibleHours,
      rate_per_hour: p.ratePerHour, amount_due: p.amountDue, currency: p.currency, method: p.method,
      status: p.status, paid_at: p.paidAt || null, released_at: p.releasedAt || null, cooling_ends_at: p.coolingEndsAt || null,
      payload: p, updated_at: p.updatedAt,
    },
    { onConflict: 'id' },
  );
  if (error) throw new Error(error.message);
  return p;
}

async function countProofs() {
  const { count, error } = await supabase!.from('os10_legal_proofs').select('id', { count: 'exact', head: true });
  if (error) throw new Error(error.message);
  return count || 0;
}
async function countCerts() {
  const { count, error } = await supabase!.from('os10_certificates').select('id', { count: 'exact', head: true });
  if (error) throw new Error(error.message);
  return count || 0;
}

async function chainUntil(
  pkg: DatasetPackage,
  last: Os10ProofType,
  extras: { deliveryId?: string; paymentId?: string } = {},
) {
  const order: Os10ProofType[] = ['Consent', 'Capture', 'QA', 'Package', 'Delivery', 'Payment'];
  for (const t of order) {
    const linkedType: Os10LinkedType = t === 'Delivery' || t === 'Payment' ? t : 'Package';
    const linkedId = t === 'Delivery' ? extras.deliveryId || '' : t === 'Payment' ? extras.paymentId || '' : pkg.packageId;
    await createProofInDb(pkg.id, linkedType, linkedId, t);
    if (t === last) break;
  }
}

async function tamperHash(proofId: string) {
  const p = await getProof(proofId);
  const hash = p.hash.slice(0, -1) + (p.hash.endsWith('a') ? 'b' : 'a');
  const next = { ...p, hash };
  const { error } = await supabase!.from('os10_legal_proofs').update({
    hash,
    payload: next,
    updated_at: new Date().toISOString(),
  }).eq('id', p.id);
  if (error) throw new Error(error.message);
  return next;
}

test('0. seed OS 04–10 if empty', async () => {
  await seedOs04();
  await seedOs05();
  await seedOs06();
  await seedOs07();
  await seedOs08();
  await seedOs09();
  await seedIfEmpty();
});

test('1. Consent proof with MICA consent → Verified, GENESIS, hash deterministic', async () => {
  const { pkg } = await putPackage('Sealed');
  const p = await createProofInDb(pkg.id, 'Package', pkg.packageId, 'Consent');
  assert.equal(p.status, 'Verified');
  assert.equal(p.previousHash, 'GENESIS');
  const again = hashProof(p.previousHash, p.linkedId, p.proofType, p.manifestChecksum, p.createdAt, p.codes);
  assert.equal(p.hash, again);
  assert.equal(again, hashProof(p.previousHash, p.linkedId, p.proofType, p.manifestChecksum, p.createdAt, p.codes));
  const node = createHash('sha256').update(`${p.previousHash}|${p.linkedId}|${p.proofType}|${p.manifestChecksum}|${p.createdAt}|${p.codes}`).digest('hex');
  assert.equal(sha256Hex(`${p.previousHash}|${p.linkedId}|${p.proofType}|${p.manifestChecksum}|${p.createdAt}|${p.codes}`), node);
});

test('2. Delivery proof for Delivery NOT Confirmed → throw, no row', async () => {
  const { pkg } = await putPackage('Sealed');
  await chainUntil(pkg, 'Package');
  await putDelivery(pkg, 'LinkCreated', false);
  const n0 = await countProofs();
  await assert.rejects(() => createProofInDb(pkg.id, 'Delivery', 'DEL-MISSING', 'Delivery'), /Delivery not confirmed \+ checksum verified/);
  assert.equal(await countProofs(), n0);
});

test('3. Payment proof for PaidHeld → throw, no row', async () => {
  const { pkg } = await putPackage('Delivered');
  const del = await putDelivery(pkg, 'Confirmed', true);
  const pay = await putPayment(pkg, del.deliveryId, 'PaidHeld');
  await chainUntil(pkg, 'Delivery', { deliveryId: del.deliveryId });
  const n0 = await countProofs();
  await assert.rejects(() => createProofInDb(pkg.id, 'Payment', pay.paymentId, 'Payment'), /Payment not released/);
  assert.equal(await countProofs(), n0);
});

test('4. QA before Capture → Proof out of order — expected Capture', async () => {
  const { pkg } = await putPackage('Sealed');
  await createProofInDb(pkg.id, 'Package', pkg.packageId, 'Consent');
  const n0 = await countProofs();
  await assert.rejects(() => createProofInDb(pkg.id, 'Package', pkg.packageId, 'QA'), /Proof out of order — expected Capture/);
  assert.equal(await countProofs(), n0);
});

test('5. Full chain Consent → Payment, previousHash links, verifyChain Verified', async () => {
  const { pkg } = await putPackage('Delivered');
  const del = await putDelivery(pkg, 'Confirmed', true);
  const pay = await putPayment(pkg, del.deliveryId, 'Released');
  await chainUntil(pkg, 'Payment', { deliveryId: del.deliveryId, paymentId: pay.paymentId });
  const chain = await getChain(pkg.id);
  assert.equal(chain.length, 6);
  assert.equal(chain[0].previousHash, 'GENESIS');
  for (let i = 1; i < 6; i++) assert.equal(chain[i].previousHash, chain[i - 1].hash);
  const v = verifyChain(chain);
  assert.equal(v.verified, true);
  assert.deepEqual(v.failures, []);
  const live = await verifyChainInDb(pkg.id);
  assert.equal(live.verified, true);
});

test('6. Tamper 1 hash → Hash mismatch, certificate blocked', async () => {
  const { pkg } = await putPackage('Delivered');
  const del = await putDelivery(pkg, 'Confirmed', true);
  const pay = await putPayment(pkg, del.deliveryId, 'Released');
  await chainUntil(pkg, 'Payment', { deliveryId: del.deliveryId, paymentId: pay.paymentId });
  const chain0 = await getChain(pkg.id);
  const target = chain0[2];
  await tamperHash(target.proofId);
  const v = await verifyChainInDb(pkg.id);
  assert.equal(v.verified, false);
  assert.ok(v.failures.some((f) => f === `Hash mismatch ${target.proofId}`));
  await assert.rejects(() => issueCertificateInDb(pkg.id), /Chain tampered — certificate blocked/);
});

test('7. Issue certificate for Verified chain → Issued, flags true, hashes in order', async () => {
  const { pkg } = await putPackage('Delivered');
  const del = await putDelivery(pkg, 'Confirmed', true);
  const pay = await putPayment(pkg, del.deliveryId, 'Released');
  await chainUntil(pkg, 'Payment', { deliveryId: del.deliveryId, paymentId: pay.paymentId });
  const cert = await issueCertificateInDb(pkg.id);
  assert.equal(cert.status, 'Issued');
  assert.equal(cert.consentVerified, true);
  assert.equal(cert.qaPassed, true);
  assert.equal(cert.deliveryConfirmed, true);
  assert.equal(cert.paymentReleased, true);
  assert.equal(cert.checksumsVerified, true);
  const chain = await getChain(pkg.id);
  assert.deepEqual(cert.proofHashes, chain.map((p) => p.hash));
});

test('8. Issue certificate for Tampered chain → throw, no row', async () => {
  const { pkg } = await putPackage('Delivered');
  const del = await putDelivery(pkg, 'Confirmed', true);
  const pay = await putPayment(pkg, del.deliveryId, 'Released');
  await chainUntil(pkg, 'Payment', { deliveryId: del.deliveryId, paymentId: pay.paymentId });
  const chain0 = await getChain(pkg.id);
  await tamperHash(chain0[1].proofId);
  const n0 = await countCerts();
  await assert.rejects(() => issueCertificateInDb(pkg.id), /Chain tampered — certificate blocked/);
  assert.equal(await countCerts(), n0);
});

test('9. Revoke certificate → Revoked, hashes unchanged, chain still verifiable', async () => {
  const { pkg } = await putPackage('Delivered');
  const del = await putDelivery(pkg, 'Confirmed', true);
  const pay = await putPayment(pkg, del.deliveryId, 'Released');
  await chainUntil(pkg, 'Payment', { deliveryId: del.deliveryId, paymentId: pay.paymentId });
  const hashes = (await getChain(pkg.id)).map((p) => p.hash);
  const cert = await issueCertificateInDb(pkg.id);
  const revoked = await revokeCertificateInDb(cert.id, 'ADMIN-001', 'Admin revoke');
  assert.equal(revoked.status, 'Revoked');
  assert.ok(revoked.revokedAt);
  assert.deepEqual(revoked.proofHashes, hashes);
  const v = await verifyChainInDb(pkg.id);
  assert.equal(v.verified, true);
  const after = await getChain(pkg.id);
  assert.deepEqual(after.map((p) => p.hash), hashes);
});

test('10. Buyer API is codes + hashes only; Contributor [Buyer]', async () => {
  const { pkg } = await putPackage('Sealed');
  const p = await createProofInDb(pkg.id, 'Package', pkg.packageId, 'Consent');
  const chain = await getChain(pkg.id);
  const dirty = {
    ...p,
    legalName: 'Amina Bello',
    displayName: 'Amina',
    phone: '+234800000000',
    email: 'amina@example.com',
    address: '12 Broad St',
    face: 'face-id-10',
  } as typeof p & { legalName: string; displayName: string; phone: string; email: string; address: string; face: string };
  const buyer = getProofForBuyer(dirty, chain);
  const blob = JSON.stringify(buyer);
  assert.ok(blob.includes('MF-') || p.codes.startsWith('MF-'));
  assert.ok(!blob.includes('Amina Bello'));
  assert.ok(!blob.includes('legalName'));
  assert.ok(!blob.includes('displayName'));
  assert.ok(!blob.includes('+234800000000'));
  assert.ok(!blob.includes('amina@example.com'));
  assert.ok(!blob.includes('12 Broad St'));
  assert.ok(!blob.includes('face-id-10'));
  const contrib = getProofForContributor(p, chain, amina.contributorCode);
  assert.equal(contrib.buyerCompany, '[Buyer]');
  assert.equal(contrib.buyerId, '');
  void getCertificates;
});
