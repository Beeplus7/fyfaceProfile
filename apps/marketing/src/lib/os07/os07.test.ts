import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { SEED_BRIEFS, SEED_CONTRIBUTORS, SEED_VIDEOS } from '../os04/seed.ts';
import { getPipeline, seedIfEmpty as seedOs04 } from '../os04/db.ts';
import { seedIfEmpty as seedOs05 } from '../os05/db.ts';
import { supabase } from '../supabase.ts';
import type { PipelineVideo } from '../os04/schema.ts';
import { seedIfEmpty as seedOs06, listReviews } from '../os06/db.ts';
import { passGates, type QaReview } from '../os06/schema.ts';
import { emptyGate } from '../os06/schema.ts';
import {
  addVideoToPackage,
  createPackage,
  getPackage,
  getPackages,
  markReadyForDelivery,
  sealPackage,
  seedIfEmpty,
  validatePackageInDb,
} from './db.ts';
import {
  buildManifest,
  canAddVideo,
  getCertificateForContributor,
  getPackageForBuyer,
  getPackageForContributor,
  scanPII,
  validatePackage,
} from './packaging.ts';
import { emptyPackage, type DatasetPackage, type PackageVideo } from './schema.ts';
import { seedPipelineVideo, seedQaReview, seedStudioSession } from './seed.ts';

const jollof = SEED_BRIEFS[0];
const amina = SEED_CONTRIBUTORS[0];
const actor = { role: 'admin' as const, id: 'os07-test' };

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

async function makePackaged(over: { videoId?: string; qaScore?: number; failPrivacy?: boolean; status?: PipelineVideo['status']; qaStatus?: QaReview['status'] } = {}) {
  const videoId = over.videoId || `VID-T${stamp()}${Math.floor(Math.random() * 90 + 10)}`;
  const seed = {
    videoId,
    task: 'Jollof' as const,
    taskId: jollof.id,
    code: amina.contributorCode,
    qaScore: over.qaScore ?? 95,
    version: 'v1',
    fileSizeBytes: 1000000,
    durationSec: 90,
    checksum: `sha256:${videoId.replace(/[^a-f0-9]/gi, 'a').toLowerCase().padEnd(32, '0').slice(0, 32)}`,
    failPrivacy: over.failPrivacy,
  };
  const pipe = seedPipelineVideo(seed);
  pipe.status = over.status || 'Packaged';
  pipe.contributorId = amina.id;
  pipe.contributorCode = amina.contributorCode;
  const qa = seedQaReview(seed);
  qa.contributorId = amina.id;
  qa.contributorCode = amina.contributorCode;
  qa.status = over.qaStatus || 'Packaged';
  qa.qaMin = 90;
  if (over.qaScore != null) {
    qa.autoQa = { ...qa.autoQa, total: over.qaScore };
    qa.humanQa = { ...qa.humanQa, score: over.qaScore };
  }
  const sess = seedStudioSession(seed);
  sess.contributorId = amina.id;
  sess.contributorCode = amina.contributorCode;
  await putPipeline(pipe);
  await putQa(qa);
  await putSession(sess);
  return { pipe, qa, sess, seed };
}

test('9. PII scan: legalName + phone blocked; MF-XXXX passes', () => {
  const dirty = { packageId: 'PKG-X', legalName: 'John Smith', phone: '+44 7700 900123', videos: [] };
  const bad = scanPII(dirty);
  assert.equal(bad.clean, false);
  assert.ok(bad.hits.some((h) => /legalName/i.test(h)));
  const clean = scanPII({
    packageId: 'PKG-X',
    videos: [{ videoId: 'VID-7101', contributorCode: 'MF-1001', qaScore: 95, checksum: 'sha256:abc' }],
  });
  assert.equal(clean.clean, true, clean.hits.join(','));
  const pkg = emptyPackage({
    id: 'p1',
    packageId: 'PKG-X',
    taskId: 'TB-001',
    taskName: 'Jollof',
    videos: [
      {
        id: 'j1',
        packageId: 'p1',
        pipelineVideoId: 'pv1',
        videoId: 'VID-7101',
        contributorCode: 'MF-1001',
        qaScore: 95,
        checksum: 'sha256:aaa',
        durationSec: 10,
        fileSizeBytes: 1,
        version: 'v1',
        taskId: 'TB-001',
        taskName: 'Jollof',
        addedAt: '',
      },
    ],
  });
  const manifest = buildManifest(pkg, pkg.videos, []);
  assert.equal(scanPII(manifest).clean, true);
  const poisoned = { ...manifest, legalName: 'John Smith', phone: '07700900123' };
  const blocked = validatePackage({ ...pkg, manifestJson: poisoned as never }, pkg.videos, [], [], [], {});
  assert.equal(scanPII(poisoned).clean, false);
  assert.equal(blocked.valid, false);
  assert.ok(blocked.failures.some((f) => /PII leak/i.test(f)));
});

