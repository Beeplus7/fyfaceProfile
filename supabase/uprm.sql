-- UPRM Tailored 10 OS — state + companion events only.
-- Reuse mica_contributors / mica_buyers / os04_* … os10_*. No wallet table — wallet reads OS 09.
-- Never store legalName / phone / email / address / face / raw video bytes here.
-- banner_shown lives in Postgres (not localStorage) so the congratulations banner never replays.

create table if not exists public.uprm_states (
  id uuid primary key default gen_random_uuid(),
  mf_code text not null,
  role text not null check (role in ('contributor', 'buyer')),
  banner_shown boolean not null default false,
  last_onboarding_step int,
  onboarding_completed_at timestamptz,
  last_seen_at timestamptz not null default now(),
  unique (mf_code, role)
);

create index if not exists uprm_states_code_idx on public.uprm_states (mf_code);
create index if not exists uprm_states_role_idx on public.uprm_states (role);

create table if not exists public.uprm_events (
  id uuid primary key default gen_random_uuid(),
  mf_code text not null,
  role text not null check (role in ('contributor', 'buyer')),
  event_type text not null,
  linked_id text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists uprm_events_code_idx on public.uprm_events (mf_code);
create index if not exists uprm_events_type_idx on public.uprm_events (event_type);
create index if not exists uprm_events_created_idx on public.uprm_events (created_at desc);

alter table public.uprm_states enable row level security;
drop policy if exists "uprm_states_all" on public.uprm_states;
create policy "uprm_states_all" on public.uprm_states for all using (true) with check (true);

alter table public.uprm_events enable row level security;
drop policy if exists "uprm_events_all" on public.uprm_events;
create policy "uprm_events_all" on public.uprm_events for all using (true) with check (true);

comment on table public.uprm_states is
  'UPRM per-code workspace state. banner_shown prevents replay. last_onboarding_step resumes MICA. No PII.';
comment on table public.uprm_events is
  'UPRM companion events (task accepted, upload, QA, packaged, delivered, paid, certified). Codes + ids only.';

notify pgrst, 'reload schema';
