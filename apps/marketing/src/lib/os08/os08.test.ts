import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { SEED_BRIEFS, SEED_CONTRIBUTORS } from '../os04/seed.ts';
import { getPipeline, seedIfEmpty as seedOs04 } from '../os04/db.ts';
import { seedIfEmpty as seedOs05 } from '../os05/db.ts';
import { seedIfEmpty as seedOs06 } from '../os06/db.ts';
import { seedIfEmpty as seedOs07, getPackage } from '../os07/db.ts';
import { seedPipelineVideo, seedQaReview, seedStudioSession } from '../os07/seed.ts';
import { supabase } from '../supabase.ts';
import type { PipelineVideo } from '../os04/schema.ts';
import type { QaReview } from '../os06/schema.ts';
import type { DatasetPackage } from '../os07/schema.ts';
import {
  checkLinkValid,
  confirmDelivery,
  createDelivery,
  getDeliveryForBuyer,
  getDeliveryForContributor,
  recordDownload,
  revokeDelivery,
  verifyChecksum,
} from './delivery.ts';
import {
  confirmDeliveryInDb,
  createDelivery as createDeliveryDb,
  getDelivery,
  recordDownloadInDb,
  revokeDeliveryInDb,
  seedIfEmpty,
  verifyChecksumInDb,
} from './db.ts';
import { emptyDelivery } from './schema.ts';

const actor = { role: 'admin' as const, id: 'os08-test' };
const jollof = SEED_BRIEFS[0];
const amina = SEED_CONTRIBUTORS[0];

async function putPipeline(v: PipelineVideo) {
  const db = supabase!;
  const { error } = await db.from('os04_pipeline_videos').upsert(
    {
      id: v.id,
      payload: v,
      video_id: v.videoId,
      task_id: v.taskId,
      contributor_id: v.contributorId,
      status: v.status,
      updated_at: v.updatedAt,
    },
    { onConflict: 'id' },
  );
  if (error) throw new Error(error.message);
}

async function putQa(r: QaReview) {
  const db = supabase!;
  const { error } = await db.from('os06_qa_reviews').upsert(
    {
      id: r.id,
      pipeline_video_id: r.pipelineVideoId,
      video_id: r.videoId,
      task_id: r.taskId,
      task_name: r.taskName,
      contributor_id: r.contributorId,
      contributor_code: r.contributorCode,
      studio_session_id: r.studioSessionId || null,
      auto_qa: r.autoQa,
      qa_min: r.qaMin,
      mandatory_gates: r.mandatoryGates,
      human_qa: r.humanQa,
      buyer_decision: r.buyerDecision,
      status: r.status,
      version: r.version,
      payload: r,
      updated_at: r.updatedAt,
      created_at: r.createdAt,
    },
    { onConflict: 'id' },
  );
  if (error) throw new Error(error.message);
}

async function putSession(s: ReturnType<typeof seedStudioSession>) {
  const db = supabase!;
  const { error } = await db.from('os05_studio_sessions').upsert(
    {
      id: s.id,
      task_id: s.taskId,
      pipeline_video_id: s.pipelineVideoId || null,
      contributor_id: s.contributorId,
      contributor_code: s.contributorCode,
      brief_snapshot: s.briefSnapshot,
      original_file_url: s.originalFileUrl || null,
      edited_file_url: s.editedFileUrl || null,
      original_checksum: s.originalChecksum || null,
      edited_checksum: s.editedChecksum || null,
      version: s.version,
      steps: s.steps,
      checks: s.checks,
      metadata_json: s.metadataJson,
      upload_progress: s.uploadProgress,
      upload_status: s.uploadStatus,
      status: s.status,
      reshoot_todo: s.reshootTodo || null,
      payload: s,
      updated_at: s.updatedAt,
    },
    { onConflict: 'id' },
  );
  if (error) throw new Error(error.message);
}

function stamp() {
  return Date.now().toString(36).slice(-5);
}

