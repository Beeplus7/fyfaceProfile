-- OS 10 — Legal Proof
-- Two new tables. Reuse os04_* / os05_* / os06_* / os07_* / os08_* / os09_*.
-- Logical FKs (text ids, not enforced so seed/demo ids stay insertable):
--   package_id -> os07_dataset_packages.id
-- Proof hash / previous_hash / manifest_checksum are immutable after insert.
-- Revoke only flips status. Never stores legalName / displayName / phone / email / address / face.
-- Proof is an evidence record, not a court guarantee.
-- Do not overwrite mica_* / os04_* / os05_* / os06_* / os07_* / os08_* / os09_*.

create table if not exists public.os10_legal_proofs (
  id text primary key,
  proof_id text not null unique,
  linked_type text not null default 'Package',
  linked_id text not null,
  package_id text not null,
  proof_type text not null,
  hash text not null,
  previous_hash text not null default 'GENESIS',
  manifest_checksum text not null default '',
  status text not null default 'Verified',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists os10_prf_pkg_idx on public.os10_legal_proofs (package_id);
create index if not exists os10_prf_type_idx on public.os10_legal_proofs (proof_type);
create index if not exists os10_prf_status_idx on public.os10_legal_proofs (status);
create index if not exists os10_prf_linked_idx on public.os10_legal_proofs (linked_id);

create table if not exists public.os10_certificates (
  id text primary key,
  certificate_id text not null unique,
  package_id text not null,
  package_code text not null,
  task_name text not null default '',
  licence text not null default 'Non-exclusive',
  video_count integer not null default 0,
  total_duration_hours numeric not null default 0,
  checksums_verified boolean not null default false,
  consent_verified boolean not null default false,
  qa_passed boolean not null default false,
  delivery_confirmed boolean not null default false,
  payment_released boolean not null default false,
  proof_hashes jsonb not null default '[]'::jsonb,
  status text not null default 'Issued',
  issued_at timestamptz,
  revoked_at timestamptz,
  revoked_reason text not null default '',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists os10_cert_pkg_idx on public.os10_certificates (package_id);
create index if not exists os10_cert_status_idx on public.os10_certificates (status);

alter table public.os10_legal_proofs enable row level security;
drop policy if exists "os10_legal_proofs_all" on public.os10_legal_proofs;
create policy "os10_legal_proofs_all" on public.os10_legal_proofs for all using (true) with check (true);

alter table public.os10_certificates enable row level security;
drop policy if exists "os10_certificates_all" on public.os10_certificates;
create policy "os10_certificates_all" on public.os10_certificates for all using (true) with check (true);

comment on table public.os10_legal_proofs is
  'OS 10 legal proof. Append-mostly. Hash chain per package. Codes + timestamps + checksums only. Not a court guarantee.';
comment on table public.os10_certificates is
  'OS 10 certificate. Issued only if chain verifies. Revoke sets status, never edits proof hashes.';

notify pgrst, 'reload schema';
