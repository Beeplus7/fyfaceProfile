import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { SEED_BRIEFS, SEED_CONTRIBUTORS, SEED_VIDEOS } from '../os04/seed.ts';
import { getPipeline, seedIfEmpty as seedOs04 } from '../os04/db.ts';
import { completeUpload, createStudioSession, listSessions, seedIfEmpty as seedOs05 } from '../os05/db.ts';
import { sha256Hex } from '../os05/upload.ts';
import { supabase } from '../supabase.ts';
import type { PipelineVideo } from '../os04/schema.ts';
import {
  applyDecision,
  createQAReview,
  getQAQueue,
  getReview,
  listReviews,
  saveHumanQA,
  seedIfEmpty,
  sendToBuyerQA,
  updateQAReview,
} from './db.ts';
import { applyBuyerDecision, applyHumanQA, checkGates, getReviewForBuyer, runAutoQA, verdictFor } from './qa.ts';
import { passGates, pendingGates, type QaReview } from './schema.ts';
import { SEED_REVIEWS } from './seed.ts';

const jollof = SEED_BRIEFS[0];
const amina = SEED_CONTRIBUTORS[0];
const actor = { role: 'admin' as const, id: 'os06-test' };

function reviewFixture(over: Partial<QaReview> = {}): QaReview {
  const base = SEED_REVIEWS.find((r) => r.id === 'qa-2001')!;
  return {
    ...base,
    id: over.id || crypto.randomUUID(),
    pipelineVideoId: over.pipelineVideoId || `pipe-test-${crypto.randomUUID().slice(0, 8)}`,
    videoId: over.videoId || `VID-T${Date.now().toString().slice(-4)}`,
    mandatoryGates: passGates(),
    humanQa: { reviewerCode: '', score: null, notes: '', confirmedAuto: false, reviewedAt: '' },
    ...over,
  };
}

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

test('2. AutoQA 92 vs qaMin 90 Pass; 82 vs 90 Review until HumanQA override', () => {
  assert.equal(verdictFor(92, 90), 'Pass');
  assert.equal(verdictFor(82, 90), 'Review');
  const pass = reviewFixture({
    autoQa: { ...SEED_REVIEWS[0].autoQa, total: 92, verdict: 'Pass' },
    qaMin: 90,
    mandatoryGates: passGates(),
  });
  const g1 = checkGates(pass);
  assert.equal(g1.canAccept, true, g1.blockers.join('; '));
  const low = reviewFixture({
    autoQa: { ...SEED_REVIEWS[0].autoQa, total: 82, verdict: 'Review' },
    qaMin: 90,
    mandatoryGates: passGates(),
    humanQa: { reviewerCode: '', score: null, notes: '', confirmedAuto: false, reviewedAt: '' },
  });
  const g2 = checkGates(low);
  assert.equal(g2.canAccept, false);
  assert.ok(g2.blockers.some((b) => /QA min/i.test(b)));
  const lifted = applyHumanQA(low, { reviewerCode: 'QA-001', score: 91, notes: 'Hands visible', confirmedAuto: false });
  assert.equal(lifted.humanQa.score, 91);
  assert.equal(lifted.status, 'HumanQA');
  const g3 = checkGates(lifted);
  assert.equal(g3.canAccept, true, g3.blockers.join('; '));
});

test('3. Privacy Fail on VID-1015 score 95 blocks Accept', () => {
  const r = SEED_REVIEWS.find((x) => x.videoId === 'VID-1015')!;
  assert.equal(r.autoQa.total, 95);
  assert.equal(r.mandatoryGates.privacy.status, 'Fail');
  const g = checkGates(r);
  assert.equal(g.canAccept, false);
  assert.ok(g.blockers.some((b) => /Privacy Fail/i.test(b)));
  assert.throws(() => applyBuyerDecision(r, 'Accept', ''), /Blocked by gates/);
});

test('4. Safety Fail blocks Accept the same way', () => {
  const r = reviewFixture({
    autoQa: { ...SEED_REVIEWS[0].autoQa, total: 95, verdict: 'Pass' },
    qaMin: 90,
    mandatoryGates: { ...passGates(), safety: { status: 'Fail', reason: 'Unsafe tool use' } },
  });
  const g = checkGates(r);
  assert.equal(g.canAccept, false);
  assert.ok(g.blockers.some((b) => /Safety Fail/i.test(b)));
  assert.throws(() => applyBuyerDecision(r, 'Accept', ''), /Blocked by gates/);
});

