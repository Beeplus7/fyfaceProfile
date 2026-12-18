import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { ADMIN_NAV, BUYER_NAV, CONTRIBUTOR_NAV, activeNavId, isOs05Blocked, navFor, navHref } from './nav.ts';
import { dashboardHref, inferProdRole, onboardingPath, roleGuardRedirect, withSession } from './session.ts';

const here = dirname(fileURLToPath(import.meta.url));

test('T1 nav: contributor / buyer / admin have real routes, no hashes', () => {
  assert.equal(CONTRIBUTOR_NAV.length, 11);
  assert.equal(BUYER_NAV.length, 9);
  assert.equal(ADMIN_NAV.length, 12);
  for (const list of [CONTRIBUTOR_NAV, BUYER_NAV, ADMIN_NAV]) {
    for (const item of list) {
      assert.ok(item.path.startsWith('/'), item.id);
      assert.ok(!item.path.includes('#'), item.id);
    }
  }
  assert.equal(navFor('contributor'), CONTRIBUTOR_NAV);
  assert.equal(navFor('buyer'), BUYER_NAV);
  assert.equal(navFor('admin'), ADMIN_NAV);
  assert.ok(CONTRIBUTOR_NAV.some((i) => i.os05 && i.path.endsWith('/os05')));
  assert.ok(!BUYER_NAV.some((i) => i.path.endsWith('/os05')));
  assert.equal(CONTRIBUTOR_NAV.find((i) => i.id === 'Account')?.path, '/dataset-store/account/profile');
  assert.equal(BUYER_NAV.find((i) => i.id === 'Account')?.path, '/dataset-store/account/profile');
  assert.equal(activeNavId('/dataset-store/contributors/passport', CONTRIBUTOR_NAV), 'Account');
  assert.equal(activeNavId('/dataset-store/buyers/passport', BUYER_NAV), 'Account');
  assert.equal(activeNavId('/dataset-store/account/bank', CONTRIBUTOR_NAV), 'Account');
  assert.equal(activeNavId('/dataset-store/account/settings', BUYER_NAV), 'Account');
});

test('T1 OS 05 blocks buyers; contributor studio stays open', () => {
  assert.equal(isOs05Blocked('buyer', '/dataset-store/os05'), true);
  assert.equal(isOs05Blocked('contributor', '/dataset-store/os05'), false);
  assert.equal(isOs05Blocked('admin', '/dataset-store/os05'), false);
});

test('T1 role redirect: MF- code cannot sit on buyer UPRM', () => {
  const toBuyer = roleGuardRedirect({ role: 'contributor', code: 'MF-8842', displayName: 'A' }, 'buyer');
  assert.equal(toBuyer, dashboardHref('contributor', 'MF-8842'));
  const toContrib = roleGuardRedirect({ role: 'buyer', code: 'BUY-1001', displayName: 'B' }, 'contributor');
  assert.equal(toContrib, dashboardHref('buyer', 'BUY-1001'));
  assert.equal(roleGuardRedirect({ role: 'contributor', code: 'MF-8842', displayName: 'A' }, 'contributor'), null);
});

test('T1 unauth onboarding by role; hrefs carry user', () => {
  assert.equal(onboardingPath('contributor'), '/dataset-store/contributors/onboarding');
  assert.equal(onboardingPath('buyer'), '/dataset-store/buyers/onboarding');
  const href = navHref(CONTRIBUTOR_NAV[3], { role: 'contributor', code: 'MF-0001', displayName: '' });
  assert.ok(href.startsWith('/dataset-store/os05'));
  assert.ok(href.includes('user=MF-0001'));
  assert.ok(href.includes('role=contributor'));
  assert.equal(inferProdRole('MF-1'), 'contributor');
  assert.equal(inferProdRole('BUY-9'), 'buyer');
  assert.equal(withSession('/dataset-store/os04', { role: 'buyer', code: 'B-014', displayName: '' }).includes('role=buyer'), true);
});

test('T7 production nav/session/auth/uprm have no Demo User, IndexedDB, or fake 12400 balance', () => {
  const files = ['session.ts', 'nav.ts', 'auth.ts'].map((f) => readFileSync(join(here, f), 'utf8'));
  const blob = files.join('\n');
  assert.ok(!/Demo User/.test(blob));
  assert.ok(!/\bindexedDB\b/.test(blob));
  assert.ok(!/\blocalStorage\b/.test(blob));
  assert.ok(!/12400|18600/.test(blob));
});
