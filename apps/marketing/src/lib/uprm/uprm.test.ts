import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { seedIfEmpty as seedOs04 } from '../os04/db.ts';
import { seedIfEmpty as seedOs05 } from '../os05/db.ts';
import { seedIfEmpty as seedOs06 } from '../os06/db.ts';
import { seedIfEmpty as seedOs07 } from '../os07/db.ts';
import { seedIfEmpty as seedOs08 } from '../os08/db.ts';
import { seedIfEmpty as seedOs09 } from '../os09/db.ts';
import { seedIfEmpty as seedOs10 } from '../os10/db.ts';
import { getPipeline } from '../os04/db.ts';
import { getPayments } from '../os09/db.ts';
import { getPackages } from '../os07/db.ts';
import { getDeliveries } from '../os08/db.ts';
import { getCertificates } from '../os10/db.ts';
import { supabase } from '../supabase.ts';
import {
  BUYER_OS_META,
  CONTRIBUTOR_OS_META,
  OS_ROUTES,
  bannerCopy,
  bannerPath,
  contributorPublicView,
  countdownProgress,
  dashboardPath,
  displayTaskId,
  mfcFromEligible,
  nextCountdown,
  osHref,
  roleMismatchPath,
  shouldShowBanner,
  stripPii,
  walletFromPayouts,
} from './schema.ts';
import {
  loadOnboardingMemory,
  loadUprmDashboard,
  markBannerShown,
  writeUprmEvent,
} from './db.ts';
import { COMMAND_REQUESTS, matchesRequestFilter, requestFromBrief } from './requestFeed.ts';
import type { TaskBrief } from '../os04/schema.ts';

function stamp() {
  return Date.now().toString(36).slice(-6);
}

const admin = { role: 'admin' as const, id: 'uprm-test' };

test('0. seed OS 04–10 if empty', async () => {
  await seedOs04();
  await seedOs05();
  await seedOs06();
  await seedOs07();
  await seedOs08();
  await seedOs09();
  await seedOs10();
});

test('1. Onboarding memory: name + MF-XXXX + PDID + MICA load from Postgres, not Demo User', async () => {
  const code = `MF-U${stamp().toUpperCase()}`;
  const id = crypto.randomUUID();
  const payload = {
    id,
    code,
    phase: 10,
    draft: false,
    identity: {
      displayName: 'Olawale Toks',
      firstName: 'Olawale',
      city: 'Oldham OL1',
      language: 'English',
      kycStatus: 'passed',
      kycRef: 'PDID-TOK',
    },
    skills: { primary: 'Cooking', categories: ['Cooking'], employment: 'Evenings' },
    environment: { recordWhere: 'OL1/OL2/OL8' },
    consents: {
      items: [
        { id: 'C04', accepted: true, version: 'v1.2', at: '2026-12-01T10:00:00.000Z' },
        { id: 'C05', accepted: true, version: 'v1.2', at: '2026-12-01T10:00:00.000Z' },
      ],
    },
    conversation: [],
  };
  const { error } = await supabase!.from('mica_contributors').upsert(
    { id, code, status: 'Active', level: 3, phase: 10, payload, updated_at: new Date().toISOString() },
    { onConflict: 'id' },
  );
  if (error) throw new Error(error.message);
  const mem = await loadOnboardingMemory(code, 'contributor');
  assert.ok(mem);
  assert.equal(mem!.displayName, 'Olawale Toks');
  assert.notEqual(mem!.displayName.toLowerCase(), 'demo user');
  assert.notEqual(mem!.displayName.toLowerCase(), 'demo');
  assert.equal(mem!.mfCode, code);
  assert.ok(mem!.mfCode.startsWith('MF-'));
  assert.equal(mem!.pdidStatus, 'Verified');
  assert.equal(mem!.micaConsent, 'Signed');
  assert.equal(mem!.micaLicenceVersion, 'v1.2');
  assert.equal(mem!.complete, true);
  assert.ok(!('legalName' in mem!));
  assert.ok(!('email' in mem!));
  assert.ok(!('phone' in mem!));
});