test('10. Buyer view is MF-XXXX only — no PII', () => {
  const dirty = reviewFixture({
    contributorCode: 'MF-0001',
    contributorId: 'c-mf-0001',
    studioSessionId: 'sess-secret',
  });
  (dirty as QaReview & { legalName?: string }).legalName = 'Amina Bello';
  const view = getReviewForBuyer(dirty);
  const blob = JSON.stringify(view);
  assert.ok(view.contributorCode.startsWith('MF-'));
  assert.ok(!blob.includes('Amina'));
  assert.ok(!blob.includes('legalName'));
  assert.ok(!blob.includes('displayName'));
  assert.ok(!blob.includes('phone'));
  assert.ok(!blob.includes('email'));
  assert.ok(!blob.includes('address'));
  assert.ok(!blob.includes('face'));
  assert.ok(!('contributorId' in view));
  assert.ok(!('studioSessionId' in view));
  assert.ok(!blob.includes(amina.legalName));
});

test('runAutoQA: handsVisible and matching spec score full technical + handTool', () => {
  const session = {
    checks: { privacy: 'Pass' as const, safety: 'Pass' as const, framing: 'Pass' as const, handsVisible: true, lighting: 'Good' as const, angleOk: true, durationOk: true },
    steps: jollof.steps.map((title, i) => ({ stepNo: i + 1, title, startSec: i * 20, endSec: i * 20 + 18, note: '' })),
    metadataJson: {
      taskId: jollof.id,
      contributorCode: 'MF-0001',
      equipment: { mount: jollof.techSpec.mount, resolution: jollof.techSpec.resolution, fps: jollof.techSpec.fps, codec: jollof.techSpec.codec },
      environment: jollof.environment,
      timestamps: { recordedAt: '', uploadedAt: '' },
      durationSec: 180,
      codec: jollof.techSpec.codec,
      fileSizeBytes: 1,
      checksum: 'abc',
    },
    briefSnapshot: { techSpec: jollof.techSpec, steps: jollof.steps },
  };
  const auto = runAutoQA(SEED_VIDEOS[0], session as never, jollof);
  assert.equal(auto.handTool, 15);
  assert.equal(auto.technical, 10);
  assert.equal(auto.framing, 20);
  assert.equal(auto.adherence, 5);
  assert.equal(auto.verdict, verdictFor(auto.total, jollof.qaMin));
});

test('1. Upload in OS 05 → QAReview AutoQA, qaMin copied, gates Pending', async () => {
  await seedOs04();
  await seedOs05();
  await seedIfEmpty();
  const video: PipelineVideo = {
    ...(SEED_VIDEOS.find((v) => v.taskId === jollof.id && v.contributorCode === amina.contributorCode) || SEED_VIDEOS[0]),
    id: crypto.randomUUID(),
    videoId: `VID-U${Date.now().toString().slice(-5)}`,
    taskId: jollof.id,
    taskName: jollof.taskName,
    contributorId: amina.id,
    contributorCode: amina.contributorCode,
    status: 'Capturing',
    version: 1,
    updatedAt: new Date().toISOString(),
  };
  await putPipeline(video);
  const session = await createStudioSession(jollof, amina, { ...video, reshootTodo: 'os06-test-1', version: 1 });
  const bytes = new Uint8Array(24).fill(9);
  const sum = await sha256Hex(bytes);
  await completeUpload(session.id, { fileUrl: 'os05://original/' + session.id, checksum: sum, fileSizeBytes: 24 });
  const uploaded = (await listSessions()).find((s) => s.id === session.id);
  assert.equal(uploaded?.status, 'Uploaded');
  const created = await createQAReview(video, uploaded || session, jollof);
  assert.equal(created.status, 'AutoQA');
  assert.equal(created.qaMin, jollof.qaMin);
  assert.equal(created.mandatoryGates.privacy.status, 'Pending');
  assert.equal(created.mandatoryGates.safety.status, 'Pending');
  assert.ok(typeof created.autoQa.total === 'number');
  const q = await getQAQueue(actor);
  assert.ok(q.raw.some((r) => r.id === created.id));
});

