-- OS 06 — QA + Validation
-- One new table. Reuse os04_task_briefs / os04_contributors / os04_pipeline_videos / os05_studio_sessions.
-- Logical FKs (same text ids, not enforced so seed/demo ids stay insertable):
--   pipeline_video_id -> os04_pipeline_videos.id
--   task_id -> os04_task_briefs.id
--   contributor_id -> os04_contributors.id
--   studio_session_id -> os05_studio_sessions.id (nullable)
-- Do not overwrite mica_* / os04_* / os05_*.

create table if not exists public.os06_qa_reviews (
  id text primary key,
  pipeline_video_id text not null,
  video_id text not null,
  task_id text not null,
  task_name text not null,
  contributor_id text not null,
  contributor_code text not null,
  studio_session_id text,
  auto_qa jsonb not null default '{}'::jsonb,
  qa_min int not null default 90,
  mandatory_gates jsonb not null default '{}'::jsonb,
  human_qa jsonb not null default '{}'::jsonb,
  buyer_decision jsonb not null default '{}'::jsonb,
  status text not null default 'AutoQA',
  version int not null default 1,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists os06_reviews_pipeline_idx on public.os06_qa_reviews (pipeline_video_id);
create index if not exists os06_reviews_task_idx on public.os06_qa_reviews (task_id);
create index if not exists os06_reviews_contrib_idx on public.os06_qa_reviews (contributor_id);
create index if not exists os06_reviews_status_idx on public.os06_qa_reviews (status);
create index if not exists os06_reviews_video_idx on public.os06_qa_reviews (video_id);

alter table public.os06_qa_reviews enable row level security;
drop policy if exists "os06_qa_reviews_all" on public.os06_qa_reviews;
create policy "os06_qa_reviews_all" on public.os06_qa_reviews for all using (true) with check (true);

comment on table public.os06_qa_reviews is
  'OS 06 QA review. qa_min copied from Brief at QA time. Buyer sees contributor_code only. Fail gates block Accept.';

notify pgrst, 'reload schema';
