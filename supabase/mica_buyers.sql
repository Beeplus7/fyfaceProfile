-- MICA-B buyer onboarding memory — Exchange demand side.
-- Apply in Supabase SQL editor. Client upserts jsonb payload; localStorage is the demo fallback.

create table if not exists public.mica_buyers (
  id uuid primary key,
  code text not null unique,
  status text not null default 'Registered',
  level int not null default 0 check (level between 0 and 5),
  phase int not null default 1 check (phase between 1 and 10),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists mica_buyers_status_idx on public.mica_buyers (status);
create index if not exists mica_buyers_level_idx on public.mica_buyers (level);

alter table public.mica_buyers enable row level security;

drop policy if exists "mica_buyers_insert" on public.mica_buyers;
create policy "mica_buyers_insert" on public.mica_buyers
  for insert with check (true);

drop policy if exists "mica_buyers_update" on public.mica_buyers;
create policy "mica_buyers_update" on public.mica_buyers
  for update using (true) with check (true);

drop policy if exists "mica_buyers_select" on public.mica_buyers;
create policy "mica_buyers_select" on public.mica_buyers
  for select using (true);

comment on table public.mica_buyers is
  'Buyer onboarding memory (company, demand, legal, qa, commercial) feeding Buyer UPRM. Spec S01-S05 stored as contributor match filters. Do not store registry filing binaries here.';
