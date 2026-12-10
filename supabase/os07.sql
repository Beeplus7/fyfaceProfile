-- OS 07 — Packaging
-- Two new tables. Reuse os04_* / os05_studio_sessions / os06_qa_reviews.
-- Logical FKs (text ids, not enforced so seed/demo ids stay insertable):
--   task_id -> os04_task_briefs.id
--   pipeline_video_id -> os04_pipeline_videos.id
-- Do not overwrite mica_* / os04_* / os05_* / os06_*.

create table if not exists public.os07_dataset_packages (
  id text primary key,
  package_id text not null unique,
  task_id text not null,
  task_name text not null,
  buyer_id text not null default '',
  buyer_company text not null default '',
  licence text not null default 'Non-exclusive',
  licence_scope text not null default '',
  licence_version text not null default 'v1.2',
  video_count int not null default 0,
  target_count int not null default 0,
  total_duration_sec int not null default 0,
  total_size_bytes bigint not null default 0,
  manifest_json jsonb,
  certificate_url text not null default '',
  status text not null default 'Draft',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists os07_packages_task_idx on public.os07_dataset_packages (task_id);
create index if not exists os07_packages_status_idx on public.os07_dataset_packages (status);
create index if not exists os07_packages_buyer_idx on public.os07_dataset_packages (buyer_id);
create index if not exists os07_packages_pkgid_idx on public.os07_dataset_packages (package_id);

create table if not exists public.os07_package_videos (
  id text primary key,
  package_id text not null,
  pipeline_video_id text not null,
  video_id text not null,
  contributor_code text not null,
  qa_score int not null default 0,
  checksum text not null default '',
  added_at timestamptz not null default now()
);

create index if not exists os07_pkgvid_pkg_idx on public.os07_package_videos (package_id);
create index if not exists os07_pkgvid_pipe_idx on public.os07_package_videos (pipeline_video_id);
create index if not exists os07_pkgvid_vid_idx on public.os07_package_videos (video_id);

alter table public.os07_dataset_packages enable row level security;
drop policy if exists "os07_dataset_packages_all" on public.os07_dataset_packages;
create policy "os07_dataset_packages_all" on public.os07_dataset_packages for all using (true) with check (true);

alter table public.os07_package_videos enable row level security;
drop policy if exists "os07_package_videos_all" on public.os07_package_videos;
create policy "os07_package_videos_all" on public.os07_package_videos for all using (true) with check (true);

comment on table public.os07_dataset_packages is
  'OS 07 dataset package. Seal locks manifest + certificate. Pipeline and QA stay Packaged. Buyer sees MF-XXXX only.';
comment on table public.os07_package_videos is
  'Join: one packaged pipeline video per package. Frozen qa_score + checksum at add time. No PII.';

notify pgrst, 'reload schema';
