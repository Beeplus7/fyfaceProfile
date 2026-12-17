-- Floating Timeline Pad — canonical pipeline state (Postgres only).
-- Links to OS04 briefs / videos; no fake production rows (is_test = true excluded from live UPRM).

create table if not exists public.pipeline_tasks (
  id uuid primary key default gen_random_uuid(),
  task_id text not null,
  contributor_id text not null,
  contributor_code text not null,
  buyer_id text,
  legacy_video_id text,
  project_ref text not null default '',
  status text not null check (status in (
    'posted', 'matched', 'accepted',
    'capture_in_progress', 'capture_paused', 'capture_done',
    'qa_in_progress', 'qa_done',
    'packaging', 'packaged',
    'delivered', 'payments_eligible', 'legal_proof',
    'rejected', 'expired'
  )),
  current_os text not null default '04',
  target_minutes int not null default 18,
  recorded_seconds int not null default 0,
  paused_at_seconds int,
  paused_label text not null default '',
  last_saved_at timestamptz,
  accepted_at timestamptz,
  is_test boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (task_id, contributor_code)
);

create index if not exists pipeline_tasks_contrib_idx on public.pipeline_tasks (contributor_code);
create index if not exists pipeline_tasks_status_idx on public.pipeline_tasks (status);
create index if not exists pipeline_tasks_task_idx on public.pipeline_tasks (task_id);
create index if not exists pipeline_tasks_live_idx on public.pipeline_tasks (contributor_code, is_test)
  where is_test = false;

create table if not exists public.pipeline_events (
  id uuid primary key default gen_random_uuid(),
  pipeline_task_id uuid not null references public.pipeline_tasks(id) on delete cascade,
  from_os text,
  to_os text,
  event_type text not null,
  actor text not null check (actor in ('admin', 'system', 'contributor', 'buyer', 'mica')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists pipeline_events_task_idx on public.pipeline_events (pipeline_task_id, created_at desc);

create table if not exists public.pipeline_progress (
  id uuid primary key default gen_random_uuid(),
  pipeline_task_id uuid not null unique references public.pipeline_tasks(id) on delete cascade,
  stage text not null default '',
  checklist jsonb not null default '[]'::jsonb,
  done_items jsonb not null default '[]'::jsonb,
  left_items jsonb not null default '[]'::jsonb,
  editing_notes text not null default '',
  preview_info jsonb not null default '{}'::jsonb,
  autoscore jsonb,
  updated_at timestamptz not null default now()
);

alter table public.pipeline_tasks enable row level security;
alter table public.pipeline_events enable row level security;
alter table public.pipeline_progress enable row level security;

drop policy if exists "pipeline_tasks_all" on public.pipeline_tasks;
create policy "pipeline_tasks_all" on public.pipeline_tasks for all using (true) with check (true);
drop policy if exists "pipeline_events_all" on public.pipeline_events;
create policy "pipeline_events_all" on public.pipeline_events for all using (true) with check (true);
drop policy if exists "pipeline_progress_all" on public.pipeline_progress;
create policy "pipeline_progress_all" on public.pipeline_progress for all using (true) with check (true);

comment on table public.pipeline_tasks is 'Timeline Pad — one row per admin-posted task matched to a contributor. Gates OS05–OS10.';
comment on table public.pipeline_events is 'Append-only handoffs and saves. Never update or delete.';
comment on table public.pipeline_progress is 'Save & continue later — pause point, checklist, preview card.';

notify pgrst, 'reload schema';