test('2. Banner: shows once after onboarding, counts 5-4-3-2-1, auto-redirects to contributor UPRM', async () => {
  const code = `MF-U${stamp().toUpperCase()}`;
  assert.equal(shouldShowBanner(true, false), true);
  const seq: number[] = [];
  let n = 5;
  while (n > 0) {
    seq.push(n);
    n = nextCountdown(n);
  }
  assert.deepEqual(seq, [5, 4, 3, 2, 1]);
  assert.equal(n, 0);
  assert.equal(countdownProgress(5), 100);
  assert.equal(countdownProgress(0), 0);
  const dest = dashboardPath('contributor', code);
  assert.equal(dest, `/dataset-store/uprm?role=contributor&user=${encodeURIComponent(code)}`);
  await markBannerShown(code, 'contributor');
  const dash = await loadUprmDashboard(code, 'contributor');
  assert.equal(dash.state?.bannerShown, true);
  assert.equal(shouldShowBanner(true, dash.state!.bannerShown), false);
});

test('3. Banner skip: Go to Dashboard Now redirects immediately', async () => {
  const code = 'MF-SKIP1';
  const skip = dashboardPath('contributor', code);
  assert.ok(skip.includes('role=contributor'));
  assert.ok(skip.includes('user=MF-SKIP1'));
  assert.ok(!skip.includes('onboarding-complete'));
  assert.equal(nextCountdown(5) < 5, true);
});

test('4. Banner no-replay: refresh after redirect does NOT show banner again', async () => {
  const code = `MF-U${stamp().toUpperCase()}`;
  await markBannerShown(code, 'contributor');
  const a = await loadUprmDashboard(code, 'contributor');
  const b = await loadUprmDashboard(code, 'contributor');
  assert.equal(a.showBanner, false);
  assert.equal(b.showBanner, false);
  assert.equal(a.state?.bannerShown, true);
  assert.ok(!bannerPath('contributor', code).includes('banner_shown'));
});

test('5. Banner role: buyer sees buyer banner, never contributor banner', async () => {
  const bcode = `MB-U${stamp().toUpperCase()}`;
  const id = crypto.randomUUID();
  const payload = {
    id,
    code: bcode,
    phase: 10,
    draft: false,
    company: { kycStatus: 'passed', country: 'UK' },
    legal: {
      items: [
        { id: 'L01', accepted: true, version: 'v1.0', at: '2026-12-01T10:00:00.000Z' },
        { id: 'L03', accepted: true, version: 'v1.0', at: '2026-12-01T10:00:00.000Z' },
      ],
    },
    conversation: [],
  };
  const { error } = await supabase!.from('mica_buyers').upsert(
    { id, code: bcode, status: 'Active', level: 2, phase: 10, payload, updated_at: new Date().toISOString() },
    { onConflict: 'id' },
  );
  if (error) throw new Error(error.message);
  const mem = await loadOnboardingMemory(bcode, 'buyer');
  assert.ok(mem);
  const copy = bannerCopy('buyer', mem!.displayName, bcode, mem!.pdidStatus, mem!.micaConsent);
  assert.equal(copy.title, 'Welcome Buyer!');
  assert.equal(copy.live, 'Your MyFace buyer gateway is live.');
  assert.ok(!copy.title.includes('Olawale'));
  assert.ok(!copy.live.toLowerCase().includes('contributor'));
  const contrib = bannerCopy('contributor', 'Olawale Toks', 'MF-8842', 'Verified', 'Signed');
  assert.equal(contrib.title, 'Welcome Olawale Toks!');
  assert.ok(contrib.live.includes('contributor profile'));
  const dest = dashboardPath('buyer', bcode);
  assert.ok(dest.includes('role=buyer'));
});

test('6. Wallet: MFC balance + transactions match OS 09 REST', async () => {
  const pays = await getPayments(admin);
  const payouts = pays.flatMap((r) => r.payouts);
  const code = payouts[0]?.contributorCode;
  if (!code) {
    const empty = walletFromPayouts([]);
    assert.equal(empty.balance, 0);
    return;
  }
  const mine = payouts.filter((p) => p.contributorCode === code);
  const expected = walletFromPayouts(mine);
  const dash = await loadUprmDashboard(code, 'contributor');
  assert.equal(dash.wallet.balance, expected.balance);
  assert.equal(dash.wallet.totalEarned, expected.totalEarned);
  assert.equal(dash.wallet.readyToSpend, expected.readyToSpend);
  assert.equal(dash.wallet.totalSpent, 0);
  assert.equal(dash.txs.length, mine.length);
  for (const tx of dash.txs) {
    assert.ok(mine.some((p) => mfcFromEligible(p.netEligible) === tx.mfcValue));
  }
});

