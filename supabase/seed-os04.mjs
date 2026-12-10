#!/usr/bin/env node
/** Seed OS 04 tables when empty. Uses DATABASE_URL (pg) or OS04_REST_URL (PostgREST). */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEED_BRIEFS, SEED_CONTRIBUTORS, SEED_VIDEOS } from '../apps/marketing/src/lib/os04/seed.ts';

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

const restUrl = (process.env.OS04_REST_URL || '').replace(/\/$/, '');
const databaseUrl = process.env.DATABASE_URL || env.DATABASE_URL;

function briefRow(b) {
  return {
    id: b.id,
    task_name: b.taskName,
    buyer_id: b.buyerId,
    status: b.status,
    payload: b,
    updated_at: new Date().toISOString(),
  };
}
function contribRow(c) {
  return {
    id: c.id,
    contributor_code: c.contributorCode,
    status: c.status,
    payload: c,
    updated_at: new Date().toISOString(),
  };
}
function videoRow(v) {
  return {
    id: v.id,
    video_id: v.videoId,
    task_id: v.taskId,
    contributor_id: v.contributorId,
    status: v.status,
    payload: v,
    updated_at: new Date().toISOString(),
  };
}

async function seedViaRest(base) {
  async function count(table) {
    const res = await fetch(`${base}/${table}?select=id`, { headers: { Prefer: 'count=exact', Range: '0-0' } });
    const cr = res.headers.get('content-range') || '';
    const n = Number((cr.split('/')[1] || '0').replace('*', '0'));
    return Number.isFinite(n) ? n : 0;
  }
  async function post(table, rows) {
    const res = await fetch(`${base}/${table}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rows),
    });
    if (!res.ok) throw new Error(`${table} ${res.status} ${await res.text()}`);
  }
  const existing = await count('os04_task_briefs');
  if (existing > 0) {
    console.log('os04 seed skipped; briefs already', existing);
    return;
  }
  await post('os04_task_briefs', SEED_BRIEFS.map(briefRow));
  await post('os04_contributors', SEED_CONTRIBUTORS.map(contribRow));
  await post('os04_pipeline_videos', SEED_VIDEOS.map(videoRow));
  console.log('os04 seed via rest', {
    briefs: SEED_BRIEFS.length,
    contributors: SEED_CONTRIBUTORS.length,
    videos: SEED_VIDEOS.length,
  });
}

async function seedViaPg(url) {
  const Client = createRequire(import.meta.url)('pg').Client;
  const local = /localhost|127\.0\.0\.1/.test(url);
  const client = new Client({ connectionString: url, ssl: local ? false : { rejectUnauthorized: false } });
  await client.connect();
  try {
    const { rows } = await client.query('select count(*)::int as n from os04_task_briefs');
    if (rows[0].n > 0) {
      console.log('os04 seed skipped; briefs already', rows[0].n);
      return;
    }
    for (const b of SEED_BRIEFS) {
      const r = briefRow(b);
      await client.query(
        `insert into os04_task_briefs (id, task_name, buyer_id, status, payload, updated_at)
         values ($1,$2,$3,$4,$5::jsonb,$6) on conflict (id) do nothing`,
        [r.id, r.task_name, r.buyer_id, r.status, JSON.stringify(r.payload), r.updated_at],
      );
    }
    for (const c of SEED_CONTRIBUTORS) {
      const r = contribRow(c);
      await client.query(
        `insert into os04_contributors (id, contributor_code, status, payload, updated_at)
         values ($1,$2,$3,$4::jsonb,$5) on conflict (id) do nothing`,
        [r.id, r.contributor_code, r.status, JSON.stringify(r.payload), r.updated_at],
      );
    }
    for (const v of SEED_VIDEOS) {
      const r = videoRow(v);
      await client.query(
        `insert into os04_pipeline_videos (id, video_id, task_id, contributor_id, status, payload, updated_at)
         values ($1,$2,$3,$4,$5,$6::jsonb,$7) on conflict (id) do nothing`,
        [r.id, r.video_id, r.task_id, r.contributor_id, r.status, JSON.stringify(r.payload), r.updated_at],
      );
    }
    const counts = await client.query(
      `select
         (select count(*) from os04_task_briefs) as briefs,
         (select count(*) from os04_contributors) as contributors,
         (select count(*) from os04_pipeline_videos) as videos`,
    );
    console.log('os04 seed via pg', counts.rows[0]);
  } finally {
    await client.end();
  }
}

if (restUrl) await seedViaRest(restUrl);
else if (databaseUrl) await seedViaPg(databaseUrl);
else {
  console.error('Need OS04_REST_URL or DATABASE_URL');
  process.exit(1);
}
