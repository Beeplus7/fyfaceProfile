-- Production auth for MyFace Exchange. VPS Postgres only.
-- Apply with: psql / rest. Does not replace mica_contributors / mica_buyers.

create extension if not exists pgcrypto;

create table if not exists mf_users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  password_hash text not null,
  role text not null check (role in ('contributor', 'buyer', 'admin')),
  mf_code text,
  buy_code text,
  onboarding_step text,
  onboarding_completed_at timestamptz,
  banner_shown boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists mf_sessions (
  token text primary key,
  user_id uuid not null references mf_users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists mf_password_resets (
  token text primary key,
  user_id uuid not null references mf_users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create or replace function mf_signup(p_email text, p_password text, p_role text)
returns jsonb
language plpgsql
security definer
as $$
declare
  u mf_users;
begin
  if p_role not in ('contributor', 'buyer') then
    raise exception 'role must be contributor or buyer';
  end if;
  insert into mf_users (email, password_hash, role)
  values (lower(trim(p_email)), crypt(p_password, gen_salt('bf')), p_role)
  returning * into u;
  return jsonb_build_object('id', u.id, 'email', u.email, 'role', u.role, 'code', coalesce(u.mf_code, u.buy_code, ''));
end;
$$;

create or replace function mf_login(p_email text, p_password text)
returns jsonb
language plpgsql
security definer
as $$
declare
  u mf_users;
begin
  select * into u from mf_users where email = lower(trim(p_email));
  if u.id is null or u.password_hash <> crypt(p_password, u.password_hash) then
    raise exception 'invalid email or password';
  end if;
  return jsonb_build_object(
    'id', u.id,
    'email', u.email,
    'role', u.role,
    'code', coalesce(u.mf_code, u.buy_code, ''),
    'display_name', ''
  );
end;
$$;

create or replace function mf_request_reset(p_email text)
returns jsonb
language plpgsql
security definer
as $$
declare
  u mf_users;
  t text;
begin
  select * into u from mf_users where email = lower(trim(p_email));
  if u.id is null then
    return jsonb_build_object('ok', true);
  end if;
  t := encode(gen_random_bytes(24), 'hex');
  insert into mf_password_resets (token, user_id, expires_at)
  values (t, u.id, now() + interval '1 hour');
  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function mf_signup(text, text, text) to anon, authenticated;
grant execute on function mf_login(text, text) to anon, authenticated;
grant execute on function mf_request_reset(text) to anon, authenticated;