test('5. HumanQA overrides AutoQA 82 → 91, reviewerCode only', async () => {
  await seedIfEmpty();
  const video: PipelineVideo = {
    ...SEED_VIDEOS[0],
    id: crypto.randomUUID(),
    videoId: `VID-H${Date.now().toString().slice(-5)}`,
    status: 'AutoQA',
    updatedAt: new Date().toISOString(),
  };
  await putPipeline(video);
  const draft = reviewFixture({
    pipelineVideoId: video.id,
    videoId: video.videoId,
    status: 'AutoQA',
    qaMin: 90,
    autoQa: { ...SEED_REVIEWS[0].autoQa, total: 82, verdict: 'Review' },
    mandatoryGates: passGates(),
  });
  const inserted = await createQAReview({ ...video, id: video.id }, null, jollof);
  const withScore = await updateQAReview(inserted.id, { autoQa: draft.autoQa, qaMin: 90, mandatoryGates: passGates() }, actor);
  const human = await saveHumanQA(
    withScore.id,
    { reviewerCode: 'QA-001', score: 91, notes: 'Hands visible at 01:23', confirmedAuto: false },
    actor,
  );
  assert.equal(human.humanQa.score, 91);
  assert.equal(human.humanQa.reviewerCode, 'QA-001');
  assert.match(human.humanQa.reviewerCode, /^QA-/);
  assert.equal(human.status, 'HumanQA');
  const buyer = await sendToBuyerQA(human.id, actor);
  assert.equal(buyer.status, 'BuyerQA');
  const blob = JSON.stringify(getReviewForBuyer(buyer));
  assert.ok(!blob.includes(amina.legalName));
  assert.ok(!blob.includes('displayName'));
});

test('6. Buyer Accept with gates Pass + score ≥ qaMin → Packaged, same pipeline row', async () => {
  await seedIfEmpty();
  const video: PipelineVideo = {
    ...SEED_VIDEOS[0],
    id: crypto.randomUUID(),
    videoId: `VID-A${Date.now().toString().slice(-5)}`,
    status: 'BuyerQA',
    version: 1,
    qaScore: null,
    buyerDecision: 'Pending',
    updatedAt: new Date().toISOString(),
  };
  await putPipeline(video);
  const before = (await getPipeline()).filter((v) => v.taskId === video.taskId).length;
  const review = await createQAReview(video, null, jollof);
  await updateQAReview(
    review.id,
    {
      status: 'BuyerQA',
      qaMin: 90,
      autoQa: { ...review.autoQa, total: 92, verdict: 'Pass' },
      mandatoryGates: passGates(),
      humanQa: { reviewerCode: 'QA-001', score: 92, notes: 'ok', confirmedAuto: true, reviewedAt: new Date().toISOString() },
    },
    actor,
  );
  const { review: packed, pipelineId } = await applyDecision(review.id, 'Accept', '', actor);
  assert.equal(packed.status, 'Packaged');
  assert.equal(packed.buyerDecision.decision, 'Accepted');
  assert.equal(pipelineId, video.id);
  const after = await getPipeline();
  assert.equal(after.filter((v) => v.taskId === video.taskId).length, before);
  const row = after.find((v) => v.id === video.id);
  assert.ok(row);
  assert.equal(row.status, 'Packaged');
  assert.equal(row.buyerDecision, 'Accepted');
  assert.equal(row.qaScore, 92);
});

test('7. Buyer Accept with gate Fail is blocked, not Packaged', async () => {
  await seedIfEmpty();
  const video: PipelineVideo = {
    ...SEED_VIDEOS[0],
    id: crypto.randomUUID(),
    videoId: `VID-B${Date.now().toString().slice(-5)}`,
    status: 'BuyerQA',
    updatedAt: new Date().toISOString(),
  };
  await putPipeline(video);
  const review = await createQAReview(video, null, jollof);
  await updateQAReview(
    review.id,
    {
      status: 'BuyerQA',
      autoQa: { ...review.autoQa, total: 95, verdict: 'Pass' },
      mandatoryGates: { ...passGates(), privacy: { status: 'Fail', reason: 'Face at 01:12' } },
    },
    actor,
  );
  await assert.rejects(() => applyDecision(review.id, 'Accept', '', actor), /Blocked by gates/);
  const cur = (await listReviews()).find((r) => r.id === review.id)!;
  assert.notEqual(cur.status, 'Packaged');
  const row = (await getPipeline()).find((v) => v.id === video.id);
  assert.notEqual(row?.status, 'Packaged');
});

