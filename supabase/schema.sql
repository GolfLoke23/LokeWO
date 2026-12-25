-- FITNESS OS schema. Run once in Supabase: SQL Editor > New query > paste > Run.
create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  name text not null default '', sports text[] not null default '{}', weekly_target int not null default 3 check (weekly_target between 1 and 14),
  focus text not null default '', theme text not null default 'dusk');

create table public.workouts (
  id uuid primary key, user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null, type text not null, title text not null, duration_min int check (duration_min >= 0), distance_km numeric check (distance_km >= 0),
  rpe int check (rpe between 1 and 10), avg_hr int check (avg_hr >= 0), calories int check (calories >= 0), notes text not null default '',
  created_at timestamptz not null default now(), unique (id, user_id));
create index on public.workouts (user_id, date desc);

create table public.workout_exercises (
  id bigint generated always as identity primary key, user_id uuid not null default auth.uid(),
  workout_id uuid not null, position int not null, name text not null,
  foreign key (workout_id, user_id) references public.workouts (id, user_id) on delete cascade, unique (id, user_id));
create index on public.workout_exercises (workout_id);

create table public.exercise_sets (
  id bigint generated always as identity primary key, user_id uuid not null default auth.uid(),
  exercise_id bigint not null, position int not null, reps int check (reps >= 0), weight numeric check (weight >= 0),
  foreign key (exercise_id, user_id) references public.workout_exercises (id, user_id) on delete cascade);
create index on public.exercise_sets (exercise_id);

create table public.plans (
  id uuid primary key, user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null, kind text not null check (kind in ('workout','rest')), type text not null default '', title text not null,
  notes text not null default '', workout_id uuid references public.workouts on delete set null);
create index on public.plans (user_id, date);

create table public.goals (
  id uuid primary key, user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null, kind text not null check (kind in ('manual','sessions','volume','distance','lift')), exercise text, unit text not null default '',
  start_value numeric not null default 0, target numeric not null, current_value numeric not null default 0, start_date date not null, deadline date);
create index on public.goals (user_id);

-- Row level security: each user can only see and change their own rows.
do $$ declare t text; begin
  foreach t in array array['profiles','workouts','workout_exercises','exercise_sets','plans','goals'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy own_rows on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Saves a session with its exercises and sets in one transaction. Runs with the caller's permissions, so RLS applies.
create or replace function public.save_workout(w jsonb) returns void language plpgsql security invoker set search_path = public as $$
declare wid uuid := (w->>'id')::uuid; e record; eid bigint;
begin
  insert into workouts (id, date, type, title, duration_min, distance_km, rpe, avg_hr, calories, notes)
  values (wid, (w->>'date')::date, w->>'type', w->>'title', (w->>'duration_min')::int, (w->>'distance_km')::numeric, (w->>'rpe')::int, (w->>'avg_hr')::int, (w->>'calories')::int, coalesce(w->>'notes',''))
  on conflict (id) do update set date=excluded.date, type=excluded.type, title=excluded.title, duration_min=excluded.duration_min, distance_km=excluded.distance_km, rpe=excluded.rpe, avg_hr=excluded.avg_hr, calories=excluded.calories, notes=excluded.notes;
  delete from workout_exercises where workout_id = wid;
  for e in select value, ordinality from jsonb_array_elements(coalesce(w->'exercises','[]')) with ordinality loop
    insert into workout_exercises (workout_id, position, name) values (wid, e.ordinality, e.value->>'name') returning id into eid;
    insert into exercise_sets (exercise_id, position, reps, weight)
    select eid, s.ordinality, (s.value->>'reps')::int, (s.value->>'weight')::numeric from jsonb_array_elements(coalesce(e.value->'sets','[]')) with ordinality s;
  end loop;
end $$;
revoke execute on function public.save_workout(jsonb) from public, anon;
grant execute on function public.save_workout(jsonb) to authenticated;

-- Apple Health import: see supabase/health.sql
