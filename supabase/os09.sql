-- OS 09 — Payments
-- Three new tables. Reuse os04_* / os05_* / os06_* / os07_* / os08_*.
-- Logical FKs (text ids, not enforced so seed/demo ids stay insertable):
--   package_id -> os07_dataset_packages.id
--   delivery_id -> os08_buyer_deliveries (human DEL-xxx or uuid in payload)
--   task_id -> os04_task_briefs.id
-- Audit is append-only. Never UPDATE / DELETE os09_payment_audit.
-- Pay language is eligible licensed hours only — never guaranteed, never owed, never cash-out.
-- Do not overwrite mica_* / os04_* / os05_* / os06_* / os07_* / os08_*.

create table if not exists public.os09_buyer_payments (
  id text primary key,
  payment_id text not null unique,
  package_id text not null,
  package_code text not null,
  delivery_id text not null default '',
  task_id text not null default '',
  task_name text not null default '',
  buyer_id text not null default '',
  buyer_code text not null default '',
  buyer_company text not null default '',
  licence text not null default 'Non-exclusive',
  eligible_hours numeric not null default 0,
  rate_per_hour numeric not null default 0,
  amount_due numeric not null default 0,
  currency text not null default 'GBP',
  method text not null default 'Stripe',
  status text not null default 'Unpaid',
  paid_at timestamptz,
  released_at timestamptz,
  cooling_ends_at timestamptz,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists os09_pay_pkg_idx on public.os09_buyer_payments (package_id);
create index if not exists os09_pay_buyer_idx on public.os09_buyer_payments (buyer_id);
create index if not exists os09_pay_status_idx on public.os09_buyer_payments (status);
create index if not exists os09_pay_del_idx on public.os09_buyer_payments (delivery_id);

create table if not exists public.os09_contributor_payouts (
  id text primary key,
  payout_id text not null unique,
  payment_id text not null,
  package_id text not null default '',
  contributor_code text not null,
  eligible_hours numeric not null default 0,
  gross_eligible numeric not null default 0,
  platform_fee numeric not null default 0,
  net_eligible numeric not null default 0,
  status text not null default 'Pending',
  released_at timestamptz,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists os09_po_pay_idx on public.os09_contributor_payouts (payment_id);
create index if not exists os09_po_code_idx on public.os09_contributor_payouts (contributor_code);
create index if not exists os09_po_status_idx on public.os09_contributor_payouts (status);

create table if not exists public.os09_payment_audit (
  id text primary key,
  payment_id text not null,
  payout_id text not null default '',
  actor_code text not null default 'SYSTEM',
  actor_role text not null default 'System',
  action text not null,
  amount numeric not null default 0,
  result text not null default 'Success',
  reason text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists os09_aud_pay_idx on public.os09_payment_audit (payment_id);
create index if not exists os09_aud_created_idx on public.os09_payment_audit (created_at);

alter table public.os09_buyer_payments enable row level security;
drop policy if exists "os09_buyer_payments_all" on public.os09_buyer_payments;
create policy "os09_buyer_payments_all" on public.os09_buyer_payments for all using (true) with check (true);

alter table public.os09_contributor_payouts enable row level security;
drop policy if exists "os09_contributor_payouts_all" on public.os09_contributor_payouts;
create policy "os09_contributor_payouts_all" on public.os09_contributor_payouts for all using (true) with check (true);

alter table public.os09_payment_audit enable row level security;
drop policy if exists "os09_payment_audit_select" on public.os09_payment_audit;
drop policy if exists "os09_payment_audit_insert" on public.os09_payment_audit;
create policy "os09_payment_audit_select" on public.os09_payment_audit for select using (true);
create policy "os09_payment_audit_insert" on public.os09_payment_audit for insert with check (true);

comment on table public.os09_buyer_payments is
  'OS 09 buyer payment. Escrow / hold / release after Confirm + 7-day cooling. Eligible licensed hours only. Does not store legal proof.';
comment on table public.os09_contributor_payouts is
  'OS 09 contributor payout. MF-XXXX only. Eligible, never guaranteed / owed / cash-out. Created at Pay time.';
comment on table public.os09_payment_audit is
  'Append-only money-move log. Actor codes only. Never UPDATE or DELETE.';

notify pgrst, 'reload schema';
