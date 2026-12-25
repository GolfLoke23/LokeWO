-- Apple Health import. Run after schema.sql (already applied to the fitness-os project).
create table public.health_days (
  user_id uuid not null references auth.users on delete cascade, date date not null,
  steps int, resting_hr int, active_kcal int, weight_kg numeric, updated_at timestamptz not null default now(),
  primary key (user_id, date));
create table public.health_tokens (
  user_id uuid primary key references auth.users on delete cascade, token_hash text not null unique,
  created_at timestamptz not null default now(), last_used timestamptz);
alter table public.health_days enable row level security;
alter table public.health_tokens enable row level security;
create policy own_read on public.health_days for select to authenticated using (user_id = auth.uid());
create policy own_delete on public.health_days for delete to authenticated using (user_id = auth.uid());
create policy own_read on public.health_tokens for select to authenticated using (user_id = auth.uid());
revoke all on public.health_days, public.health_tokens from anon, authenticated;
grant select, delete on public.health_days to authenticated;
grant select (user_id, created_at, last_used) on public.health_tokens to authenticated;

create function public.create_health_token() returns text language plpgsql security definer set search_path = public as $$
declare t text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  insert into health_tokens (user_id, token_hash) values (auth.uid(), encode(sha256(convert_to(t,'utf8')),'hex'))
  on conflict (user_id) do update set token_hash = excluded.token_hash, created_at = now(), last_used = null;
  return t;
end $$;
create function public.revoke_health_token() returns void language sql security definer set search_path = public as $$
  delete from health_tokens where user_id = auth.uid() $$;

create function public.health_num(v text, lo numeric, hi numeric) returns numeric language sql immutable set search_path = public as $$
  select case when n between lo and hi then n end from (
    select substring(replace(regexp_replace(coalesce(v,''), '[ \u00a0\u202f]', '', 'g'), ',', '.') from '^[0-9]+(?:\.[0-9]+)?')::numeric as n) s $$;

create function public.ingest_health(token text, steps text default null, resting_hr text default null, active_kcal text default null, weight_kg text default null, day date default null)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid; d date := coalesce(day, (now() at time zone 'Europe/Stockholm')::date);
  s numeric := health_num(steps, 0, 200000); h numeric := health_num(resting_hr, 20, 200);
  k numeric := health_num(active_kcal, 0, 20000); w numeric := health_num(weight_kg, 20, 400);
begin
  update health_tokens set last_used = now() where token_hash = encode(sha256(convert_to(coalesce(token,''),'utf8')),'hex') returning user_id into uid;
  if uid is null then raise exception 'Unknown key'; end if;
  if d > (now() at time zone 'Europe/Stockholm')::date + 1 or d < date '2015-01-01' then raise exception 'Invalid date'; end if;
  if s is null and h is null and k is null and w is null then raise exception 'No health values received'; end if;
  insert into health_days as x (user_id, date, steps, resting_hr, active_kcal, weight_kg) values (uid, d, round(s), round(h), round(k), w)
  on conflict (user_id, date) do update set steps = coalesce(excluded.steps, x.steps), resting_hr = coalesce(excluded.resting_hr, x.resting_hr),
    active_kcal = coalesce(excluded.active_kcal, x.active_kcal), weight_kg = coalesce(excluded.weight_kg, x.weight_kg), updated_at = now();
  return 'Saved ' || d;
end $$;
revoke execute on function public.create_health_token(), public.revoke_health_token(), public.health_num(text,numeric,numeric), public.ingest_health(text,text,text,text,text,date) from public, anon, authenticated;
grant execute on function public.create_health_token(), public.revoke_health_token() to authenticated;
grant execute on function public.ingest_health(text,text,text,text,text,date) to anon, authenticated;
