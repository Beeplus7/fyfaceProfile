import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { SEED_BRIEFS, SEED_CONTRIBUTORS, SEED_VIDEOS } from '../os04/seed.ts';
import { freezeBrief, loadStudioSession } from './fromBrief.ts';
import {
  buildMetadata,
  checkSpec,
  getSessionForBuyer,
  trimVideo,
  validateChecks,
} from './studio.ts';
import { pauseUpload, sha256Hex, uploadFile } from './upload.ts';
import {
  completeUpload,
  createStudioSession,
  getPipeline,
  getSessionsForPipeline,
  listSessions,
  persistProgress,
  seedIfEmpty,
  updateStudioSession,
} from './db.ts';
import type { StudioSession } from './schema.ts';

const jollof = SEED_BRIEFS[0];
const amina = SEED_CONTRIBUTORS[0];
const brake = SEED_BRIEFS[1];
const c2 = SEED_CONTRIBUTORS[1];

function draft(brief = jollof, contrib = amina, video = SEED_VIDEOS.find((v) => v.taskId === brief.id && v.contributorCode === contrib.contributorCode)) {
  return loadStudioSession(brief, contrib, video);
}

test('1. Accept loads frozen briefSnapshot, steps, eligible pay, deadline', () => {
  const s = loadStudioSession(jollof, amina, SEED_VIDEOS.find((v) => v.taskId === 'TB-001' && v.status === 'Accepted') || SEED_VIDEOS.find((v) => v.taskId === 'TB-001') || null);
  assert.equal(s.briefSnapshot.taskName, jollof.taskName);
  assert.deepEqual(s.briefSnapshot.steps, jollof.steps);
  assert.equal(s.briefSnapshot.payPerVideo, jollof.payPerVideo);
  assert.equal(s.briefSnapshot.deadline, jollof.deadline);
  assert.equal(s.steps.length, jollof.steps.length);
  const live = { ...jollof, taskName: 'CHANGED' as typeof jollof.taskName };
  assert.equal(s.briefSnapshot.taskName, 'Make Jollof Rice — Full Sequence');
  assert.notEqual(freezeBrief(live).taskName, s.briefSnapshot.taskName);
});

test('2. 720p30 vs 1080p60 → two failures, upload blocked', () => {
  const s = draft();
  const r = checkSpec(s, { resolution: '720p', fps: 30, codec: 'H.264', mount: 'Chest', angle: '45° down', durationSec: 180 });
  assert.equal(r.failures.length >= 2, true, String(r.failures));
  assert.ok(r.failures.some((f) => /720p/i.test(f)));
  assert.ok(r.failures.some((f) => /FPS 30/i.test(f)));
  assert.equal(r.pass, false);
});

test('3. 1080p60 matching Brief → checkSpec passes', () => {
  const s = draft();
  const r = checkSpec(s, {
    resolution: jollof.techSpec.resolution,
    fps: jollof.techSpec.fps,
    codec: jollof.techSpec.codec,
    mount: jollof.techSpec.mount,
    angle: jollof.techSpec.angle,
    durationSec: 180,
  });
  assert.equal(r.pass, true, String(r.failures));
});

test('4. Privacy Fail and Safety Fail block upload', () => {
  const s = draft();
  s.checks.privacy = 'Fail';
  s.checks.safety = 'Pass';
  s.checks.framing = 'Pass';
  s.checks.handsVisible = true;
  const p = validateChecks(s);
  assert.equal(p.canUpload, false);
  assert.ok(p.blockers.some((b) => /Privacy Fail/i.test(b)));
  s.checks.privacy = 'Pass';
  s.checks.safety = 'Fail';
  const sf = validateChecks(s);
  assert.equal(sf.canUpload, false);
  assert.ok(sf.blockers.some((b) => /Safety Fail/i.test(b)));
});

test('5. Trim keeps originalFileUrl, new edited URL, version unchanged', () => {
  const s = draft();
  s.originalFileUrl = 'os05://original/keep-me';
  s.version = 1;
  const next = trimVideo(s, 10, 100);
  assert.equal(next.originalFileUrl, 'os05://original/keep-me');
  assert.ok(next.editedFileUrl && next.editedFileUrl !== s.originalFileUrl);
  assert.equal(next.version, 1);
  assert.ok(next.steps[0].startSec >= 9);
});

test('6. Upload pause at 50% then resume does not restart at 0', async () => {
  const s = draft();
  const file = new Uint8Array(64).fill(7);
  let last = 0;
  const first = await uploadFile(s, file, async (pct) => {
    last = pct;
    if (pct >= 50) pauseUpload(s.id);
  });
  assert.equal(first.ok, false);
  assert.ok(last >= 50, `paused at ${last}`);
  const second = await uploadFile(s, file, (pct) => {
    last = pct;
  });
  assert.equal(second.ok, true);
  assert.equal(last, 100);
  assert.ok(second.checksum.length === 64);
});

