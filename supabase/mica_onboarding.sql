-- MICA contributor onboarding memory — Exchange supply side.
-- Apply in Supabase SQL editor. Client upserts jsonb payload; localStorage is the demo fallback.

create table if not exists public.mica_contributors (
  id uuid primary key,
  code text not null unique,
  status text not null default 'Registered',
  level int not null default 0 check (level between 0 and 5),
  phase int not null default 1 check (phase between 1 and 10),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists mica_contributors_status_idx on public.mica_contributors (status);
create index if not exists mica_contributors_level_idx on public.mica_contributors (level);

alter table public.mica_contributors enable row level security;

drop policy if exists "mica_contributors_insert" on public.mica_contributors;
create policy "mica_contributors_insert" on public.mica_contributors
  for insert with check (true);

drop policy if exists "mica_contributors_update" on public.mica_contributors;
create policy "mica_contributors_update" on public.mica_contributors
  for update using (true) with check (true);

drop policy if exists "mica_contributors_select" on public.mica_contributors;
create policy "mica_contributors_select" on public.mica_contributors
  for select using (true);

comment on table public.mica_contributors is
  'Contributor onboarding memory (identity, skills, environment, consents, quality) feeding UPRM. Do not store ID document binaries here.';