test('8. Buyer Reject with reason; empty reason throws', async () => {
  await seedIfEmpty();
  const video: PipelineVideo = {
    ...SEED_VIDEOS[0],
    id: crypto.randomUUID(),
    videoId: `VID-R${Date.now().toString().slice(-5)}`,
    status: 'BuyerQA',
    updatedAt: new Date().toISOString(),
  };
  await putPipeline(video);
  const review = await createQAReview(video, null, jollof);
  await updateQAReview(review.id, { status: 'BuyerQA', mandatoryGates: passGates() }, actor);
  await assert.rejects(() => applyDecision(review.id, 'Reject', '  ', actor), /reason/i);
  const { review: rejected } = await applyDecision(review.id, 'Reject', 'Hands not visible at 01:23', actor);
  assert.equal(rejected.status, 'Rejected');
  assert.equal(rejected.buyerDecision.decision, 'Rejected');
  assert.match(rejected.buyerDecision.reason, /Hands not visible/);
  const row = (await getPipeline()).find((v) => v.id === video.id)!;
  assert.equal(row.buyerDecision, 'Rejected');
  assert.equal(row.rejectReason, 'Hands not visible at 01:23');
});

test('9. Buyer Reshoot → Capturing, To-Do, version +1, old review kept, OS 05 new session', async () => {
  await seedOs05();
  await seedIfEmpty();
  const video: PipelineVideo = {
    ...SEED_VIDEOS[0],
    id: crypto.randomUUID(),
    videoId: `VID-S${Date.now().toString().slice(-5)}`,
    taskId: jollof.id,
    contributorId: amina.id,
    contributorCode: amina.contributorCode,
    status: 'BuyerQA',
    version: 1,
    updatedAt: new Date().toISOString(),
  };
  await putPipeline(video);
  const review = await createQAReview(video, null, jollof);
  await updateQAReview(review.id, { status: 'BuyerQA', version: 1, mandatoryGates: passGates() }, actor);
  const beforeSessions = (await listSessions()).filter((s) => s.taskId === jollof.id && s.contributorCode === amina.contributorCode);
  const { review: shot } = await applyDecision(review.id, 'Reshoot', 'Hands not visible', actor);
  assert.equal(shot.status, 'Reshoot');
  assert.equal(shot.buyerDecision.decision, 'Reshoot');
  assert.equal(shot.buyerDecision.reshootTodo, 'Reshoot - Hands not visible');
  assert.equal(shot.version, 2);
  const kept = (await listReviews()).find((r) => r.id === review.id);
  assert.ok(kept);
  assert.equal(kept.status, 'Reshoot');
  const row = (await getPipeline()).find((v) => v.id === video.id)!;
  assert.equal(row.status, 'Capturing');
  assert.equal(row.version, 2);
  assert.equal(row.reshootTodo, 'Reshoot - Hands not visible');
  const afterSessions = (await listSessions()).filter((s) => s.taskId === jollof.id && s.contributorCode === amina.contributorCode);
  assert.ok(afterSessions.length >= beforeSessions.length);
  const neu = afterSessions.sort((a, b) => b.version - a.version)[0];
  assert.ok(neu.version >= 2);
  assert.match(neu.reshootTodo, /Hands not visible/);
});

test('3 live: VID-1015 seed is blocked; getReviewForBuyer strips PII', async () => {
  await seedIfEmpty();
  const q = await getQAQueue(actor);
  const r = q.raw.find((x) => x.videoId === 'VID-1015');
  assert.ok(r, 'VID-1015 seed must exist on live REST');
  assert.equal(checkGates(r).canAccept, false);
  const view = await getReview(r.id, { role: 'buyer', id: 'seed-buyer-kitchen' });
  const blob = JSON.stringify(view);
  assert.ok(blob.includes('MF-'));
  assert.ok(!blob.includes('legalName'));
  assert.ok(!blob.includes('Amina'));
});
