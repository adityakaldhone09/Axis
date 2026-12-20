begin;
create table if not exists public.account_access_codes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  encrypted_code text not null,
  version uuid not null default gen_random_uuid(),
  updated_at timestamptz not null default now()
);
create table if not exists public.account_code_attempts (
  bucket text primary key,
  window_start timestamptz not null default now(),
  attempts integer not null check (attempts > 0)
);
create table if not exists public.account_code_audit (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  event text not null check (event in ('set','reveal','disable','login_requested','login_verified','otp_attempt','denied')),
  created_at timestamptz not null default now()
);
create table if not exists public.account_code_challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  code_version uuid not null,
  expires_at timestamptz not null default now() + interval '10 minutes'
);
create index if not exists account_code_challenges_expiry on public.account_code_challenges(expires_at);
create index if not exists account_code_attempts_window on public.account_code_attempts(window_start);
create index if not exists account_code_audit_created on public.account_code_audit(created_at);
alter table public.account_access_codes enable row level security;
alter table public.account_code_attempts enable row level security;
alter table public.account_code_audit enable row level security;
alter table public.account_code_challenges enable row level security;
revoke all on public.account_access_codes, public.account_code_attempts, public.account_code_audit, public.account_code_challenges from anon, authenticated;
grant all on public.account_access_codes, public.account_code_attempts, public.account_code_audit, public.account_code_challenges to service_role;
grant usage, select on sequence public.account_code_audit_id_seq to service_role;

-- Atomic reservation BEFORE verification. No cache eviction can reset this limit.
create or replace function public.consume_account_code_attempt(p_bucket text, p_limit integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare used integer;
begin
  if p_limit < 1 or p_limit > 100 then return false; end if;
  insert into public.account_code_attempts as a(bucket, attempts) values (p_bucket, 1)
  on conflict (bucket) do update set
    window_start = case when a.window_start < now() - interval '15 minutes' then now() else a.window_start end,
    attempts = case when a.window_start < now() - interval '15 minutes' then 1 else a.attempts + 1 end
  where a.window_start < now() - interval '15 minutes' or a.attempts < p_limit
  returning attempts into used;
  return used is not null;
end; $$;
create or replace function public.lookup_account_code(p_email text)
returns table(user_id uuid, encrypted_code text, version uuid)
language sql security definer set search_path = '' as $$
  select c.user_id, c.encrypted_code, c.version
  from public.account_access_codes c join auth.users u on u.id = c.user_id
  where lower(u.email) = lower(p_email) and u.email_confirmed_at is not null limit 1;
$$;
revoke all on function public.consume_account_code_attempt(text, integer), public.lookup_account_code(text) from public, anon, authenticated;
grant execute on function public.consume_account_code_attempt(text, integer), public.lookup_account_code(text) to service_role;
-- Keep credential rotation/disable and their audit event atomic.
create or replace function public.write_account_code(p_user uuid, p_encrypted text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_encrypted is null then
    delete from public.account_access_codes where user_id = p_user;
    insert into public.account_code_audit(user_id,event) values(p_user,'disable');
  else
    if p_encrypted not like 'v1:%' then raise exception 'Invalid encrypted representation'; end if;
    insert into public.account_access_codes(user_id,encrypted_code) values(p_user,p_encrypted)
    on conflict(user_id) do update set encrypted_code = excluded.encrypted_code,
      version = gen_random_uuid(), updated_at = now();
    insert into public.account_code_audit(user_id,event) values(p_user,'set');
  end if;
end; $$;
revoke all on function public.write_account_code(uuid,text) from public, anon, authenticated;
grant execute on function public.write_account_code(uuid,text) to service_role;
commit;
