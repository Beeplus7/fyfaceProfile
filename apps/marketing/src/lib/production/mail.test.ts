import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { RESET_PATH, RESET_TTL_HOURS, resetConfirmHref, resetMailBody, resetMailSubject } from './mail.ts';

test('reset mail: 1 hour link, no token leak in subject, confirm path is real', () => {
  assert.equal(RESET_TTL_HOURS, 1);
  assert.equal(RESET_PATH, '/dataset-store/reset/confirm');
  const href = resetConfirmHref('abc+def');
  assert.ok(href.startsWith('https://myfaceprofile.aikova.co.uk/dataset-store/reset/confirm?'));
  assert.ok(href.includes('token=abc%2Bdef'));
  const sub = resetMailSubject();
  assert.ok(!/abc/.test(sub));
  const body = resetMailBody(href);
  assert.ok(body.includes(href));
  assert.match(body, /1 hour/i);
  assert.ok(!/cash-out|guaranteed pay/i.test(body));
});
