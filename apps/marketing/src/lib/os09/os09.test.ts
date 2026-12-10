import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { SEED_BRIEFS, SEED_CONTRIBUTORS } from '../os04/seed.ts';
import { seedIfEmpty as seedOs04 } from '../os04/db.ts';
import { seedIfEmpty as seedOs05 } from '../os05/db.ts';
import { seedIfEmpty as seedOs06 } from '../os06/db.ts';
import { seedIfEmpty as seedOs07 } from '../os07/db.ts';
import { seedIfEmpty as seedOs08 } from '../os08/db.ts';
import { seedPipelineVideo, seedQaReview, seedStudioSession } from '../os07/seed.ts';
import { supabase } from '../supabase.ts';
import type { PipelineVideo } from '../os04/schema.ts';
import type { QaReview } from '../os06/schema.ts';
import type { DatasetPackage } from '../os07/schema.ts';
import { emptyDelivery } from '../os08/schema.ts';
import {
  checkReleaseAllowed,
  createInvoice,
  getPaymentForBuyer,
  getPaymentForContributor,
  payInvoice,
  refundPayment,
} from './payments.ts';
import { PLATFORM_FEE, emptyPayment } from './schema.ts';
import {
  clearDisputeInDb,
  createInvoiceInDb,
  disputePaymentInDb,
  getPayment,
  payInvoiceInDb,
  refundPaymentInDb,
  releasePayoutInDb,
  seedIfEmpty,
} from './db.ts';

const actor = { role: 'admin' as const, id: 'os09-test' };
const jollof = SEED_BRIEFS[0];
const amina = SEED_CONTRIBUTORS[0];

