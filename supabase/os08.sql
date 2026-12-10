-- OS 08 — Buyer Delivery
-- Two new tables. Reuse os04_* / os05_* / os06_* / os07_*.
-- Logical FKs (text ids, not enforced so seed/demo ids stay insertable):
--   package_id -> os07_dataset_packages.id
--   task_id -> os04_task_briefs.id
-- Audit is append-only. Never UPDATE / DELETE os08_delivery_audit.
-- Do not overwrite mica_* / os04_* / os05_* / os06_* / os07_*.

create table if not exists public.os08_buyer_deliveries (
  id text primary key,
  delivery_id text not null unique,
  package_id text not null,
  package_code text not null,
  task_id text not null default '',
  task_name text not null default '',
  buyer_id text not null default '',
  buyer_code text not null default '',
  buyer_company text not null default '',
  licence text not null default 'Non-exclusive',
  licence_scope text not null default '',
  delivery_method text not null default 'SignedLink',
  signed_link text not null default '',
  expires_at timestamptz,
  download_count int not null default 0,
  total_files int not null default 0,
  downloaded_files int not null default 0,
  checksum_verified boolean not null default false,
  status text not null default 'Ready',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists os08_del_pkg_idx on public.os08_buyer_deliveries (package_id);
create index if not exists os08_del_pkgcode_idx on public.os08_buyer_deliveries (package_code);
create index if not exists os08_del_buyer_idx on public.os08_buyer_deliveries (buyer_id);
create index if not exists os08_del_status_idx on public.os08_buyer_deliveries (status);
create index if not exists os08_del_exp_idx on public.os08_buyer_deliveries (expires_at);

create table if not exists public.os08_delivery_audit (
  id text primary key,
  delivery_id text not null,
  actor_code text not null default 'SYSTEM',
  actor_role text not null default 'System',
  action text not null,
  video_id text not null default '',
  result text not null default 'Success',
  reason text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists os08_aud_del_idx on public.os08_delivery_audit (delivery_id);
create index if not exists os08_aud_created_idx on public.os08_delivery_audit (created_at);

alter table public.os08_buyer_deliveries enable row level security;
drop policy if exists "os08_buyer_deliveries_all" on public.os08_buyer_deliveries;
create policy "os08_buyer_deliveries_all" on public.os08_buyer_deliveries for all using (true) with check (true);

alter table public.os08_delivery_audit enable row level security;
drop policy if exists "os08_delivery_audit_select" on public.os08_delivery_audit;
drop policy if exists "os08_delivery_audit_insert" on public.os08_delivery_audit;
drop policy if exists "os08_delivery_audit_all" on public.os08_delivery_audit;
create policy "os08_delivery_audit_select" on public.os08_delivery_audit for select using (true);
create policy "os08_delivery_audit_insert" on public.os08_delivery_audit for insert with check (true);

comment on table public.os08_buyer_deliveries is
  'OS 08 buyer delivery. Signed expiring link. Confirm sets Package + Pipeline Delivered. Does not pay. Does not store legal proof.';
comment on table public.os08_delivery_audit is
  'Append-only access log. Actor codes only (B-001 / ADMIN-001). Never personal names. Never UPDATE or DELETE.';

notify pgrst, 'reload schema';