test('2. Gate Privacy Fail blocks packaging (pure)', () => {
  const seed = {
    videoId: 'VID-FAIL',
    task: 'Jollof' as const,
    taskId: 'TB-001',
    code: 'MF-0001',
    qaScore: 95,
    version: 'v1',
    fileSizeBytes: 1,
    durationSec: 1,
    checksum: 'sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    failPrivacy: true,
  };
  const pipe = seedPipelineVideo(seed);
  const qa = seedQaReview(seed);
  const pkg = emptyPackage({ id: 'p', packageId: 'PKG-T', taskId: 'TB-001', taskName: 'Jollof', qaMin: 90 });
  const r = canAddVideo(pkg, pipe, qa, null, []);
  assert.equal(r.canAdd, false);
  assert.match(r.reason, /Gate Privacy Fail blocks packaging/);
});

test('3. QA 82 vs min 90 blocks (pure)', () => {
  const seed = {
    videoId: 'VID-LOW',
    task: 'Jollof' as const,
    taskId: 'TB-001',
    code: 'MF-0001',
    qaScore: 82,
    version: 'v1',
    fileSizeBytes: 1,
    durationSec: 1,
    checksum: 'sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
  };
  const pipe = seedPipelineVideo(seed);
  const qa = seedQaReview(seed);
  qa.humanQa = { ...qa.humanQa, score: 82 };
  qa.autoQa = { ...qa.autoQa, total: 82 };
  const pkg = emptyPackage({ id: 'p', packageId: 'PKG-T', taskId: 'TB-001', taskName: 'Jollof', qaMin: 90 });
  const r = canAddVideo(pkg, pipe, qa, null, []);
  assert.equal(r.canAdd, false);
  assert.equal(r.reason, 'QA 82 < min 90');
});

test('4. Uploaded pipeline is not Packaged (pure)', () => {
  const pipe = { ...SEED_VIDEOS[0], status: 'Uploaded' as const };
  const qa = seedQaReview({
    videoId: pipe.videoId,
    task: 'Jollof',
    taskId: pipe.taskId,
    code: pipe.contributorCode,
    qaScore: 95,
    version: 'v1',
    fileSizeBytes: 1,
    durationSec: 1,
    checksum: 'sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
  });
  qa.status = 'Packaged';
  const pkg = emptyPackage({ id: 'p', packageId: 'PKG-T', taskId: pipe.taskId, taskName: 'Jollof', qaMin: 90 });
  const r = canAddVideo(pkg, pipe, qa, null, []);
  assert.equal(r.canAdd, false);
  assert.equal(r.reason, 'Video not Packaged in OS 06');
});

test('1. Packaged video canAdd true; add increments videoCount + totals', async () => {
  await seedOs04();
  await seedOs05();
  await seedOs06();
  await seedIfEmpty();
  const { pipe } = await makePackaged();
  const pkg = await createPackage(
    { packageName: `Test-Batch-${stamp()}`, taskId: jollof.id, taskName: 'Jollof', licence: 'Non-exclusive', qaMin: 90, targetCount: 100 },
    actor,
  );
  assert.equal(pkg.videoCount, 0);
  const next = await addVideoToPackage(pkg.id, pipe.id, actor);
  assert.equal(next.videoCount, 1);
  assert.equal(next.videos[0].videoId, pipe.videoId);
  assert.ok(next.totalDurationSec >= 90);
  assert.ok(next.totalSizeBytes >= 1000000);
});

test('2 live: Privacy Fail add throws, videoCount unchanged', async () => {
  await seedIfEmpty();
  const { pipe } = await makePackaged({ failPrivacy: true });
  const pkg = await createPackage(
    { packageName: `Fail-Batch-${stamp()}`, taskId: jollof.id, taskName: 'Jollof', licence: 'Non-exclusive', qaMin: 90 },
    actor,
  );
  const before = pkg.videoCount;
  await assert.rejects(() => addVideoToPackage(pkg.id, pipe.id, actor), /Gate Privacy Fail blocks packaging/);
  const cur = (await getPackage(pkg.id, actor))!;
  assert.equal(cur.videoCount, before);
});