async function putPipeline(v: PipelineVideo) {
  const db = supabase!;
  const { error } = await db.from('os04_pipeline_videos').upsert(
    { id: v.id, payload: v, video_id: v.videoId, task_id: v.taskId, contributor_id: v.contributorId, status: v.status, updated_at: v.updatedAt },
    { onConflict: 'id' },
  );
  if (error) throw new Error(error.message);
}
async function putQa(r: QaReview) {
  const db = supabase!;
  const { error } = await db.from('os06_qa_reviews').upsert(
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
  const db = supabase!;
  const { error } = await db.from('os05_studio_sessions').upsert(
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
  const videoId = `VID-P${stamp()}${Math.floor(Math.random() * 90 + 10)}`;
  const seed = {
    videoId, task: 'Jollof' as const, taskId: jollof.id, code: amina.contributorCode,
    qaScore: 95, version: 'v1', fileSizeBytes: 1_000_000, durationSec: 3600, checksum: `sha256:${videoId.replace(/[^a-f0-9]/gi, 'a').toLowerCase().padEnd(32, '0').slice(0, 32)}`,
  };
  const pipe = seedPipelineVideo(seed);
  pipe.status = 'Delivered';
  pipe.contributorId = amina.id;
  pipe.contributorCode = amina.contributorCode;
  const qa = seedQaReview(seed);
  qa.contributorId = amina.id;
  qa.contributorCode = amina.contributorCode;
  qa.status = 'Packaged';
  const sess = seedStudioSession(seed);
  sess.contributorId = amina.id;
  sess.contributorCode = amina.contributorCode;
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
    packageId: `PKG-T${stamp().toUpperCase()}`,
    packageName: `Os09-Batch-${stamp()}`,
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
    certificateUrl: 'cert-os09',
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
  const db = supabase!;
  const { error } = await db.from('os07_dataset_packages').upsert(
    {
      id: pkg.id, package_id: pkg.packageId, task_id: pkg.taskId, task_name: pkg.taskName, buyer_id: pkg.buyerId,
      buyer_company: pkg.buyerCompany, licence: pkg.licence, licence_scope: pkg.licenceScope, licence_version: pkg.licenceVersion,
      video_count: 1, target_count: 1, total_duration_sec: 3600, total_size_bytes: 1_000_000, manifest_json: pkg.manifestJson,
      certificate_url: pkg.certificateUrl, status: pkg.status, payload: pkg, updated_at: pkg.updatedAt,
    },
    { onConflict: 'id' },
  );
  if (error) throw new Error(error.message);
  await db.from('os07_package_videos').upsert({
    id: pkg.videos[0].id, package_id: pkg.id, pipeline_video_id: pipe.id, video_id: pipe.videoId,
    contributor_code: pipe.contributorCode, qa_score: 95, checksum: pkg.videos[0].checksum, added_at: now,
  });
  return { pkg, pipe };
}

async function putConfirmedDelivery(pkg: DatasetPackage, over: { checksumVerified?: boolean } = {}) {
  const now = new Date().toISOString();
  const d = emptyDelivery({
    id: crypto.randomUUID(),
    deliveryId: `DEL-T${stamp().toUpperCase()}`,
    packageId: pkg.id,
    packageCode: pkg.packageId,
    taskId: pkg.taskId,
    taskName: pkg.taskName,
    buyerId: pkg.buyerId,
    buyerCode: 'B-014',
    buyerCompany: pkg.buyerCompany,
    licence: pkg.licence,
    status: 'Confirmed',
    checksumVerified: over.checksumVerified !== false,
    totalFiles: pkg.videoCount,
    downloadedFiles: pkg.videoCount,
    files: pkg.videos.map((v) => ({
      videoId: v.videoId, pipelineVideoId: v.pipelineVideoId, contributorCode: v.contributorCode,
      qaScore: v.qaScore, checksum: v.checksum, fileSizeBytes: v.fileSizeBytes,
    })),
    createdAt: now,
    updatedAt: now,
  });
  const db = supabase!;
  const { error } = await db.from('os08_buyer_deliveries').upsert(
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

async function countPayments() {
  const { count, error } = await supabase!.from('os09_buyer_payments').select('id', { count: 'exact', head: true });
  if (error) throw new Error(error.message);
  return count || 0;
}

async function patchDeliveryChecksum(id: string, verified: boolean) {
  const { data, error } = await supabase!.from('os08_buyer_deliveries').select('payload').eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  const payload = { ...(data?.payload as Record<string, unknown>), checksumVerified: verified };
  const { error: u } = await supabase!.from('os08_buyer_deliveries').update({
    checksum_verified: verified,
    payload,
    updated_at: new Date().toISOString(),
  }).eq('id', id);
  if (u) throw new Error(u.message);
}

async function patchCooling(paymentId: string, coolingEndsAt: string) {
  const { payment } = await getPayment(paymentId);
  const next = { ...payment, coolingEndsAt };
  const { error } = await supabase!.from('os09_buyer_payments').upsert(
    {
      id: next.id, payment_id: next.paymentId, package_id: next.packageId, package_code: next.packageCode,
      delivery_id: next.deliveryId, task_id: next.taskId, task_name: next.taskName, buyer_id: next.buyerId,
      buyer_code: next.buyerCode, buyer_company: next.buyerCompany, licence: next.licence, eligible_hours: next.eligibleHours,
      rate_per_hour: next.ratePerHour, amount_due: next.amountDue, currency: next.currency, method: next.method,
      status: next.status, paid_at: next.paidAt || null, released_at: next.releasedAt || null, cooling_ends_at: coolingEndsAt,
      payload: next, updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' },
  );
  if (error) throw new Error(error.message);
}

test('0. seed OS 04–09 if empty', async () => {
  await seedOs04();
  await seedOs05();
  await seedOs06();
  await seedOs07();
  await seedOs08();
  await seedIfEmpty();
});

test('1. Delivered + Confirmed + checksumVerified → createInvoice Unpaid, amountDue = hours × rate, audit InvoiceCreated', async () => {
  const { pkg } = await putPackage('Delivered');
  await putConfirmedDelivery(pkg);
  const p = await createInvoiceInDb(pkg.id, 'B-014', 28, 'Stripe');
  assert.equal(p.status, 'Unpaid');
  assert.equal(p.eligibleHours, 1);
  assert.equal(p.amountDue, 28);
  const { audit } = await getPayment(p.id);
  assert.ok(audit.some((a) => a.action === 'InvoiceCreated' && a.result === 'Success'));
});

test('2. ReadyForDelivery package → createInvoice throws, no row', async () => {
  const { pkg } = await putPackage('ReadyForDelivery');
  const n0 = await countPayments();
  await assert.rejects(() => createInvoiceInDb(pkg.id, 'B-014', 28, 'Stripe'), /Package not delivered \+ confirmed \+ checksum verified/);
  const n1 = await countPayments();
  assert.equal(n1, n0);
});

test('3. Pay Unpaid → PaidHeld, cooling +7d, payouts Eligible, net = gross - 15%, audit Paid + Held', async () => {
  const { pkg } = await putPackage('Delivered');
  await putConfirmedDelivery(pkg);
  const inv = await createInvoiceInDb(pkg.id, 'B-014', 28, 'Stripe');
  const before = Date.now();
  const { payment, payouts } = await payInvoiceInDb(inv.id, { code: 'B-014', role: 'Buyer' });
  assert.equal(payment.status, 'PaidHeld');
  assert.ok(payment.paidAt);
  const cool = Date.parse(payment.coolingEndsAt);
  assert.ok(cool >= before + 6.9 * 86400000 && cool <= before + 7.1 * 86400000);
  assert.ok(payouts.length >= 1);
  assert.ok(payouts.every((po) => po.status === 'Eligible'));
  assert.ok(payouts.every((po) => po.contributorCode.startsWith('MF-')));
  for (const po of payouts) {
    const expectedFee = Math.round(po.grossEligible * PLATFORM_FEE * 100) / 100;
    assert.equal(po.platformFee, expectedFee);
    assert.equal(po.netEligible, Math.round((po.grossEligible - po.platformFee) * 100) / 100);
  }
  const { audit } = await getPayment(inv.id);
  assert.ok(audit.some((a) => a.action === 'Paid' && a.result === 'Success'));
  assert.ok(audit.some((a) => a.action === 'Held'));
});

test('4. Release before cooling → Blocked, stays PaidHeld, Eligible, audit Released Blocked', async () => {
  const { pkg } = await putPackage('Delivered');
  await putConfirmedDelivery(pkg);
  const inv = await createInvoiceInDb(pkg.id, 'B-014', 28, 'Stripe');
  await payInvoiceInDb(inv.id, { code: 'B-014', role: 'Buyer' });
  await assert.rejects(() => releasePayoutInDb(inv.id, 'ADMIN-001'), /Cooling not passed — \d+ days left/);
  const { payment, payouts, audit } = await getPayment(inv.id);
  assert.equal(payment.status, 'PaidHeld');
  assert.ok(payouts.every((po) => po.status === 'Eligible'));
  assert.ok(audit.some((a) => a.action === 'Released' && a.result === 'Blocked' && /Cooling not passed/.test(a.reason)));
});

test('5. Release with checksumVerified false → Blocked, Checksum not verified', async () => {
  const { pkg } = await putPackage('Delivered');
  const del = await putConfirmedDelivery(pkg);
  const inv = await createInvoiceInDb(pkg.id, 'B-014', 28, 'Stripe');
  await payInvoiceInDb(inv.id, { code: 'B-014', role: 'Buyer' });
  await patchCooling(inv.id, new Date(Date.now() - 1000).toISOString());
  await patchDeliveryChecksum(del.id, false);
  await assert.rejects(() => releasePayoutInDb(inv.id, 'ADMIN-001'), /Checksum not verified/);
  const { payment, audit } = await getPayment(inv.id);
  assert.equal(payment.status, 'PaidHeld');
  assert.ok(audit.some((a) => a.action === 'Released' && a.result === 'Blocked' && a.reason === 'Checksum not verified'));
});

test('6. Release after cooling + Confirmed + checksum → Released, payouts Released, audit Success', async () => {
  const { pkg } = await putPackage('Delivered');
  await putConfirmedDelivery(pkg);
  const inv = await createInvoiceInDb(pkg.id, 'B-014', 28, 'Stripe');
  await payInvoiceInDb(inv.id, { code: 'B-014', role: 'Buyer' });
  await patchCooling(inv.id, new Date(Date.now() - 1000).toISOString());
  const released = await releasePayoutInDb(inv.id, 'ADMIN-001');
  assert.equal(released.status, 'Released');
  assert.ok(released.releasedAt);
  const { payouts, audit } = await getPayment(inv.id);
  assert.ok(payouts.every((po) => po.status === 'Released'));
  assert.ok(audit.some((a) => a.action === 'Released' && a.result === 'Success'));
});

test('7. Refund PaidHeld → Refunded, payouts Held, Package ReadyForDelivery, audit Refunded', async () => {
  const { pkg } = await putPackage('Delivered');
  await putConfirmedDelivery(pkg);
  const inv = await createInvoiceInDb(pkg.id, 'B-014', 28, 'Stripe');
  await payInvoiceInDb(inv.id, { code: 'B-014', role: 'Buyer' });
  const refunded = await refundPaymentInDb(inv.id, 'ADMIN-001', 'Buyer cancelled');
  assert.equal(refunded.status, 'Refunded');
  const { payouts, audit } = await getPayment(inv.id);
  assert.ok(payouts.every((po) => po.status === 'Held'));
  const { data } = await supabase!.from('os07_dataset_packages').select('status, payload').eq('id', pkg.id).maybeSingle();
  assert.equal(data?.status, 'ReadyForDelivery');
  assert.equal((data?.payload as { status?: string })?.status, 'ReadyForDelivery');
  assert.ok(audit.some((a) => a.action === 'Refunded' && a.result === 'Success'));
});

test('8. Refund Released → throws Only PaidHeld can be refunded, no change', async () => {
  const { pkg } = await putPackage('Delivered');
  await putConfirmedDelivery(pkg);
  const inv = await createInvoiceInDb(pkg.id, 'B-014', 28, 'Stripe');
  await payInvoiceInDb(inv.id, { code: 'B-014', role: 'Buyer' });
  await patchCooling(inv.id, new Date(Date.now() - 1000).toISOString());
  await releasePayoutInDb(inv.id, 'ADMIN-001');
  await assert.rejects(() => refundPaymentInDb(inv.id, 'ADMIN-001', 'too late'), /Only PaidHeld can be refunded/);
  const { payment } = await getPayment(inv.id);
  assert.equal(payment.status, 'Released');
});

test('9. Dispute PaidHeld → Disputed, payouts Held, Release blocked; ClearDispute restores PaidHeld, cooling unchanged', async () => {
  const { pkg } = await putPackage('Delivered');
  await putConfirmedDelivery(pkg);
  const inv = await createInvoiceInDb(pkg.id, 'B-014', 28, 'Stripe');
  const paid = await payInvoiceInDb(inv.id, { code: 'B-014', role: 'Buyer' });
  const cooling = paid.payment.coolingEndsAt;
  const disputed = await disputePaymentInDb(inv.id, 'B-014', 'Disputed by Buyer — payout frozen');
  assert.equal(disputed.status, 'Disputed');
  let row = await getPayment(inv.id);
  assert.ok(row.payouts.every((po) => po.status === 'Held'));
  assert.ok(row.audit.some((a) => a.action === 'Disputed'));
  await assert.rejects(() => releasePayoutInDb(inv.id, 'ADMIN-001'), /Disputed — payout frozen/);
  const cleared = await clearDisputeInDb(inv.id, 'ADMIN-001');
  assert.equal(cleared.status, 'PaidHeld');
  assert.equal(cleared.coolingEndsAt, cooling);
  row = await getPayment(inv.id);
  assert.ok(row.payouts.every((po) => po.status === 'Eligible'));
  assert.ok(row.audit.some((a) => a.action === 'DisputeCleared'));
});

test('10. Buyer API is MF-XXXX only; Contributor [Buyer] and own payout only', async () => {
  const { pkg } = await putPackage('Delivered');
  await putConfirmedDelivery(pkg);
  const inv = await createInvoiceInDb(pkg.id, 'B-014', 28, 'Stripe');
  const { payment, payouts } = await payInvoiceInDb(inv.id, { code: 'B-014', role: 'Buyer' });
  const dirty = {
    ...payment,
    legalName: 'Amina Bello',
    displayName: 'Amina',
    phone: '+234800000000',
    email: 'amina@example.com',
    address: '12 Broad St',
    face: 'face-id-9',
  } as typeof payment & { legalName: string; displayName: string; phone: string; email: string; address: string; face: string };
  const buyer = getPaymentForBuyer(dirty, payouts, [], 'B-014');
  const blob = JSON.stringify(buyer);
  assert.ok(blob.includes('MF-') || payouts[0]?.contributorCode.startsWith('MF-'));
  assert.ok(!blob.includes('Amina Bello'));
  assert.ok(!blob.includes('legalName'));
  assert.ok(!blob.includes('displayName'));
  assert.ok(!blob.includes('+234800000000'));
  assert.ok(!blob.includes('amina@example.com'));
  assert.ok(!blob.includes('12 Broad St'));
  assert.ok(!blob.includes('face-id-9'));
  const contrib = getPaymentForContributor(payment, payouts, payouts[0]?.contributorCode || amina.contributorCode);
  assert.equal(contrib.buyerCompany, '[Buyer]');
  assert.equal(contrib.buyerId, '');
  assert.ok(contrib.payouts.every((po) => po.contributorCode === (payouts[0]?.contributorCode || amina.contributorCode)));
});

test('pure helpers: not delivered throws; refund released throws', () => {
  const pkg = {
    id: 'x', packageId: 'PKG-D', status: 'ReadyForDelivery' as const, taskId: 'TB-001', taskName: 'Jollof',
    buyerId: 'B-014', buyerCompany: 'X', licence: 'Exclusive' as const, videoCount: 0, totalDurationSec: 0, videos: [], manifestJson: null,
  };
  const del = { id: 'd', deliveryId: 'DEL-X', status: 'Confirmed' as const, checksumVerified: true, packageId: 'x' };
  assert.throws(() => createInvoice(pkg, del, { id: 'B-014', code: 'B-014', company: 'X' }, 28, 'Stripe'), /Package not delivered \+ confirmed \+ checksum verified/);
  const unpaid = emptyPayment({ id: 'u', paymentId: 'PAY-X', packageId: 'p', packageCode: 'PKG-X', status: 'Unpaid', eligibleHours: 1, ratePerHour: 10, amountDue: 10, contributors: [{ contributorCode: 'MF-0001', eligibleHours: 1 }] });
  const paid = payInvoice(unpaid, { code: 'B-014', role: 'Buyer' });
  assert.equal(paid.paymentPatch.status, 'PaidHeld');
  const block = checkReleaseAllowed(paid.paymentPatch, del);
  assert.equal(block.allowed, false);
  assert.match(block.reason, /Cooling not passed/);
  const released = { ...paid.paymentPatch, status: 'Released' as const };
  assert.throws(() => refundPayment(released, paid.payoutRows, { code: 'ADMIN-001' }, 'no'), /Only PaidHeld can be refunded/);
  void actor;
});
