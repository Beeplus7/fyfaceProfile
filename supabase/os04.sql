-- OS 04 — Task + Matching + Pipeline
-- Apply in Supabase SQL editor (or psql). Do not overwrite mica_contributors / mica_buyers.
-- Seed is client-side: insert only when these tables are empty.

create table if not exists public.os04_task_briefs (
  id text primary key,
  task_name text,
  buyer_id text,
  status text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.os04_contributors (
  id text primary key,
  contributor_code text unique,
  status text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.os04_pipeline_videos (
  id text primary key,
  video_id text,
  task_id text,
  contributor_id text,
  status text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists os04_task_briefs_buyer_idx on public.os04_task_briefs (buyer_id);
create index if not exists os04_task_briefs_status_idx on public.os04_task_briefs (status);
create index if not exists os04_contributors_code_idx on public.os04_contributors (contributor_code);
create index if not exists os04_pipeline_task_idx on public.os04_pipeline_videos (task_id);
create index if not exists os04_pipeline_status_idx on public.os04_pipeline_videos (status);
create index if not exists os04_pipeline_contrib_idx on public.os04_pipeline_videos (contributor_id);

alter table public.os04_task_briefs enable row level security;
alter table public.os04_contributors enable row level security;
alter table public.os04_pipeline_videos enable row level security;

drop policy if exists "os04_task_briefs_all" on public.os04_task_briefs;
create policy "os04_task_briefs_all" on public.os04_task_briefs for all using (true) with check (true);

drop policy if exists "os04_contributors_all" on public.os04_contributors;
create policy "os04_contributors_all" on public.os04_contributors for all using (true) with check (true);

drop policy if exists "os04_pipeline_videos_all" on public.os04_pipeline_videos;
create policy "os04_pipeline_videos_all" on public.os04_pipeline_videos for all using (true) with check (true);

comment on table public.os04_task_briefs is
  'OS 04 task briefs. Buyer Request = rows filtered by buyer_id. Buyer company never shown to contributors.';
comment on table public.os04_contributors is
  'OS 04 contributor tags derived from MICA five memories. Buyer sees contributor_code only.';
comment on table public.os04_pipeline_videos is
  'OS 04 one row per video. Buyer and Contributor views read the same row.';