test('3 live: QA 82 < min 90 add throws', async () => {
  await seedIfEmpty();
  const { pipe } = await makePackaged({ qaScore: 82 });
  const pkg = await createPackage(
    { packageName: `Low-Batch-${stamp()}`, taskId: jollof.id, taskName: 'Jollof', licence: 'Non-exclusive', qaMin: 90 },
    actor,
  );
  await assert.rejects(() => addVideoToPackage(pkg.id, pipe.id, actor), /QA 82 < min 90/);
});

test('4 live: Uploaded pipeline add throws', async () => {
  await seedIfEmpty();
  const { pipe } = await makePackaged({ status: 'Uploaded' });
  const pkg = await createPackage(
    { packageName: `Up-Batch-${stamp()}`, taskId: jollof.id, taskName: 'Jollof', licence: 'Non-exclusive', qaMin: 90 },
    actor,
  );
  await assert.rejects(() => addVideoToPackage(pkg.id, pipe.id, actor), /Video not Packaged in OS 06/);
});

test('5. Second add of same VID throws Already in package', async () => {
  await seedIfEmpty();
  const { pipe } = await makePackaged();
  const pkg = await createPackage(
    { packageName: `Dup-Batch-${stamp()}`, taskId: jollof.id, taskName: 'Jollof', licence: 'Non-exclusive', qaMin: 90 },
    actor,
  );
  await addVideoToPackage(pkg.id, pipe.id, actor);
  const before = (await getPackage(pkg.id, actor))!.videoCount;
  await assert.rejects(() => addVideoToPackage(pkg.id, pipe.id, actor), /Already in package/);
  assert.equal((await getPackage(pkg.id, actor))!.videoCount, before);
});

test('6. Already packaged in sealed PKG throws, no duplicate', async () => {
  await seedIfEmpty();
  const { pipe } = await makePackaged();
  const first = await createPackage(
    { packageName: `Seal-A-${stamp()}`, taskId: jollof.id, taskName: 'Jollof', licence: 'Non-exclusive', qaMin: 90 },
    actor,
  );
  await addVideoToPackage(first.id, pipe.id, actor);
  const sealed = await sealPackage(first.id, actor);
  assert.equal(sealed.status, 'Sealed');
  const second = await createPackage(
    { packageName: `Seal-B-${stamp()}`, taskId: jollof.id, taskName: 'Jollof', licence: 'Non-exclusive', qaMin: 90 },
    actor,
  );
  await assert.rejects(() => addVideoToPackage(second.id, pipe.id, actor), new RegExp(`Already packaged in ${sealed.packageId}`));
  assert.equal((await getPackage(second.id, actor))!.videoCount, 0);
});

test('7. Forced gate-Fail video: validate stays Draft, seal throws', async () => {
  await seedIfEmpty();
  const { pipe, qa } = await makePackaged({ failPrivacy: true });
  const pkg = await createPackage(
    { packageName: `Bad-Batch-${stamp()}`, taskId: jollof.id, taskName: 'Jollof', licence: 'Non-exclusive', qaMin: 90 },
    actor,
  );
  const join: PackageVideo = {
    id: crypto.randomUUID(),
    packageId: pkg.id,
    pipelineVideoId: pipe.id,
    videoId: pipe.videoId,
    contributorCode: pipe.contributorCode,
    qaScore: 95,
    checksum: qa.meta.checksum,
    durationSec: 90,
    fileSizeBytes: 1000000,
    version: 'v1',
    taskId: pipe.taskId,
    taskName: 'Jollof',
    addedAt: new Date().toISOString(),
  };
  const poisoned: DatasetPackage = { ...pkg, videos: [join], videoCount: 1 };
  const db = supabase!;
  const { error } = await db.from('os07_dataset_packages').upsert(
    {
      id: poisoned.id,
      package_id: poisoned.packageId,
      task_id: poisoned.taskId,
      task_name: poisoned.taskName,
      buyer_id: poisoned.buyerId,
      buyer_company: poisoned.buyerCompany,
      licence: poisoned.licence,
      licence_scope: poisoned.licenceScope,
      licence_version: poisoned.licenceVersion,
      video_count: 1,
      target_count: poisoned.targetCount,
      total_duration_sec: 90,
      total_size_bytes: 1000000,
      manifest_json: null,
      certificate_url: '',
      status: 'Draft',
      payload: poisoned,
      updated_at: poisoned.updatedAt,
    },
    { onConflict: 'id' },
  );
  if (error) throw new Error(error.message);
  await db.from('os07_package_videos').upsert({
    id: join.id,
    package_id: pkg.id,
    pipeline_video_id: pipe.id,
    video_id: pipe.videoId,
    contributor_code: pipe.contributorCode,
    qa_score: 95,
    checksum: qa.meta.checksum,
    added_at: join.addedAt,
  });
  const result = await validatePackageInDb(pkg.id, actor);
  assert.equal(result.valid, false);
  assert.ok(result.failures.some((f) => f.includes(pipe.videoId) || /Privacy/i.test(f)));
  assert.equal(result.package.status, 'Draft');
  await assert.rejects(() => sealPackage(pkg.id, actor), /Privacy|not valid|Fail/i);
  assert.equal((await getPackage(pkg.id, actor))!.status, 'Draft');
});

