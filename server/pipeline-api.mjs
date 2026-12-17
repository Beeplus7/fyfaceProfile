/**
 * MyFace Pipeline API — auth via X-MF-Code (contributor_code). Postgres only.
 * PORT: PIPELINE_API_PORT (default 3048)
 */
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

const PORT = Number(process.env.PIPELINE_API_PORT || 3048);
const HOST = process.env.PIPELINE_API_HOST || '127.0.0.1';
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

const TERMINAL = new Set(['legal_proof', 'rejected', 'expired']);
const STATUS_RANK = {
  posted: 0,
  matched: 1,
  accepted: 2,
  capture_in_progress: 3,
  capture_paused: 3,
  capture_done: 4,
  qa_in_progress: 5,
  qa_done: 6,
  packaging: 6,
  packaged: 7,
  delivered: 8,
  payments_eligible: 9,
  legal_proof: 10,
};

function rank(s) {
  return STATUS_RANK[s] ?? 0;
}

async function readJson(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function json(res, code, body) {
  const raw = JSON.stringify(body);
  res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
  res.end(raw);
}

function contributorCode(req) {
  return (req.headers['x-mf-code'] || req.headers['x-mf-contributor'] || '').toString().trim();
}

async function loadTask(client, id, code) {
  const { rows } = await client.query(
    `select t.*, b.payload as brief_payload
     from pipeline_tasks t
     left join os04_task_briefs b on b.id = t.task_id
     where t.id = $1::uuid and t.is_test = false`,
    [id],
  );
  const row = rows[0];
  if (!row) return null;
  if (code && row.contributor_code !== code) return 'forbidden';
  return row;
}

async function appendEvent(client, taskId, eventType, actor, fromOs, toOs, payload = {}) {
  await client.query(
    `insert into pipeline_events (pipeline_task_id, from_os, to_os, event_type, actor, payload)
     values ($1::uuid, $2, $3, $4, $5, $6::jsonb)`,
    [taskId, fromOs, toOs, eventType, actor, JSON.stringify(payload)],
  );
}

async function syncFromOs04(client, code) {
  const { rows: contribs } = await client.query(
    `select id, contributor_code, payload from os04_contributors where contributor_code = $1 limit 1`,
    [code],
  );
  const contrib = contribs[0];
  if (!contrib) return;

  const { rows: videos } = await client.query(
    `select v.*, b.payload as brief_payload, b.task_name
     from os04_pipeline_videos v
     join os04_task_briefs b on b.id = v.task_id
     where v.payload->>'contributorCode' = $1 or v.contributor_id = $2`,
    [code, contrib.id],
  );

  for (const v of videos) {
    const payload = typeof v.payload === 'object' ? v.payload : JSON.parse(v.payload || '{}');
    const brief = typeof v.brief_payload === 'object' ? v.brief_payload : JSON.parse(v.brief_payload || '{}');
    const statusMap = {
      Matched: 'matched',
      Accepted: 'accepted',
      Capturing: 'capture_in_progress',
      Uploaded: 'capture_done',
      AutoQA: 'qa_in_progress',
      HumanQA: 'qa_in_progress',
      BuyerQA: 'qa_in_progress',
      Packaged: 'packaged',
      Delivered: 'delivered',
      Paid: 'payments_eligible',
    };
    const st = statusMap[payload.status] || statusMap[v.status] || 'matched';
    const projectRef = payload.metadataJson?.projectRef || `PRJ-${v.task_id}-${payload.videoId || v.video_id}`;
    const targetMin = Math.max(5, Math.round((brief.needVideos || 18) / Math.max(brief.needContributors || 1, 1)));

    const currentOs = st.startsWith('capture') ? '05' : /qa/.test(st) ? '06' : '04';
    await client.query(
      `insert into pipeline_tasks (
        task_id, contributor_id, contributor_code, buyer_id, legacy_video_id, project_ref,
        status, current_os, target_minutes, is_test
      ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,false)
      on conflict (task_id, contributor_code) do update set
        legacy_video_id = coalesce(excluded.legacy_video_id, pipeline_tasks.legacy_video_id),
        updated_at = now()`,
      [v.task_id, contrib.id, code, brief.buyerId || null, v.id, projectRef, st, currentOs, targetMin],
    );
  }

  const { rows: briefs } = await client.query(`select id, payload, buyer_id from os04_task_briefs where status in ('Briefed','Matching')`);
  for (const b of briefs) {
    const brief = typeof b.payload === 'object' ? b.payload : JSON.parse(b.payload || '{}');
    await client.query(
      `insert into pipeline_tasks (task_id, contributor_id, contributor_code, buyer_id, project_ref, status, current_os, target_minutes, is_test)
       values ($1,$2,$3,$4,$5,'posted','04',$6,false)
       on conflict (task_id, contributor_code) do nothing`,
      [b.id, contrib.id, code, b.buyer_id || brief.buyerId, `PRJ-${b.id}-pending`, Math.max(18, brief.needVideos || 18)],
    );
  }
}

function briefTitle(row) {
  const p = row.brief_payload;
  const brief = typeof p === 'object' ? p : p ? JSON.parse(p) : {};
  return brief.taskName || row.task_id;
}

function progressPct(row) {
  const target = Math.max(1, (row.target_minutes || 18) * 60);
  return Math.min(100, Math.round(((row.recorded_seconds || 0) / target) * 100));
}

function stageIdx(row) {
  return (
    {
      posted: 0,
      matched: 1,
      accepted: 2,
      capture_in_progress: 3,
      capture_paused: 3,
      capture_done: 4,
      qa_in_progress: 4,
      qa_done: 5,
      packaging: 5,
      packaged: 6,
      delivered: 7,
      payments_eligible: 8,
      legal_proof: 9,
    }[row.status] ?? 2
  );
}

function buildTimeline(row, progress) {
  const defs = [
    ['posted', 'Admin Posted', 'Pipeline'],
    ['matched', 'UPRM Matched', 'UPRM'],
    ['accepted', 'Accepted', 'You'],
    ['capture', 'Capture', 'OS05'],
    ['qa', 'QA', 'OS06'],
    ['packaging', 'Packaging', 'OS07'],
    ['delivery', 'Delivery', 'OS08'],
    ['payments', 'Payments Eligible', 'OS09'],
    ['legal', 'Legal Proof', 'OS10'],
  ];
  const idx = stageIdx(row);

  return defs.map(([key, name, code], i) => {
    let state = 'locked';
    if (i < idx) state = 'done';
    else if (i === idx) state = 'current';
    else if (i === idx + 1) state = 'next';
    return { key, name, code, state, detail: `${name} — ${code}` };
  });
}

function nextAction(row) {
  const st = row.status;
  if (st === 'matched') return { label: 'Accept on UPRM', route: '/dataset-store/uprm?role=contributor', enabled: false, reason: 'Accept the task in UPRM first.' };
  if (st === 'accepted' || st === 'capture_paused' || st === 'capture_in_progress')
    return { label: 'Continue Capture', route: `/dataset-store/os05?task=${row.task_id}&pipeline=${row.id}&user=${row.contributor_code}`, enabled: true, reason: '' };
  if (st === 'capture_done' || st === 'qa_in_progress')
    return { label: 'Continue QA', route: `/dataset-store/os06?task=${row.task_id}&pipeline=${row.id}&user=${row.contributor_code}`, enabled: true, reason: '' };
  if (st === 'qa_done' || st === 'packaging')
    return { label: 'Continue Packaging', route: `/dataset-store/os07?task=${row.task_id}&pipeline=${row.id}&user=${row.contributor_code}`, enabled: true, reason: '' };
  if (st === 'packaged')
    return { label: 'Continue Delivery', route: `/dataset-store/os08?task=${row.task_id}&pipeline=${row.id}&user=${row.contributor_code}`, enabled: true, reason: '' };
  if (st === 'delivered')
    return { label: 'View eligible invoice', route: `/dataset-store/os09?task=${row.task_id}&pipeline=${row.id}&user=${row.contributor_code}`, enabled: true, reason: 'Eligible spend-only MCL — never guaranteed, never owed, no cash-out.' };
  if (st === 'payments_eligible')
    return { label: 'Legal proof', route: `/dataset-store/os10?task=${row.task_id}&pipeline=${row.id}&user=${row.contributor_code}`, enabled: true, reason: '' };
  return { label: 'Continue', route: '/dataset-store/uprm?role=contributor', enabled: false, reason: 'Waiting on pipeline.' };
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-allow-headers': 'content-type, x-mf-code, x-mf-contributor',
    });
    res.end();
    return;
  }

  const url = new URL(req.url || '/', `http://${req.headers.host}`);
  const path = url.pathname.replace(/\/$/, '') || '/';

  try {
    if (req.method === 'GET' && path === '/api/pipeline/health') {
      return json(res, 200, { ok: true });
    }

    const code = contributorCode(req);
    if (!code && !path.endsWith('/health')) {
      return json(res, 401, { error: 'X-MF-Code required' });
    }

    if (req.method === 'GET' && path === '/api/pipeline/my') {
      const client = await pool.connect();
      try {
        await syncFromOs04(client, code);
        const { rows } = await client.query(
          `select t.*, b.payload as brief_payload, b.task_name
           from pipeline_tasks t
           left join os04_task_briefs b on b.id = t.task_id
           where t.contributor_code = $1 and t.is_test = false and t.status not in ('rejected','expired','legal_proof')
           order by t.updated_at desc`,
          [code],
        );
        const list = rows.map((r) => {
          const brief = typeof r.brief_payload === 'object' ? r.brief_payload : {};
          return {
            id: r.id,
            task_id: r.task_id,
            title: r.task_name || brief.taskName || r.task_id,
            trade: brief.skill || '',
            angle: brief.techSpec?.mount ? `${brief.techSpec.mount} mount` : '',
            status: r.status,
            current_os: r.current_os,
            target_minutes: r.target_minutes,
            recorded_seconds: r.recorded_seconds,
            paused_at_seconds: r.paused_at_seconds,
            last_saved_at: r.last_saved_at,
            progress_pct: progressPct(r),
            project_ref: r.project_ref,
          };
        });
        return json(res, 200, { pipelines: list });
      } finally {
        client.release();
      }
    }

    const idMatch = path.match(/^\/api\/pipeline\/([0-9a-f-]{36})\/(timeline|accept|save|handoff)$/);
    const gateMatch = path.match(/^\/api\/pipeline\/([0-9a-f-]{36})\/gate$/);

    if (req.method === 'GET' && gateMatch) {
      const os = url.searchParams.get('os') || '05';
      const client = await pool.connect();
      try {
        const row = await loadTask(client, gateMatch[1], code);
        if (row === 'forbidden') return json(res, 403, { allowed: false, reason: 'Not your pipeline.' });
        if (!row) return json(res, 404, { allowed: false, reason: 'Pipeline not found.' });
        const min = { '05': 2, '06': 4, '07': 6, '08': 7, '09': 8, '10': 8 }[os.replace(/\D/g, '')] ?? 2;
        const allowed = rank(row.status) >= min;
        return json(res, 200, {
          allowed,
          reason: allowed ? '' : `Pipeline is ${row.status}. No admin task at this stage yet.`,
        });
      } finally {
        client.release();
      }
    }

    if (req.method === 'GET' && idMatch?.[2] === 'timeline') {
      const client = await pool.connect();
      try {
        const row = await loadTask(client, idMatch[1], code);
        if (row === 'forbidden') return json(res, 403, { error: 'Forbidden' });
        if (!row) return json(res, 404, { error: 'Not found' });
        const { rows: prog } = await client.query(`select * from pipeline_progress where pipeline_task_id = $1::uuid`, [row.id]);
        const progress = prog[0] || {};
        const brief = typeof row.brief_payload === 'object' ? row.brief_payload : {};
        return json(res, 200, {
          id: row.id,
          task_id: row.task_id,
          code: row.task_id,
          title: row.task_name || briefTitle(row),
          role: brief.skill || '',
          mount: brief.techSpec?.mount ? `${brief.techSpec.mount} mount` : '',
          target_minutes: row.target_minutes,
          recorded_seconds: row.recorded_seconds,
          paused_label: row.paused_label || '',
          stage_index: stageIdx(row),
          stage_now: row.status,
          saved_label: row.last_saved_at ? `Saved ${new Date(row.last_saved_at).toLocaleString()}` : '',
          stages: buildTimeline(row, progress),
          minutes: { recorded: row.recorded_seconds, target: row.target_minutes * 60, pct: progressPct(row) },
          pause_point: row.paused_at_seconds,
          left_to_do: progress.left_items || [],
          done: progress.done_items || [],
          editing: progress.editing_notes || '',
          preview_info: progress.preview_info || {},
          autoscore: progress.autoscore,
          next_action: nextAction(row),
          mica_opener: "Hi, I'm MICA. This is where you stopped. One step at a time. No rush.",
        });
      } finally {
        client.release();
      }
    }

    if (req.method === 'POST' && idMatch?.[2] === 'accept') {
      const client = await pool.connect();
      try {
        await client.query('begin');
        const row = await loadTask(client, idMatch[1], code);
        if (row === 'forbidden') {
          await client.query('rollback');
          return json(res, 403, { error: 'Forbidden' });
        }
        if (!row) {
          await client.query('rollback');
          return json(res, 404, { error: 'Not found' });
        }
        if (row.status !== 'matched' && row.status !== 'posted') {
          await client.query('rollback');
          return json(res, 400, { error: `Cannot accept from status ${row.status}` });
        }
        const now = new Date();
        await client.query(
          `update pipeline_tasks set status = 'accepted', current_os = '05', accepted_at = $2, updated_at = $2 where id = $1::uuid`,
          [row.id, now],
        );
        await appendEvent(client, row.id, 'accepted', 'contributor', '04', '05', { task_id: row.task_id });
        await client.query(
          `insert into pipeline_progress (pipeline_task_id, stage, left_items)
           values ($1::uuid, 'accepted', $2::jsonb)
           on conflict (pipeline_task_id) do update set stage = excluded.stage, updated_at = now()`,
          [row.id, JSON.stringify([{ id: 'capture', label: 'Open Capture (OS05) when ready' }])],
        );
        if (row.legacy_video_id) {
          await client.query(
            `update os04_pipeline_videos set status = 'Accepted', updated_at = now() where id = $1`,
            [row.legacy_video_id],
          ).catch(() => undefined);
        }
        await client.query('commit');
        return json(res, 200, { ok: true, status: 'accepted' });
      } catch (e) {
        await client.query('rollback').catch(() => undefined);
        throw e;
      } finally {
        client.release();
      }
    }

    if (req.method === 'POST' && idMatch?.[2] === 'save') {
      const body = await readJson(req);
      const client = await pool.connect();
      try {
        const row = await loadTask(client, idMatch[1], code);
        if (row === 'forbidden') return json(res, 403, { error: 'Forbidden' });
        if (!row) return json(res, 404, { error: 'Not found' });
        const now = new Date();
        await client.query(
          `update pipeline_tasks set
            recorded_seconds = coalesce($2, recorded_seconds),
            paused_at_seconds = coalesce($3, paused_at_seconds),
            paused_label = coalesce($4, paused_label),
            status = case when $5::text is not null then $5::text else status end,
            last_saved_at = $6,
            updated_at = $6
           where id = $1::uuid`,
          [
            row.id,
            body.recorded_seconds ?? null,
            body.paused_at_seconds ?? null,
            body.paused_label ?? null,
            body.status ?? null,
            now,
          ],
        );
        await client.query(
          `insert into pipeline_progress (pipeline_task_id, stage, checklist, done_items, left_items, editing_notes, preview_info, autoscore, updated_at)
           values ($1::uuid,$2,$3::jsonb,$4::jsonb,$5::jsonb,$6,$7::jsonb,$8::jsonb,$9)
           on conflict (pipeline_task_id) do update set
             stage = excluded.stage,
             checklist = excluded.checklist,
             done_items = excluded.done_items,
             left_items = excluded.left_items,
             editing_notes = excluded.editing_notes,
             preview_info = excluded.preview_info,
             autoscore = excluded.autoscore,
             updated_at = excluded.updated_at`,
          [
            row.id,
            body.stage || row.status,
            JSON.stringify(body.checklist || []),
            JSON.stringify(body.done_items || []),
            JSON.stringify(body.left_items || []),
            body.editing_notes || '',
            JSON.stringify(body.preview_info || {}),
            body.autoscore ? JSON.stringify(body.autoscore) : null,
            now,
          ],
        );
        await appendEvent(client, row.id, 'save', 'contributor', row.current_os, row.current_os, { stage: body.stage });
        return json(res, 200, { ok: true, last_saved_at: now });
      } finally {
        client.release();
      }
    }

    if (req.method === 'POST' && idMatch?.[2] === 'handoff') {
      const body = await readJson(req);
      const target = body.to;
      const client = await pool.connect();
      try {
        await client.query('begin');
        const row = await loadTask(client, idMatch[1], code);
        if (row === 'forbidden') {
          await client.query('rollback');
          return json(res, 403, { error: 'Forbidden' });
        }
        if (!row) {
          await client.query('rollback');
          return json(res, 404, { error: 'Not found' });
        }
        const rules = {
          capture_done: { need: 3, next: 'capture_done', os: '06', from: ['capture_in_progress', 'capture_paused', 'capture_done'] },
          qa_done: { need: 4, next: 'qa_done', os: '07', from: ['capture_done', 'qa_in_progress', 'qa_done'] },
          packaged: { need: 6, next: 'packaged', os: '08', from: ['qa_done', 'packaging', 'packaged'] },
          delivered: { need: 7, next: 'delivered', os: '09', from: ['packaged', 'delivered'] },
          payments_eligible: { need: 8, next: 'payments_eligible', os: '10', from: ['delivered', 'payments_eligible'] },
          legal_proof: { need: 9, next: 'legal_proof', os: '10', from: ['payments_eligible', 'legal_proof'] },
        };
        const rule = rules[target];
        if (!rule) {
          await client.query('rollback');
          return json(res, 400, { error: 'Unknown handoff target' });
        }
        const allowedFrom = rule.from.includes(row.status);
        if (!allowedFrom && rank(row.status) < rule.need) {
          await appendEvent(client, row.id, 'skip_blocked', 'system', row.current_os, rule.os, { attempted: target, status: row.status });
          await client.query('commit');
          return json(res, 403, { error: 'Cannot skip pipeline stages.' });
        }
        const now = new Date();
        await client.query(`update pipeline_tasks set status = $2, current_os = $3, updated_at = $4 where id = $1::uuid`, [
          row.id,
          rule.next,
          rule.os,
          now,
        ]);
        await appendEvent(client, row.id, `handoff_${target}`, 'system', row.current_os, rule.os, body);
        await client.query('commit');
        return json(res, 200, { ok: true, status: rule.next });
      } catch (e) {
        await client.query('rollback').catch(() => undefined);
        throw e;
      } finally {
        client.release();
      }
    }

    return json(res, 404, { error: 'Not found' });
  } catch (e) {
    console.error(e);
    return json(res, 500, { error: e instanceof Error ? e.message : 'Server error' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[pipeline-api] http://${HOST}:${PORT}`);
});