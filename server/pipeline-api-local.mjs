/**
 * Local-only pipeline API (file store). Use when VPS Postgres / SSH unavailable.
 * PIPELINE_FILE_STORE=server/.pipeline-dev.json node server/pipeline-api-local.mjs
 */
import http from 'node:http';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';

const PORT = Number(process.env.PIPELINE_API_PORT || 3048);
const HOST = process.env.PIPELINE_API_HOST || '127.0.0.1';
const STORE_PATH = process.env.PIPELINE_FILE_STORE || new URL('./.pipeline-dev.json', import.meta.url).pathname;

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

function loadStore() {
  try {
    return JSON.parse(readFileSync(STORE_PATH, 'utf8'));
  } catch {
    return { tasks: [], events: [], progress: {} };
  }
}

function saveStore(data) {
  mkdirSync(dirname(STORE_PATH), { recursive: true });
  writeFileSync(STORE_PATH, JSON.stringify(data, null, 2));
}

async function readJson(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function json(res, code, body) {
  res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
  res.end(JSON.stringify(body));
}

function contributorCode(req) {
  return (req.headers['x-mf-code'] || req.headers['x-mf-contributor'] || '').toString().trim();
}

function loadTask(store, id, code) {
  const row = store.tasks.find((t) => t.id === id && !t.is_test);
  if (!row) return null;
  if (code && row.contributor_code !== code) return 'forbidden';
  return row;
}

function appendEvent(store, taskId, eventType, actor, fromOs, toOs, payload = {}) {
  store.events.push({
    id: randomUUID(),
    pipeline_task_id: taskId,
    from_os: fromOs,
    to_os: toOs,
    event_type: eventType,
    actor,
    payload,
    created_at: new Date().toISOString(),
  });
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

function buildTimeline(row) {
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
  if (st === 'matched')
    return { label: 'Accept on UPRM', route: '/dataset-store/uprm?role=contributor', enabled: false, reason: 'Accept the task in UPRM first.' };
  if (st === 'accepted' || st === 'capture_paused' || st === 'capture_in_progress')
    return {
      label: 'Continue Capture',
      route: `/dataset-store/os05?task=${row.task_id}&pipeline=${row.id}&user=${row.contributor_code}`,
      enabled: true,
      reason: '',
    };
  if (st === 'capture_done' || st === 'qa_in_progress')
    return {
      label: 'Continue QA',
      route: `/dataset-store/os06?task=${row.task_id}&pipeline=${row.id}&user=${row.contributor_code}`,
      enabled: true,
      reason: '',
    };
  if (st === 'qa_done' || st === 'packaging')
    return {
      label: 'Continue Packaging',
      route: `/dataset-store/os07?task=${row.task_id}&pipeline=${row.id}&user=${row.contributor_code}`,
      enabled: true,
      reason: '',
    };
  if (st === 'packaged')
    return {
      label: 'Continue Delivery',
      route: `/dataset-store/os08?task=${row.task_id}&pipeline=${row.id}&user=${row.contributor_code}`,
      enabled: true,
      reason: '',
    };
  if (st === 'delivered')
    return {
      label: 'View eligible invoice',
      route: `/dataset-store/os09?task=${row.task_id}&pipeline=${row.id}&user=${row.contributor_code}`,
      enabled: true,
      reason: 'Eligible spend-only MCL — never guaranteed, never owed, no cash-out.',
    };
  if (st === 'payments_eligible')
    return {
      label: 'Legal proof',
      route: `/dataset-store/os10?task=${row.task_id}&pipeline=${row.id}&user=${row.contributor_code}`,
      enabled: true,
      reason: '',
    };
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
      return json(res, 200, { ok: true, mode: 'local-file', store: STORE_PATH });
    }

    const code = contributorCode(req);
    if (!code && !path.endsWith('/health')) {
      return json(res, 401, { error: 'X-MF-Code required' });
    }

    if (req.method === 'GET' && path === '/api/pipeline/my') {
      const store = loadStore();
      const list = store.tasks
        .filter((t) => t.contributor_code === code && !t.is_test && !['rejected', 'expired', 'legal_proof'].includes(t.status))
        .map((r) => {
          const brief = r.brief_payload || {};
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
    }

    const idMatch = path.match(/^\/api\/pipeline\/([0-9a-f-]{36})\/(timeline|accept|save|handoff)$/);
    const gateMatch = path.match(/^\/api\/pipeline\/([0-9a-f-]{36})\/gate$/);

    if (req.method === 'GET' && gateMatch) {
      const store = loadStore();
      const os = url.searchParams.get('os') || '05';
      const row = loadTask(store, gateMatch[1], code);
      if (row === 'forbidden') return json(res, 403, { allowed: false, reason: 'Not your pipeline.' });
      if (!row) return json(res, 404, { allowed: false, reason: 'Pipeline not found.' });
      const min = { '05': 2, '06': 4, '07': 6, '08': 7, '09': 8, '10': 8 }[os.replace(/\D/g, '')] ?? 2;
      const allowed = rank(row.status) >= min;
      return json(res, 200, { allowed, reason: allowed ? '' : `Pipeline is ${row.status}. No admin task at this stage yet.` });
    }

    if (req.method === 'GET' && idMatch?.[2] === 'timeline') {
      const store = loadStore();
      const row = loadTask(store, idMatch[1], code);
      if (row === 'forbidden') return json(res, 403, { error: 'Forbidden' });
      if (!row) return json(res, 404, { error: 'Not found' });
      const progress = store.progress[row.id] || {};
      const brief = row.brief_payload || {};
      return json(res, 200, {
        id: row.id,
        task_id: row.task_id,
        code: row.task_id,
        title: row.task_name || brief.taskName || row.task_id,
        role: brief.skill || '',
        mount: brief.techSpec?.mount ? `${brief.techSpec.mount} mount` : '',
        target_minutes: row.target_minutes,
        recorded_seconds: row.recorded_seconds,
        paused_label: row.paused_label || '',
        stage_index: stageIdx(row),
        stage_now: row.status,
        saved_label: row.last_saved_at ? `Saved ${new Date(row.last_saved_at).toLocaleString()}` : '',
        stages: buildTimeline(row),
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
    }

    if (req.method === 'POST' && idMatch?.[2] === 'accept') {
      const store = loadStore();
      const row = loadTask(store, idMatch[1], code);
      if (row === 'forbidden') return json(res, 403, { error: 'Forbidden' });
      if (!row) return json(res, 404, { error: 'Not found' });
      if (row.status !== 'matched' && row.status !== 'posted') {
        return json(res, 400, { error: `Cannot accept from status ${row.status}` });
      }
      const now = new Date().toISOString();
      row.status = 'accepted';
      row.current_os = '05';
      row.accepted_at = now;
      row.updated_at = now;
      store.progress[row.id] = {
        stage: 'accepted',
        left_items: [{ id: 'capture', label: 'Open Capture (OS05) when ready' }],
        done_items: [],
        editing_notes: '',
        preview_info: {},
      };
      appendEvent(store, row.id, 'accepted', 'contributor', '04', '05', { task_id: row.task_id });
      saveStore(store);
      return json(res, 200, { ok: true, status: 'accepted' });
    }

    if (req.method === 'POST' && idMatch?.[2] === 'save') {
      const body = await readJson(req);
      const store = loadStore();
      const row = loadTask(store, idMatch[1], code);
      if (row === 'forbidden') return json(res, 403, { error: 'Forbidden' });
      if (!row) return json(res, 404, { error: 'Not found' });
      const now = new Date().toISOString();
      if (body.recorded_seconds != null) row.recorded_seconds = body.recorded_seconds;
      if (body.paused_at_seconds != null) row.paused_at_seconds = body.paused_at_seconds;
      if (body.paused_label != null) row.paused_label = body.paused_label;
      if (body.status) row.status = body.status;
      row.last_saved_at = now;
      row.updated_at = now;
      const p = store.progress[row.id] || {};
      store.progress[row.id] = {
        ...p,
        stage: body.stage || row.status,
        done_items: body.done_items ?? p.done_items ?? [],
        left_items: body.left_items ?? p.left_items ?? [],
        editing_notes: body.editing_notes ?? p.editing_notes ?? '',
        preview_info: body.preview_info ?? p.preview_info ?? {},
        updated_at: now,
      };
      appendEvent(store, row.id, 'save', 'contributor', row.current_os, row.current_os, { stage: body.stage });
      saveStore(store);
      return json(res, 200, { ok: true, last_saved_at: now });
    }

    if (req.method === 'POST' && idMatch?.[2] === 'handoff') {
      const body = await readJson(req);
      const target = body.to;
      const store = loadStore();
      const row = loadTask(store, idMatch[1], code);
      if (row === 'forbidden') return json(res, 403, { error: 'Forbidden' });
      if (!row) return json(res, 404, { error: 'Not found' });
      const rules = {
        capture_done: { need: 3, next: 'capture_done', os: '06', from: ['capture_in_progress', 'capture_paused', 'capture_done'] },
        qa_done: { need: 4, next: 'qa_done', os: '07', from: ['capture_done', 'qa_in_progress', 'qa_done'] },
        packaged: { need: 6, next: 'packaged', os: '08', from: ['qa_done', 'packaging', 'packaged'] },
        delivered: { need: 7, next: 'delivered', os: '09', from: ['packaged', 'delivered'] },
        payments_eligible: { need: 8, next: 'payments_eligible', os: '10', from: ['delivered', 'payments_eligible'] },
        legal_proof: { need: 9, next: 'legal_proof', os: '10', from: ['payments_eligible', 'legal_proof'] },
      };
      const rule = rules[target];
      if (!rule) return json(res, 400, { error: 'Unknown handoff target' });
      if (!rule.from.includes(row.status) && rank(row.status) < rule.need) {
        appendEvent(store, row.id, 'skip_blocked', 'system', row.current_os, rule.os, { attempted: target, status: row.status });
        saveStore(store);
        return json(res, 403, { error: 'Cannot skip pipeline stages.' });
      }
      const now = new Date().toISOString();
      row.status = rule.next;
      row.current_os = rule.os;
      row.updated_at = now;
      appendEvent(store, row.id, `handoff_${target}`, 'system', row.current_os, rule.os, body);
      saveStore(store);
      return json(res, 200, { ok: true, status: rule.next });
    }

    return json(res, 404, { error: 'Not found' });
  } catch (e) {
    console.error(e);
    return json(res, 500, { error: e instanceof Error ? e.message : 'Server error' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[pipeline-api-local] http://${HOST}:${PORT} store=${STORE_PATH}`);
});