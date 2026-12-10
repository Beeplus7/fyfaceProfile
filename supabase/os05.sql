-- OS 05 — Capture + Video Studio
-- One new table. Reuse os04_task_briefs / os04_contributors / os04_pipeline_videos.
-- Logical FKs (same text ids as OS 04, not enforced so seed/demo ids stay insertable):
--   task_id -> os04_task_briefs.id
--   pipeline_video_id -> os04_pipeline_videos.id (nullable until first upload)
--   contributor_id -> os04_contributors.id
-- Do not overwrite mica_* or os04_*.

create table if not exists public.os05_studio_sessions (
  id text primary key,
  task_id text not null,
  pipeline_video_id text,
  contributor_id text not null,
  contributor_code text not null,
  brief_snapshot jsonb not null default '{}'::jsonb,
  original_file_url text,
  edited_file_url text,
  original_checksum text,
  edited_checksum text,
  version int not null default 1,
  steps jsonb not null default '[]'::jsonb,
  checks jsonb not null default '{}'::jsonb,
  metadata_json jsonb not null default '{}'::jsonb,
  upload_progress int not null default 0,
  upload_status text not null default 'NotStarted',
  status text not null default 'Capturing',
  reshoot_todo text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists os05_sessions_task_idx on public.os05_studio_sessions (task_id);
create index if not exists os05_sessions_contrib_idx on public.os05_studio_sessions (contributor_id);
create index if not exists os05_sessions_pipeline_idx on public.os05_studio_sessions (pipeline_video_id);
create index if not exists os05_sessions_status_idx on public.os05_studio_sessions (status);

alter table public.os05_studio_sessions enable row level security;
drop policy if exists "os05_studio_sessions_all" on public.os05_studio_sessions;
create policy "os05_studio_sessions_all" on public.os05_studio_sessions for all using (true) with check (true);

comment on table public.os05_studio_sessions is
  'OS 05 studio session. brief_snapshot is frozen at Accept. Original file is never overwritten. Buyer sees contributor_code only.';
