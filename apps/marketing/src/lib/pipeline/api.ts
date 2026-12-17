import { readSessionCookie } from '../production/session';

function headers() {
  const s = readSessionCookie();
  const h: Record<string, string> = { 'content-type': 'application/json' };
  if (s?.code) h['X-MF-Code'] = s.code;
  return h;
}

async function parse<T>(res: Response): Promise<T> {
  const body = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body as T;
}

export type PipelineMyRow = {
  id: string;
  task_id: string;
  title: string;
  trade: string;
  angle: string;
  status: string;
  current_os: string;
  target_minutes: number;
  recorded_seconds: number;
  paused_at_seconds: number | null;
  last_saved_at: string | null;
  progress_pct: number;
  project_ref: string;
};

export type PipelineTimeline = {
  id: string;
  task_id: string;
  code: string;
  title: string;
  role: string;
  mount: string;
  target_minutes: number;
  recorded_seconds: number;
  paused_label: string;
  stage_index: number;
  stage_now: string;
  saved_label: string;
  stages: { key: string; name: string; code: string; state: string; detail: string }[];
  minutes: { recorded: number; target: number; pct: number };
  pause_point: number | null;
  left_to_do: { id: string; label: string }[];
  done: string[];
  editing: string;
  preview_info: Record<string, string>;
  autoscore?: { preview?: string };
  next_action: { label: string; route: string; enabled: boolean; reason?: string };
  mica_opener: string;
};

export async function fetchPipelineMy(): Promise<PipelineMyRow[]> {
  const res = await fetch('/api/pipeline/my', { headers: headers(), cache: 'no-store' });
  const data = await parse<{ pipelines: PipelineMyRow[] }>(res);
  return data.pipelines || [];
}

export async function fetchPipelineTimeline(id: string): Promise<PipelineTimeline> {
  const res = await fetch(`/api/pipeline/${id}/timeline`, { headers: headers(), cache: 'no-store' });
  return parse<PipelineTimeline>(res);
}

export async function pipelineAccept(id: string): Promise<void> {
  const res = await fetch(`/api/pipeline/${id}/accept`, { method: 'POST', headers: headers(), body: '{}' });
  await parse(res);
}

export async function pipelineSave(
  id: string,
  body: Partial<{
    recorded_seconds: number;
    paused_at_seconds: number;
    paused_label: string;
    status: string;
    stage: string;
    done_items: string[];
    left_items: { id: string; label: string }[];
    preview_info: Record<string, string>;
    editing_notes: string;
  }>,
): Promise<void> {
  const res = await fetch(`/api/pipeline/${id}/save`, { method: 'POST', headers: headers(), body: JSON.stringify(body) });
  await parse(res);
}

export async function pipelineHandoff(id: string, to: string): Promise<void> {
  const res = await fetch(`/api/pipeline/${id}/handoff`, { method: 'POST', headers: headers(), body: JSON.stringify({ to }) });
  await parse(res);
}

export async function fetchPipelineGate(id: string, os: string): Promise<{ allowed: boolean; reason: string }> {
  const res = await fetch(`/api/pipeline/${id}/gate?os=${encodeURIComponent(os)}`, { headers: headers(), cache: 'no-store' });
  return parse(res);
}

export async function acceptPipelineForTask(taskId: string): Promise<PipelineMyRow | null> {
  const list = await fetchPipelineMy();
  const row = list.find((p) => p.task_id === taskId || p.title.includes(taskId));
  if (!row) return null;
  if (row.status === 'matched' || row.status === 'posted') await pipelineAccept(row.id);
  return (await fetchPipelineMy()).find((p) => p.id === row.id) || row;
}