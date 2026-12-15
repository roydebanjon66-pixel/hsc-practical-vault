-- ============================================================================
-- HSC 2027 Science Practical Vault — Supabase Schema (Zero-Budget Setup)
-- Safe to re-run inside Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Single-use promo codes, buyer name, device lock & SHA-256 session hash
create table if not exists public.promo_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  is_used boolean not null default false,
  used_at timestamptz null,
  session_token_hash text null unique,
  buyer_name text null,
  device_hash text null,
  reclaim_count integer not null default 0,
  is_owner boolean not null default false,
  created_at timestamptz not null default now()
);

-- Safe migration if upgrading an existing promo_codes table
alter table public.promo_codes add column if not exists buyer_name text null;
alter table public.promo_codes add column if not exists device_hash text null;
alter table public.promo_codes add column if not exists reclaim_count integer not null default 0;
alter table public.promo_codes add column if not exists is_owner boolean not null default false;

create index if not exists idx_promo_codes_code
  on public.promo_codes (code);

create index if not exists idx_promo_codes_token_hash
  on public.promo_codes (session_token_hash)
  where session_token_hash is not null;

-- 2. Database-backed IP rate limiting for promo code attempts
create table if not exists public.rate_limits (
  ip text primary key,
  attempts integer not null default 1,
  window_start timestamptz not null default now(),
  blocked_until timestamptz null
);

-- 2b. Multi-device permanent sessions for owner master code (anytime, anywhere)
create table if not exists public.owner_sessions (
  token_hash text primary key,
  code_last4 text not null,
  buyer_name text not null,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security with NO public policies.
alter table public.promo_codes enable row level security;
alter table public.rate_limits enable row level security;
alter table public.owner_sessions enable row level security;

-- Explicit grants for service_role (needed when "Grant API access to new tables automatically" is disabled)
grant usage on schema public to service_role;
grant all privileges on table public.promo_codes to service_role;
grant all privileges on table public.rate_limits to service_role;
grant all privileges on table public.owner_sessions to service_role;
revoke all on table public.promo_codes from anon, authenticated;
revoke all on table public.rate_limits from anon, authenticated;
revoke all on table public.owner_sessions from anon, authenticated;

-- 3. Atomic single-use claim & Single Active Session self re-login RPC:
--    1) Unused code -> claims it and sets reclaim_count = 0.
--    2) Already-used code + matching buyer_name + reclaim_count < 3 ->
--       overwrites token/device hash (logs out old browser) & increments reclaim_count.
drop function if exists public.claim_promo_code(text, text);
drop function if exists public.claim_promo_code(text, text, text, text);
create or replace function public.claim_promo_code(
  p_code text,
  p_token_hash text,
  p_buyer_name text,
  p_device_hash text
)
returns table (
  claimed_id uuid,
  claimed_code text,
  claimed_buyer_name text,
  reclaims_used integer,
  status text
)
language plpgsql
security definer
as $$
declare
  v_id uuid;
  v_code text;
  v_buyer text;
  v_used boolean;
  v_reclaims integer;
  v_norm_input text := lower(regexp_replace(trim(coalesce(p_buyer_name, '')), '\s+', ' ', 'g'));