test('7. Tasks: Active Tasks + Task Info Cards match OS 04 REST', async () => {
  const pipe = await getPipeline();
  const code = pipe.find((v) => v.contributorCode)?.contributorCode;
  if (!code) {
    const dash = await loadUprmDashboard('MF-NONE', 'contributor');
    assert.equal(dash.tasks.length, 0);
    return;
  }
  const activeStatuses = new Set([
    'Requested',
    'Briefed',
    'Matched',
    'Accepted',
    'Capturing',
    'Uploaded',
    'AutoQA',
    'HumanQA',
    'BuyerQA',
    'Packaged',
  ]);
  const active = pipe.filter((v) => v.contributorCode === code && activeStatuses.has(v.status));
  const dash = await loadUprmDashboard(code, 'contributor');
  assert.equal(dash.tasks.length, active.length);
  for (const t of dash.tasks) {
    assert.ok(active.some((v) => v.taskId === t.id));
  }
});

test('8. OS Grid: all 10 OS cards render, each CTA goes to /dataset-store/osXX, no VGC prices, no game farm', async () => {
  assert.equal(OS_ROUTES.length, 10);
  assert.equal(CONTRIBUTOR_OS_META.length, 10);
  assert.equal(BUYER_OS_META.length, 10);
  const blob = JSON.stringify({ CONTRIBUTOR_OS_META, BUYER_OS_META });
  assert.ok(!/16k|22k|25k|FREE|VGC|game farm|Power Tap|VisaGuide/i.test(blob));
  const dash = await loadUprmDashboard('MF-0001', 'contributor');
  assert.equal(dash.osGrid.length, 10);
  dash.osGrid.forEach((c, i) => {
    const n = String(i + 1).padStart(2, '0');
    assert.ok(c.href.startsWith(`/dataset-store/os${n}`));
    assert.equal(osHref(n, 'contributor').startsWith(`/dataset-store/os${n}`), true);
  });
});

test('9. Timeline + Activity: Jollof-100 chain PKG-001 → DEL-003 → PAY-003 → CERT-001 if in DB, else empty', async () => {
  const pkgs = await getPackages(admin);
  const dels = (await getDeliveries(admin)).map((r) => r.delivery);
  const pays = await getPayments(admin);
  const certs = await getCertificates(admin);
  const hasPkg = pkgs.some((p) => p.packageId === 'PKG-001' || /jollof/i.test(`${p.packageName} ${p.taskName}`));
  const hasDel = dels.some((d) => d.deliveryId === 'DEL-003' || d.packageCode === 'PKG-001');
  const hasPay = pays.some((r) => r.payment.paymentId === 'PAY-003' || r.payment.packageCode === 'PKG-001');
  const hasCert = certs.some((c) => c.certificateId === 'CERT-001' || c.packageCode === 'PKG-001');
  const dash = await loadUprmDashboard('MF-0001', 'contributor');
  if (hasPkg || hasDel || hasPay || hasCert) {
    const ids = dash.timeline.map((s) => s.id).join(' ');
    if (hasPkg) assert.ok(ids.includes('PKG-001') || dash.timelineTitle === 'Jollof-100');
    if (hasDel) assert.ok(ids.includes('DEL-003') || dash.activity.some((a) => a.linkedId === 'DEL-003'));
    if (hasPay) assert.ok(ids.includes('PAY-003') || dash.activity.some((a) => a.linkedId === 'PAY-003'));
    if (hasCert) assert.ok(ids.includes('CERT-001') || dash.activity.some((a) => a.linkedId === 'CERT-001'));
  } else {
    assert.ok(!dash.timeline.some((s) => s.id === 'PKG-001'));
  }
  assert.equal(displayTaskId('TB-001', 'Make Jollof Rice'), 'Jollof-100');
});

