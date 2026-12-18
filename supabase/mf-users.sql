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
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists mf_outbound_mail (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  to_email text not null,
  subject text not null,
  body text not null,
  sent_at timestamptz,
  last_error text,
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
  href text;
begin
  select * into u from mf_users where email = lower(trim(p_email));
  if u.id is null then
    return jsonb_build_object('ok', true);
  end if;
  t := encode(gen_random_bytes(24), 'hex');
  insert into mf_password_resets (token, user_id, expires_at)
  values (t, u.id, now() + interval '1 hour');
  href := 'https://myfaceprofile.aikova.co.uk/dataset-store/reset/confirm?token=' || t;
  insert into mf_outbound_mail (kind, to_email, subject, body)
  values (
    'password_reset',
    u.email,
    'Reset your MyFace password',
    'Reset your MyFace password.' || chr(10) ||
    'This link expires in 1 hour.' || chr(10) ||
    href || chr(10) || chr(10) ||
    'If you did not ask for this, ignore the email. Your password stays the same.'
  );
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function mf_complete_reset(p_token text, p_password text)
returns jsonb
language plpgsql
security definer
as $$
declare
  r mf_password_resets;
begin
  if length(coalesce(p_password, '')) < 8 then
    raise exception 'password must be at least 8 characters';
  end if;
  select * into r from mf_password_resets
    where token = p_token and used_at is null and expires_at > now();
  if r.token is null then
    raise exception 'reset link expired or already used';
  end if;
  update mf_users set password_hash = crypt(p_password, gen_salt('bf')) where id = r.user_id;
  update mf_password_resets set used_at = now() where token = p_token;
  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function mf_signup(text, text, text) to anon, authenticated;
grant execute on function mf_login(text, text) to anon, authenticated;
grant execute on function mf_request_reset(text) to anon, authenticated;
grant execute on function mf_complete_reset(text, text) to anon, authenticated;

-- Profile settings: lookup / update by MF- or BUY- code (session cookie code).

create or replace function mf_account_by_code(p_code text)
returns jsonb
language plpgsql
security definer
as $$
declare
  u mf_users;
  c text := upper(trim(coalesce(p_code, '')));
begin
  if c = '' then
    return jsonb_build_object('linked', false, 'email', null);
  end if;
  select * into u from mf_users
    where upper(coalesce(mf_code, '')) = c or upper(coalesce(buy_code, '')) = c
    limit 1;
  if u.id is null then
    return jsonb_build_object('linked', false, 'email', null);
  end if;
  return jsonb_build_object('linked', true, 'email', u.email, 'role', u.role);
end;
$$;

create or replace function mf_register_credentials(p_code text, p_role text, p_email text, p_password text)
returns jsonb
language plpgsql
security definer
as $$
declare
  u mf_users;
  c text := upper(trim(coalesce(p_code, '')));
  em text := lower(trim(coalesce(p_email, '')));
begin
  if c = '' or em = '' or length(coalesce(p_password, '')) < 8 then
    raise exception 'code, email and password (8+ chars) are required';
  end if;
  if p_role not in ('contributor', 'buyer') then
    raise exception 'role must be contributor or buyer';
  end if;
  if exists (
    select 1 from mf_users
    where upper(coalesce(mf_code, '')) = c or upper(coalesce(buy_code, '')) = c
  ) then
    raise exception 'this code already has email login — use update instead';
  end if;
  if exists (select 1 from mf_users where email = em) then
    raise exception 'email already in use';
  end if;
  insert into mf_users (email, password_hash, role, mf_code, buy_code)
  values (
    em,
    crypt(p_password, gen_salt('bf')),
    p_role,
    case when p_role = 'contributor' then c else null end,
    case when p_role = 'buyer' then c else null end
  )
  returning * into u;
  return jsonb_build_object('ok', true, 'email', u.email);
end;
$$;

create or replace function mf_update_account_email(p_code text, p_current_password text, p_new_email text)
returns jsonb
language plpgsql
security definer
as $$
declare
  u mf_users;
  c text := upper(trim(coalesce(p_code, '')));
  em text := lower(trim(coalesce(p_new_email, '')));
begin
  if c = '' or em = '' then
    raise exception 'code and email required';
  end if;
  select * into u from mf_users
    where upper(coalesce(mf_code, '')) = c or upper(coalesce(buy_code, '')) = c
    limit 1;
  if u.id is null then
    raise exception 'no email login for this code yet — add email below';
  end if;
  if u.password_hash <> crypt(p_current_password, u.password_hash) then
    raise exception 'current password is wrong';
  end if;
  if exists (select 1 from mf_users where email = em and id <> u.id) then
    raise exception 'email already in use';
  end if;
  update mf_users set email = em where id = u.id;
  return jsonb_build_object('ok', true, 'email', em);
end;
$$;

create or replace function mf_change_password(p_code text, p_current_password text, p_new_password text)
returns jsonb
language plpgsql
security definer
as $$
declare
  u mf_users;
  c text := upper(trim(coalesce(p_code, '')));
begin
  if length(coalesce(p_new_password, '')) < 8 then
    raise exception 'new password must be at least 8 characters';
  end if;
  select * into u from mf_users
    where upper(coalesce(mf_code, '')) = c or upper(coalesce(buy_code, '')) = c
    limit 1;
  if u.id is null then
    raise exception 'no email login for this code yet';
  end if;
  if u.password_hash <> crypt(p_current_password, u.password_hash) then
    raise exception 'current password is wrong';
  end if;
  update mf_users set password_hash = crypt(p_new_password, gen_salt('bf')) where id = u.id;
  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function mf_account_by_code(text) to anon, authenticated;
grant execute on function mf_register_credentials(text, text, text, text) to anon, authenticated;
grant execute on function mf_update_account_email(text, text, text) to anon, authenticated;
grant execute on function mf_change_password(text, text, text) to anon, authenticated;