test('8. Clean validate → Validating; seal → Sealed; pipeline + QA stay Packaged', async () => {
  await seedIfEmpty();
  const { pipe } = await makePackaged();
  const pkg = await createPackage(
    { packageName: `Clean-${stamp()}`, taskId: jollof.id, taskName: 'Jollof', licence: 'Non-exclusive', qaMin: 90, targetCount: 10 },
    actor,
  );
  await addVideoToPackage(pkg.id, pipe.id, actor);
  const v = await validatePackageInDb(pkg.id, actor);
  assert.equal(v.valid, true, v.failures.join('; '));
  assert.equal(v.package.status, 'Validating');
  const sealed = await sealPackage(pkg.id, actor);
  assert.equal(sealed.status, 'Sealed');
  assert.ok(sealed.manifestJson);
  assert.equal(sealed.manifestJson?.videoCount, 1);
  assert.ok(sealed.certificateUrl);
  assert.ok(sealed.certificateText);
  const row = (await getPipeline()).find((x) => x.id === pipe.id);
  assert.equal(row?.status, 'Packaged');
  const qa = (await listReviews()).find((r) => r.pipelineVideoId === pipe.id);
  assert.equal(qa?.status, 'Packaged');
  const ready = await markReadyForDelivery(pkg.id, actor);
  assert.equal(ready.status, 'ReadyForDelivery');
});

test('10. Buyer view is MF-XXXX only; contributor redacts buyerCompany', async () => {
  await seedIfEmpty();
  const { pipe } = await makePackaged();
  const pkg = await createPackage(
    {
      packageName: `Pii-${stamp()}`,
      taskId: jollof.id,
      taskName: 'Jollof',
      licence: 'Non-exclusive',
      qaMin: 90,
      buyerId: 'seed-buyer-kitchen',
      buyerCompany: 'Northgate Foods Ltd',
    },
    actor,
  );
  const filled = await addVideoToPackage(pkg.id, pipe.id, actor);
  (filled as DatasetPackage & { legalName?: string }).legalName = 'Amina Bello';
  const buyer = getPackageForBuyer(filled, 'seed-buyer-kitchen');
  const blob = JSON.stringify(buyer);
  assert.ok(blob.includes('MF-'));
  assert.ok(!blob.includes('Amina Bello'));
  assert.ok(!blob.includes('legalName'));
  assert.ok(!blob.includes('displayName'));
  assert.ok(!blob.includes('"phone"'));
  assert.ok(!blob.includes('"email"'));
  assert.ok(!blob.includes('address'));
  assert.ok(!/face identifier/i.test(blob));
  const contrib = getPackageForContributor(filled, amina.contributorCode);
  assert.equal(contrib.buyerCompany, '[Buyer]');
  assert.ok(!JSON.stringify(contrib).includes('Northgate'));
  const cert = getCertificateForContributor(filled.certificateText || 'licensed to [Northgate Foods Ltd] under');
  assert.match(cert, /\[Buyer\]/);
  const listed = await getPackages({ role: 'buyer', id: 'seed-buyer-kitchen' });
  const sample = JSON.stringify(listed.slice(0, 3));
  assert.ok(!sample.includes(amina.legalName));
});