test('10. Role separation: contributor cannot see buyer UPRM data; buyer cannot see contributor personal data. No IDB / localStorage fallback', async () => {
  assert.equal(roleMismatchPath('buyer', 'MF-0001'), '/dataset-store/uprm?role=contributor&user=MF-0001');
  assert.equal(roleMismatchPath('contributor', 'MB-0099'), '/dataset-store/uprm?role=buyer&user=MB-0099');
  const dirty = {
    legalName: 'Amina Bello',
    phone: '+234800000000',
    email: 'amina@example.com',
    address: '12 Broad St',
    face: 'face-id',
    buyerCompany: 'Kitchen robotics lab',
    buyerId: 'B-009',
    contributorCode: 'MF-0001',
  };
  const contrib = contributorPublicView(dirty);
  assert.equal(contrib.buyerCompany, '[Buyer]');
  assert.equal(contrib.buyerId, '');
  const buyer = stripPii(dirty);
  const blob = JSON.stringify(buyer);
  assert.ok(!blob.includes('Amina Bello'));
  assert.ok(!blob.includes('+234800000000'));
  assert.ok(!blob.includes('amina@example.com'));
  assert.ok(!blob.includes('12 Broad St'));
  assert.ok(!blob.includes('face-id'));
  const here = dirname(fileURLToPath(import.meta.url));
  const src = readFileSync(join(here, 'db.ts'), 'utf8');
  assert.ok(!/localStorage/.test(src));
  assert.ok(!/indexedDB/i.test(src));
  assert.ok(!/mock array/i.test(src));
  const ev = await writeUprmEvent('MF-0001', 'contributor', 'certified', 'CERT-001');
  assert.equal(ev.eventType, 'certified');
  assert.equal(ev.linkedId, 'CERT-001');
});

test('11. Request feed: Image-2 cards, no VGC / cash-out / shop rates; command-center brief maps without buyerCompany', () => {
  const blob = JSON.stringify(COMMAND_REQUESTS);
  assert.ok(!/VGC|16k|22k|25k|FREE|cash-out guaranteed|\$\d/i.test(blob));
  assert.equal(COMMAND_REQUESTS.length, 6);
  assert.ok(COMMAND_REQUESTS.every((r) => /eligible|spend-only/i.test(`${r.rate} ${r.formula} ${r.mfc}`)));
  assert.ok(matchesRequestFilter(COMMAND_REQUESTS[0], 'Oldham', ''));
  assert.ok(matchesRequestFilter(COMMAND_REQUESTS[2], 'Language', 'yoruba'));
  assert.equal(matchesRequestFilter(COMMAND_REQUESTS[1], 'Urgent', ''), false);
  const brief: TaskBrief = {
    id: 'TB-001',
    taskName: 'Make Jollof Rice — Full Sequence',
    skill: 'Cooking',
    techSpec: { resolution: '1080p', fps: 60, codec: 'H.264', mount: 'Chest', angle: '45° down', fov: 'Standard' },
    startStage: 'Prep',
    endStage: 'Plate',
    steps: ['Prep ingredients', 'Heat oil'],
    mustShow: ['Hands', 'Tool'],
    mustNotShow: ['Faces', 'Kids'],
    environment: 'Domestic',
    countries: ['Nigeria', 'UK'],
    levelMin: 'L3',
    qaMin: 90,
    needVideos: 100,
    needContributors: 30,
    payPerVideo: 40,
    deadline: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
    licence: 'Non-exclusive',
    licenceScope: 'Non-exclusive',
    buyerId: 'seed-buyer-kitchen',
    buyerCompany: 'Kitchen robotics lab',
    status: 'Matching',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  const mapped = requestFromBrief({ ...brief, buyerCompany: '' });
  assert.equal(mapped.id, 'Jollof-100');
  assert.ok(!mapped.buyer.toLowerCase().includes('kitchen'));
  assert.ok(!/\$/.test(mapped.rate));
  assert.ok(/MFC/.test(mapped.mfc));
  const desk = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../pages/dataset-store/uprm/ContributorDesk.tsx'), 'utf8');
  assert.ok(/Task Request Feeds/.test(desk));
  assert.ok(!/All 10 OS/.test(desk));
});
