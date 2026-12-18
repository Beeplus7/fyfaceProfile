#!/usr/bin/env node
/**
 * Send queued rows in mf_outbound_mail via Resend.
 * Needs DATABASE_URL (VPS Postgres) + RESEND_API_KEY.
 * Does not print tokens or passwords.
 *
 *   DATABASE_URL=... RESEND_API_KEY=... node scripts/send-mf-mail.mjs
 */
import { createRequire } from 'node:module';

const databaseUrl = process.env.DATABASE_URL || '';
const apiKey = process.env.RESEND_API_KEY || '';
const from = process.env.MF_MAIL_FROM || 'MyFace <noreply@myfaceprofile.aikova.co.uk>';

if (!databaseUrl) {
  console.error('DATABASE_URL missing — cannot read mf_outbound_mail.');
  process.exit(1);
}

let Client;
try {
  Client = createRequire(import.meta.url)('pg').Client;
} catch {
  console.error('Need pg: npm i pg');
  process.exit(1);
}

const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const client = new Client({
  connectionString: databaseUrl,
  ssl: local ? false : { rejectUnauthorized: false },
});

async function sendResend(to, subject, body) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ from, to: [to], subject, text: body }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.message || `Resend ${res.status}`);
}

try {
  await client.connect();
  const q = await client.query(
    `select id, kind, to_email, subject, body from mf_outbound_mail where sent_at is null order by created_at asc limit 25`,
  );
  if (!q.rowCount) {
    console.log('mf_outbound_mail: 0 pending');
    process.exit(0);
  }
  if (!apiKey) {
    console.log(`mf_outbound_mail: ${q.rowCount} pending, RESEND_API_KEY missing — not sent`);
    process.exit(0);
  }
  let sent = 0;
  for (const row of q.rows) {
    try {
      await sendResend(row.to_email, row.subject, row.body);
      await client.query(`update mf_outbound_mail set sent_at = now(), last_error = null where id = $1`, [row.id]);
      sent += 1;
    } catch (e) {
      const msg = String(e.message || e).slice(0, 300);
      await client.query(`update mf_outbound_mail set last_error = $2 where id = $1`, [row.id, msg]);
      console.error('send failed', row.kind, msg);
    }
  }
  console.log(`mf_outbound_mail: sent ${sent}/${q.rowCount}`);
} catch (e) {
  console.error(String(e.message || e).replace(/:[^:@/]+@/g, ':***@'));
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