begin
  -- Permanent owner master code check (multi-device, unlimited logins)
  select id, code into v_id, v_code
  from public.promo_codes
  where code = p_code
    and is_owner = true;

  if v_id is not null then
    insert into public.owner_sessions (token_hash, code_last4, buyer_name)
    values (p_token_hash, right(v_code, 4), p_buyer_name);

    return query select v_id, v_code, p_buyer_name, 0, 'OWNER'::text;
    return;
  end if;

  -- First-time atomic claim
  update public.promo_codes
  set
    is_used = true,
    used_at = now(),
    session_token_hash = p_token_hash,
    buyer_name = p_buyer_name,
    device_hash = p_device_hash,
    reclaim_count = 0
  where code = p_code
    and is_used = false
    and is_owner = false
  returning id, code, buyer_name, reclaim_count
  into v_id, v_code, v_buyer, v_reclaims;

  if v_id is not null then
    return query select v_id, v_code, v_buyer, v_reclaims, 'CLAIMED'::text;
    return;
  end if;

  -- Self re-login for the same buyer on a new phone/browser (single active session)
  update public.promo_codes
  set
    session_token_hash = p_token_hash,
    device_hash = p_device_hash,
    reclaim_count = reclaim_count + 1
  where code = p_code
    and is_used = true
    and is_owner = false
    and lower(regexp_replace(trim(coalesce(buyer_name, '')), '\s+', ' ', 'g')) = v_norm_input
    and reclaim_count < 3
  returning id, code, buyer_name, reclaim_count
  into v_id, v_code, v_buyer, v_reclaims;

  if v_id is not null then
    return query select v_id, v_code, v_buyer, v_reclaims, 'RECLAIMED'::text;
    return;
  end if;

  select id, is_used, buyer_name, reclaim_count
  into v_id, v_used, v_buyer, v_reclaims
  from public.promo_codes
  where code = p_code;

  if v_id is null then
    return query select null::uuid, null::text, null::text, 0, 'INVALID'::text;
  elsif v_used = true
    and lower(regexp_replace(trim(coalesce(v_buyer, '')), '\s+', ' ', 'g')) = v_norm_input
    and coalesce(v_reclaims, 0) >= 3 then
    return query select null::uuid, null::text, null::text, coalesce(v_reclaims, 3), 'SWITCH_LIMIT'::text;
  elsif v_used = true then
    return query select null::uuid, null::text, null::text, coalesce(v_reclaims, 0), 'ALREADY_USED'::text;
  else
    return query select null::uuid, null::text, null::text, 0, 'INVALID'::text;
  end if;
end;
$$;

-- 4. Atomic DB rate limiter RPC (per-IP attempts within a sliding window)
create or replace function public.check_promo_rate_limit(
  p_ip text,
  p_max_attempts integer default 10,
  p_window_seconds integer default 600
)
returns table (allowed boolean, remaining integer, retry_after_seconds integer)
language plpgsql
security definer
as $$
declare
  v_now timestamptz := now();
  v_row public.rate_limits%rowtype;
  v_window interval := make_interval(secs => p_window_seconds);
begin
  insert into public.rate_limits (ip, attempts, window_start, blocked_until)
  values (p_ip, 1, v_now, null)
  on conflict (ip) do update
    set
      attempts = case
        when public.rate_limits.blocked_until is not null and public.rate_limits.blocked_until > v_now
          then public.rate_limits.attempts
        when public.rate_limits.window_start + v_window <= v_now
          then 1
        else public.rate_limits.attempts + 1
      end,
      window_start = case
        when public.rate_limits.blocked_until is not null and public.rate_limits.blocked_until > v_now
          then public.rate_limits.window_start
        when public.rate_limits.window_start + v_window <= v_now
          then v_now
        else public.rate_limits.window_start
      end,
      blocked_until = case
        when public.rate_limits.blocked_until is not null and public.rate_limits.blocked_until > v_now
          then public.rate_limits.blocked_until
        when public.rate_limits.window_start + v_window > v_now
             and public.rate_limits.attempts + 1 > p_max_attempts
          then v_now + v_window
        else null
      end
  returning * into v_row;

  if v_row.blocked_until is not null and v_row.blocked_until > v_now then
    return query select
      false,
      0,
      greatest(1, ceil(extract(epoch from (v_row.blocked_until - v_now)))::integer);
  else
    return query select
      true,
      greatest(0, p_max_attempts - v_row.attempts),
      0;
  end if;
end;
$$;

-- 5. Explicit function execution permissions (service_role only)
revoke execute on function public.claim_promo_code(text, text, text, text) from public, anon, authenticated;
revoke execute on function public.check_promo_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.claim_promo_code(text, text, text, text) to service_role;
grant execute on function public.check_promo_rate_limit(text, integer, integer) to service_role;

-- 6. Private Storage bucket for paid practical pages & HD figures
insert into storage.buckets (id, name, public)
values ('practicals-private', 'practicals-private', false)
on conflict (id) do nothing;