test('7. Checksum mismatch → Failed, pipeline does not move to Uploaded', async () => {
  const created = await createStudioSession(jollof, amina, {
    ...SEED_VIDEOS[0],
    id: 'pv-test-mismatch',
    reshootTodo: 'test mismatch',
    version: 1,
  });
  const actor = { role: 'contributor' as const, id: created.contributorId };
  await updateStudioSession(created.id, { originalChecksum: 'abc' }, actor);
  const before = created.status;
  const fail = await completeUpload(created.id, { fileUrl: 'x', checksum: 'nope', fileSizeBytes: 1 });
  assert.equal(fail.uploadStatus, 'Failed');
  assert.notEqual(fail.status, 'Uploaded');
  assert.ok(before !== 'Uploaded' || fail.status !== 'Uploaded');
});

test('9. Buyer view is contributorCode only — no PII', () => {
  const s = draft();
  (s.metadataJson as StudioSession['metadataJson'] & { legalName?: string }).legalName = 'Amina Bello';
  const view = getSessionForBuyer(s);
  const blob = JSON.stringify(view);
  assert.ok(view.contributorCode.startsWith('MF-'));
  assert.ok(!blob.includes('Amina'));
  assert.ok(!blob.includes('legalName'));
  assert.ok(!blob.includes('displayName'));
  assert.ok(!blob.includes('phone'));
  assert.ok(!('contributorId' in view));
  assert.ok(!blob.includes(amina.legalName));
});

test('10. Reshoot copies To-Do, new session version +1, old kept', () => {
  const pv = {
    ...SEED_VIDEOS.find((v) => v.videoId === 'VID-1001')!,
    reshootTodo: 'Reshoot - Hands not visible at 01:23',
    version: 2,
    status: 'Capturing' as const,
  };
  const old = loadStudioSession(jollof, amina, { ...pv, reshootTodo: '', version: 1 });
  const neu = loadStudioSession(jollof, amina, pv);
  assert.match(neu.reshootTodo, /Hands not visible/);
  assert.equal(neu.version, pv.version + 1);
  assert.equal(old.version, 1);
  assert.notEqual(neu.id, old.id);
  assert.equal(neu.originalFileUrl, '');
  assert.equal(old.id !== neu.id, true);
});

test('8+6+7 live REST: seed, pause persist, mismatch fails, match uploads same pipeline row', async () => {
  const seeded = await seedIfEmpty();
  const sessions = await listSessions();
  assert.ok(sessions.length >= 1, 'os05_studio_sessions must exist on live REST');
  const capturing = sessions.find((s) => s.status === 'Capturing') || sessions[0];
  assert.ok(capturing.briefSnapshot.taskName);

  const brief = SEED_BRIEFS[1];
  const contrib = c2;
  const beforePipe = await getPipeline(brief.id);
  const beforeCount = beforePipe.length;
  const created = await createStudioSession(
    brief,
    contrib,
    {
      ...(SEED_VIDEOS.find((v) => v.taskId === brief.id && v.contributorCode === contrib.contributorCode) || SEED_VIDEOS[0]),
      reshootTodo: 'live-test-upload',
      version: 1,
    },
  );
  await persistProgress(created.id, 50, 'Paused');
  const mid = (await listSessions()).find((s) => s.id === created.id)!;
  assert.equal(mid.uploadProgress, 50);
  assert.equal(mid.uploadStatus, 'Paused');
  await persistProgress(created.id, 50, 'Uploading');
  const resumed = (await listSessions()).find((s) => s.id === created.id)!;
  assert.equal(resumed.uploadProgress, 50);

  const bytes = new Uint8Array(32).fill(3);
  const sum = await sha256Hex(bytes);
  const actor = { role: 'contributor' as const, id: created.contributorId };
  await updateStudioSession(created.id, { originalChecksum: sum, originalFileUrl: 'os05://original/' + created.id }, actor);
  const fail = await completeUpload(created.id, { fileUrl: 'x', checksum: 'deadbeef', fileSizeBytes: 32 });
  assert.equal(fail.uploadStatus, 'Failed');
  assert.notEqual(fail.status, 'Uploaded');

  const ok = await completeUpload(created.id, { fileUrl: 'os05://original/' + created.id, checksum: sum, fileSizeBytes: 32 });
  assert.equal(ok.status, 'Uploaded');
  assert.equal(ok.uploadStatus, 'Complete');
  const afterPipe = await getPipeline(brief.id);
  assert.equal(afterPipe.length, beforeCount);
  if (created.pipelineVideoId) {
    const row = afterPipe.find((v) => v.id === created.pipelineVideoId);
    if (row) assert.equal(row.status, 'Uploaded');
  }
  const versions = (await getSessionsForPipeline(brief.id)).map((s) => s.id);
  assert.ok(versions.includes(created.id));
  void seeded;
});
