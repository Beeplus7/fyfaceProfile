#!/usr/bin/env node
/** Apply supabase/os04.sql using DATABASE_URL. Does not print secrets.
 *  Cloud db.<ref>.supabase.co is NXDOMAIN — run via scripts/apply-os04-remote.sh
 *  against VPS Postgres at 127.0.0.1:5432. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const envText = readFileSync(join(root, '.env'), 'utf8');
const env = Object.fromEntries(
  envText
    .split('\n')
    .filter((l) => l && !l.startsWith('#') && l.includes('='))
    .map((l) => {
      const i = l.indexOf('=');
      return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^['"]|['"]$/g, '')];
    }),
);
const sql = readFileSync(join(root, 'supabase/os04.sql'), 'utf8');
const databaseUrl = process.env.DATABASE_URL || env.DATABASE_URL;
if (!databaseUrl) {
  console.error('DATABASE_URL missing');
  process.exit(1);
}

let Client;
try {
  Client = createRequire(import.meta.url)('pg').Client;
} catch {
  console.error('Need pg: npm i pg  (or run this with /tmp/os04pg/node_modules/pg)');
  process.exit(1);
}

const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
const client = new Client({
  connectionString: databaseUrl,
  ssl: local ? false : { rejectUnauthorized: false },
});
try {
  await client.connect();
  await client.query(sql);
  const r = await client.query(
    `select to_regclass('public.os04_task_briefs') as t, to_regclass('public.os04_contributors') as c, to_regclass('public.os04_pipeline_videos') as v`,
  );
  console.log('os04 schema', r.rows[0]);
} catch (e) {
  const msg = String(e.message || e).replace(/:[^:@/]+@/g, ':***@');
  console.error('apply failed:', msg);
  process.exitCode = 1;
} finally {
  try {
    await client.end();
  } catch {
    /* ignore */
  }
}