async function makePackaged(over: { videoId?: string } = {}) {
  const videoId = over.videoId || `VID-D${stamp()}${Math.floor(Math.random() * 90 + 10)}`;
  const seed = {
    videoId,
    task: 'Jollof' as const,
    taskId: jollof.id,
    code: amina.contributorCode,
    qaScore: 95,
    version: 'v1',
    fileSizeBytes: 1_000_000,
    durationSec: 90,
    checksum: `sha256:${videoId.replace(/[^a-f0-9]/gi, 'a').toLowerCase().padEnd(32, '0').slice(0, 32)}`,
  };
  const pipe = seedPipelineVideo(seed);
  pipe.status = 'Packaged';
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

async function putReadyPackage(over: { status?: DatasetPackage['status'] } = {}) {
  const { pipe, qa } = await makePackaged();
  const now = new Date().toISOString();
  const pkg: DatasetPackage = {
    id: crypto.randomUUID(),
    packageId: `PKG-T${stamp().toUpperCase()}`,
    packageName: `Os08-Batch-${stamp()}`,
    taskId: jollof.id,
    taskName: 'Jollof',
    buyerId: 'B-014',
    buyerCompany: 'Lagos Fashion Studio',
    licence: 'Exclusive',
    licenceScope: 'AI training, no redistribution',
    licenceVersion: 'v1.2',
    videoCount: 1,
    targetCount: 1,
    totalDurationSec: 90,
    totalSizeBytes: 1_000_000,
    qaMin: 90,
    manifestJson: {
      packageId: '',
      taskId: jollof.id,
      taskName: 'Jollof',
      licence: 'Exclusive',
      licenceScope: 'AI training, no redistribution',
      licenceVersion: 'v1.2',
      videoCount: 1,
      targetCount: 1,
      totalDurationSec: 90,
      totalSizeBytes: 1_000_000,
      videos: [
        {
          videoId: pipe.videoId,
          contributorCode: pipe.contributorCode,
          qaScore: qa.humanQa.score ?? 92,
          checksum: qa.meta.checksum,
          durationSec: 90,
          metadata: { durationSec: 90, fileSizeBytes: 1_000_000, version: 'v1' },
        },
      ],
      createdAt: now,
    },
    certificateUrl: 'cert-os08',
    certificateText: 'licensed',
    status: over.status || 'ReadyForDelivery',
    createdAt: now,
    updatedAt: now,
    videos: [
      {
        id: crypto.randomUUID(),
        packageId: '',
        pipelineVideoId: pipe.id,
        videoId: pipe.videoId,
        contributorCode: pipe.contributorCode,
        qaScore: qa.humanQa.score ?? 92,
        checksum: qa.meta.checksum,
        durationSec: 90,
        fileSizeBytes: 1_000_000,
        version: 'v1',
        taskId: pipe.taskId,
        taskName: 'Jollof',
        addedAt: now,
      },
    ],
  };
  pkg.videos[0].packageId = pkg.id;
  pkg.manifestJson!.packageId = pkg.packageId;
  const db = supabase!;
  const { error } = await db.from('os07_dataset_packages').upsert(
    {
      id: pkg.id,
      package_id: pkg.packageId,
      task_id: pkg.taskId,
      task_name: pkg.taskName,
      buyer_id: pkg.buyerId,
      buyer_company: pkg.buyerCompany,
      licence: pkg.licence,
      licence_scope: pkg.licenceScope,
      licence_version: pkg.licenceVersion,
      video_count: 1,
      target_count: 1,
      total_duration_sec: 90,
      total_size_bytes: 1_000_000,
      manifest_json: pkg.manifestJson,
      certificate_url: pkg.certificateUrl,
      status: pkg.status,
      payload: pkg,
      updated_at: pkg.updatedAt,
    },
    { onConflict: 'id' },
  );
  if (error) throw new Error(error.message);
  await db.from('os07_package_videos').upsert({
    id: pkg.videos[0].id,
    package_id: pkg.id,
    pipeline_video_id: pipe.id,
    video_id: pipe.videoId,
    contributor_code: pipe.contributorCode,
    qa_score: pkg.videos[0].qaScore,
    checksum: pkg.videos[0].checksum,
    added_at: now,
  });
  return { pkg, pipe };
}

async function countDeliveries() {
  const { count, error } = await supabase!.from('os08_buyer_deliveries').select('id', { count: 'exact', head: true });
  if (error) throw new Error(error.message);
  return count || 0;
}

test('0. seed OS 04–08 if empty', async () => {
  await seedOs04();
  await seedOs05();
  await seedOs06();
  await seedOs07();
  await seedIfEmpty();
});

test('1. ReadyForDelivery package → createDelivery LinkCreated, 14d expiry, signedLink, audit LinkCreated', async () => {
  const { pkg } = await putReadyPackage();
  const before = new Date();
  const d = await createDeliveryDb(pkg.id, 'B-014', 'SignedLink', 14);
  assert.equal(d.status, 'LinkCreated');
  assert.ok(d.signedLink.includes(d.deliveryId));
  assert.ok(d.signedLink.includes('token='));
  const exp = Date.parse(d.expiresAt);
  const min = before.getTime() + 13.9 * 86400000;
  const max = before.getTime() + 14.1 * 86400000;
  assert.ok(exp >= min && exp <= max, `expiresAt ${d.expiresAt}`);
  const { audit } = await getDelivery(d.id);
  assert.ok(audit.some((a) => a.action === 'LinkCreated' && a.result === 'Success'));
});

test('2. Draft package → createDelivery throws, no row created', async () => {
  const { pkg } = await putReadyPackage({ status: 'Draft' });
  const n0 = await countDeliveries();
  await assert.rejects(() => createDeliveryDb(pkg.id, 'B-014', 'SignedLink', 14), /Package not ready for delivery/);
  const n1 = await countDeliveries();
  assert.equal(n1, n0);
});

test('3. Valid download → downloadCount +1, Downloading, FileDownloaded Success', async () => {
  const { pkg } = await putReadyPackage();
  const d = await createDeliveryDb(pkg.id, 'B-014', 'SignedLink', 14);
  const vid = pkg.videos[0].videoId;
  const next = await recordDownloadInDb(d.id, vid, { code: 'B-014', role: 'Buyer' });
  assert.equal(next.downloadCount, 1);
  assert.equal(next.downloadedFiles, 1);
  assert.equal(next.status, 'Downloading');
  const { audit } = await getDelivery(d.id);
  const row = audit.find((a) => a.action === 'FileDownloaded' && a.videoId === vid);
  assert.ok(row);
  assert.equal(row!.result, 'Success');
});

test('4. Revoked link download → Blocked, downloadCount unchanged', async () => {
  const { pkg } = await putReadyPackage();
  const d = await createDeliveryDb(pkg.id, 'B-014', 'SignedLink', 14);
  await revokeDeliveryInDb(d.id, 'ADMIN-001', 'Revoked by Admin');
  const afterRevoke = await getDelivery(d.id);
  const count = afterRevoke.delivery.downloadCount;
  const vid = pkg.videos[0].videoId;
  const next = await recordDownloadInDb(d.id, vid, { code: 'B-014', role: 'Buyer' });
  assert.equal(next.downloadCount, count);
  const { audit } = await getDelivery(d.id);
  const blocked = audit.filter((a) => a.action === 'FileDownloaded' && a.result === 'Blocked');
  assert.ok(blocked.some((a) => a.reason === 'Link revoked'));
});

test('5. Expired link download → Blocked, status Expired, LinkExpired + FileDownloaded Blocked', async () => {
  const { pkg } = await putReadyPackage();
  const d = await createDeliveryDb(pkg.id, 'B-014', 'SignedLink', 14);
  const past = new Date(Date.now() - 3600000).toISOString();
  const expired = { ...d, expiresAt: past };
  const { error } = await supabase!.from('os08_buyer_deliveries').upsert(
    {
      id: expired.id,
      delivery_id: expired.deliveryId,
      package_id: expired.packageId,
      package_code: expired.packageCode,
      task_id: expired.taskId,
      task_name: expired.taskName,
      buyer_id: expired.buyerId,
      buyer_code: expired.buyerCode,
      buyer_company: expired.buyerCompany,
      licence: expired.licence,
      licence_scope: expired.licenceScope,
      delivery_method: expired.deliveryMethod,
      signed_link: expired.signedLink,
      expires_at: past,
      download_count: 0,
      total_files: expired.totalFiles,
      downloaded_files: 0,
      checksum_verified: false,
      status: 'LinkCreated',
      payload: expired,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' },
  );
  if (error) throw new Error(error.message);
  const vid = pkg.videos[0].videoId;
  const next = await recordDownloadInDb(d.id, vid, { code: 'B-014', role: 'Buyer' });
  assert.equal(next.status, 'Expired');
  assert.equal(next.downloadCount, 0);
  const { audit } = await getDelivery(d.id);
  assert.ok(audit.some((a) => a.action === 'LinkExpired'));
  assert.ok(audit.some((a) => a.action === 'FileDownloaded' && a.result === 'Blocked' && a.reason === 'Link expired'));
});

test('6. Checksum mismatch → failures, ChecksumFailed, Confirm throws', async () => {
  const { pkg } = await putReadyPackage();
  const d0 = await createDeliveryDb(pkg.id, 'B-014', 'SignedLink', 14);
  const vid = pkg.videos[0].videoId;
  await recordDownloadInDb(d0.id, vid, { code: 'B-014', role: 'Buyer' });
  const { delivery } = await getDelivery(d0.id);
  const result = await verifyChecksumInDb(
    delivery.id,
    { videos: [{ videoId: vid, checksum: pkg.videos[0].checksum }] },
    [{ videoId: vid, checksum: 'sha256:deadbeef' }],
  );
  assert.equal(result.verified, false);
  assert.ok(result.failures.some((f) => f.includes(vid) && f.includes('mismatch')));
  assert.equal(result.delivery.checksumVerified, false);
  const { audit } = await getDelivery(d0.id);
  assert.ok(audit.some((a) => a.action === 'ChecksumFailed' && a.result === 'Failed'));
  await assert.rejects(() => confirmDeliveryInDb(d0.id, 'B-014'), /Verify checksum before confirming/);
});

test('7. Checksum all match → verified true, ChecksumVerified Success', async () => {
  const { pkg } = await putReadyPackage();
  const d0 = await createDeliveryDb(pkg.id, 'B-014', 'SignedLink', 14);
  const vid = pkg.videos[0].videoId;
  await recordDownloadInDb(d0.id, vid, { code: 'B-014', role: 'Buyer' });
  const result = await verifyChecksumInDb(
    d0.id,
    { videos: [{ videoId: vid, checksum: pkg.videos[0].checksum }] },
    [{ videoId: vid, checksum: pkg.videos[0].checksum }],
  );
  assert.equal(result.verified, true);
  assert.equal(result.delivery.checksumVerified, true);
  const { audit } = await getDelivery(d0.id);
  assert.ok(audit.some((a) => a.action === 'ChecksumVerified' && a.result === 'Success'));
});

test('8. Confirm with checksum → Delivery Confirmed, Package Delivered, Pipeline Delivered, same rows', async () => {
  const { pkg, pipe } = await putReadyPackage();
  const d0 = await createDeliveryDb(pkg.id, 'B-014', 'SignedLink', 14);
  const vid = pkg.videos[0].videoId;
  await recordDownloadInDb(d0.id, vid, { code: 'B-014', role: 'Buyer' });
  await verifyChecksumInDb(
    d0.id,
    { videos: [{ videoId: vid, checksum: pkg.videos[0].checksum }] },
    [{ videoId: vid, checksum: pkg.videos[0].checksum }],
  );
  const confirmed = await confirmDeliveryInDb(d0.id, 'B-014');
  assert.equal(confirmed.status, 'Confirmed');
  assert.equal(confirmed.checksumVerified, true);
  const afterPkg = await getPackage(pkg.id, actor);
  assert.equal(afterPkg?.status, 'Delivered');
  const row = (await getPipeline()).find((v) => v.id === pipe.id);
  assert.equal(row?.status, 'Delivered');
  const { count } = await supabase!.from('os04_pipeline_videos').select('id', { count: 'exact', head: true }).eq('id', pipe.id);
  assert.equal(count, 1);
  const { audit } = await getDelivery(d0.id);
  assert.ok(audit.some((a) => a.action === 'DeliveryConfirmed' && a.result === 'Success'));
});

test('9. Revoke → Delivery Revoked, link dead, Package ReadyForDelivery, Pipeline Packaged', async () => {
  const { pkg, pipe } = await putReadyPackage();
  const d0 = await createDeliveryDb(pkg.id, 'B-014', 'SignedLink', 14);
  const revoked = await revokeDeliveryInDb(d0.id, 'ADMIN-001', 'Revoked by Admin');
  assert.equal(revoked.status, 'Revoked');
  const check = checkLinkValid(revoked);
  assert.equal(check.valid, false);
  assert.equal(check.reason, 'Link revoked');
  const afterPkg = await getPackage(pkg.id, actor);
  assert.equal(afterPkg?.status, 'ReadyForDelivery');
  const row = (await getPipeline()).find((v) => v.id === pipe.id);
  assert.equal(row?.status, 'Packaged');
  const { audit } = await getDelivery(d0.id);
  assert.ok(audit.some((a) => a.action === 'LinkRevoked'));
});

test('10. Buyer API is MF-XXXX only; Contributor [Buyer] and no signedLink', async () => {
  const { pkg } = await putReadyPackage();
  const d = await createDeliveryDb(pkg.id, 'B-014', 'SignedLink', 14);
  const dirty = {
    ...d,
    legalName: 'Amina Bello',
    displayName: 'Amina',
    phone: '+234800000000',
    email: 'amina@example.com',
    address: '12 Broad St',
    face: 'face-id-9',
  } as typeof d & { legalName: string; displayName: string; phone: string; email: string; address: string; face: string };
  const buyer = getDeliveryForBuyer(dirty, [], 'B-014');
  const blob = JSON.stringify(buyer);
  assert.ok(blob.includes('MF-') || (d.files[0]?.contributorCode || '').startsWith('MF-'));
  assert.ok(!blob.includes('Amina Bello'));
  assert.ok(!blob.includes('legalName'));
  assert.ok(!blob.includes('displayName'));
  assert.ok(!blob.includes('+234800000000'));
  assert.ok(!blob.includes('amina@example.com'));
  assert.ok(!blob.includes('12 Broad St'));
  assert.ok(!blob.includes('face-id-9'));
  const contrib = getDeliveryForContributor(d, d.files[0]?.contributorCode || amina.contributorCode);
  assert.equal(contrib.buyerCompany, '[Buyer]');
  assert.equal(contrib.signedLink, '');
  const live = JSON.stringify((await getDelivery(d.id)).delivery.files);
  assert.ok(!live.includes('legalName'));
  assert.ok(!live.includes('displayName'));
});

test('pure helpers: draft throws; confirm needs checksum', () => {
  const draft = {
    id: 'x',
    packageId: 'PKG-D',
    taskId: 'TB-001',
    taskName: 'Jollof',
    status: 'Draft' as const,
    licence: 'Exclusive' as const,
    licenceScope: '',
    buyerId: 'B-014',
    buyerCompany: 'X',
    videos: [],
    videoCount: 0,
    totalSizeBytes: 0,
    updatedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };
  assert.throws(() => createDelivery(draft, { id: 'B-014', code: 'B-014', company: 'X' }, 'API', 7), /Package not ready for delivery/);
  const del = emptyDelivery({ id: 'u', deliveryId: 'DEL-X', packageId: 'p', packageCode: 'PKG-X', status: 'LinkCreated', expiresAt: new Date(Date.now() + 86400000).toISOString() });
  assert.throws(() => confirmDelivery(del, { id: 'B-014', code: 'B-014', company: 'X' }), /Verify checksum before confirming/);
  const rec = recordDownload({ ...del, status: 'Revoked' }, 'VID-1', { code: 'B-014', role: 'Buyer' });
  assert.equal(rec.auditEntry.result, 'Blocked');
  const rev = revokeDelivery(del, { code: 'ADMIN-001' }, 'stop');
  assert.equal(rev.deliveryPatch.status, 'Revoked');
  const bad = verifyChecksum(del, { videos: [{ videoId: 'VID-1', checksum: 'a' }] }, [{ videoId: 'VID-1', checksum: 'b' }]);
  assert.equal(bad.verified, false);
});
