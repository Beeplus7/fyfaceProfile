import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { generateTags, runMatching } from './matching.ts';
import { getVideoForBuyer, transitionVideo } from './pipeline.ts';
import { SEED_BRIEFS, SEED_CONTRIBUTORS, SEED_VIDEOS } from './seed.ts';

const jollof = SEED_BRIEFS[0];
const actor = { role: 'buyer' as const, id: 'test' };

test('2. QA min 90 → 85 grows eligible pool', () => {
  const high = runMatching(jollof, SEED_CONTRIBUTORS, { qaMin: 90 });
  const low = runMatching(jollof, SEED_CONTRIBUTORS, { qaMin: 85 });
  assert.ok(low.eligible.length > high.eligible.length, `pool ${high.eligible.length} → ${low.eligible.length}`);
  assert.ok(low.eligible.some((c) => c.contributorCode === 'MF-0002'));
  assert.ok(!high.eligible.some((c) => c.contributorCode === 'MF-0002'));
  assert.equal(high.funnel[0].filter, 'START');
  assert.equal(high.funnel[0].countAfter, 12);
  assert.ok(high.funnel.length === 8);
});

test('3. No licence never appears (not eligible, not locked)', () => {
  const r = runMatching(jollof, SEED_CONTRIBUTORS);
  const six = SEED_CONTRIBUTORS.find((c) => c.contributorCode === 'MF-0006')!;
  assert.equal(six.legal.licenceVersion, '');
  assert.ok(!r.eligible.some((c) => c.contributorCode === 'MF-0006'));
  assert.ok(!r.locked.some((c) => c.contributor.contributorCode === 'MF-0006'));
  assert.ok(r.notShown.some((c) => c.contributor.contributorCode === 'MF-0006' && /licence/i.test(c.reason)));
});

test('4. Missing chest-mount is Locked + To-Do, not hidden', () => {
  const r = runMatching(jollof, SEED_CONTRIBUTORS);
  const four = r.locked.find((x) => x.contributor.contributorCode === 'MF-0004');
  assert.ok(four, 'MF-0004 should be locked');
  assert.match(four.todo, /chest-mount|Upgrade/i);
  assert.ok(!r.notShown.some((x) => x.contributor.contributorCode === 'MF-0004'));
});

test('5. Reshoot: Capturing, version +1, original fileUrl kept, todo set', () => {
  const v = SEED_VIDEOS.find((x) => x.videoId === 'VID-1001' && x.status === 'BuyerQA')!;
  const next = transitionVideo(v, 'Capturing', actor, 'Hands not visible at 01:23');
  assert.equal(next.status, 'Capturing');
  assert.equal(next.buyerDecision, 'Reshoot');
  assert.equal(next.version, v.version + 1);
  assert.equal(next.fileUrl, v.fileUrl);
  assert.equal(next.reshootTodo, 'Reshoot - Hands not visible at 01:23');
});

test('6. Accept with Fail gate is blocked', () => {
  const v = SEED_VIDEOS.find((x) => x.videoId === 'VID-1015')!;
  assert.equal(v.mandatoryGates.privacy, 'Fail');
  assert.throws(() => transitionVideo(v, 'Packaged', actor), /mandatory gate|Fail/i);
  assert.equal(v.status, 'BuyerQA');
});

test('7. Buyer view strips legalName / displayName / phone / email', () => {
  const dirty = {
    ...SEED_VIDEOS[0],
    metadataJson: { legalName: 'Amina Bello', displayName: 'Amina', phone: '+44', email: 'a@b.c', duration: 180 },
  };
  const view = getVideoForBuyer(dirty);
  const blob = JSON.stringify(view);
  assert.ok(view.contributorCode.startsWith('MF-'));
  assert.equal(view.contributorCode, dirty.contributorCode);
  assert.ok(!blob.includes('Amina'));
  assert.ok(!blob.includes('legalName'));
  assert.ok(!blob.includes('displayName'));
  assert.ok(!blob.includes('+44'));
  assert.ok(!('fileUrl' in view));
  assert.equal((view.metadataJson as { duration?: number }).duration, 180);
});

test('8. Contributor accept keeps one row Matched → Accepted → Capturing', () => {
  const v = SEED_VIDEOS.find((x) => x.status === 'Matched')!;
  const contrib = { role: 'contributor' as const, id: v.contributorId };
  const a = transitionVideo(v, 'Accepted', contrib);
  const c = transitionVideo(a, 'Capturing', contrib);
  assert.equal(a.id, v.id);
  assert.equal(c.id, v.id);
  assert.equal(c.status, 'Capturing');
});

test('invalid transition throws', () => {
  const v = SEED_VIDEOS.find((x) => x.status === 'Paid')!;
  assert.throws(() => transitionVideo(v, 'Requested', actor), /INVALID/);
});

test('generateTags match UI chips', () => {
  const c = SEED_CONTRIBUTORS.find((x) => x.contributorCode === 'MF-0001')!;
  const tags = generateTags(c);
  assert.ok(tags.includes('Cooking:L5'));
  assert.ok(tags.includes('Domestic:Yes'));
  assert.ok(tags.includes('Chest:Yes'));
  assert.ok(tags.some((t) => t.startsWith('QA:')));
  assert.ok(tags.includes('Licence:v1.2'));
});
