-- Push notifications (applied to the fitness-os project as migration "push_notifications").
-- Replace <PUSH_SECRET> with the same value as the PUSH_SECRET env var in Vercel. Never commit the real one.
create extension if not exists pg_net;
create extension if not exists pg_cron;

create table if not exists public.push_subs (
  endpoint text primary key, user_id uuid not null references auth.users on delete cascade,
  sub jsonb not null, remind_on boolean default true, remind_time text default '17:00',
  remind_days int[] default '{1,2,3,4,5}', plan_on boolean default true, streak_on boolean default true,
  rest_on boolean default true, tz text default 'Europe/Stockholm', rest_id text, created_at timestamptz default now());
alter table public.push_subs enable row level security;
create policy own_rows on public.push_subs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- push_log / push_cfg and send_due_pushes() are defined in the live migration; cfg row 'secret' = <PUSH_SECRET>,
-- cfg row 'url' = https://lokewo.vercel.app/api/push. Cron: select cron.schedule('push-due','*/10 * * * *','select public.send_due_pushes()');
