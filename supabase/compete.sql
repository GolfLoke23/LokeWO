-- Competition: teams joined by code. Teammates see only name, weekly target and training minutes per date.
create table public.team_members (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  code text not null check (code ~ '^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$'),
  name text not null check (char_length(btrim(name)) between 1 and 30),
  challenge int not null default 4 check (challenge between 2 and 7));
create index on public.team_members (code);
alter table public.team_members enable row level security;
create policy own_row on public.team_members for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.team_members from anon;
grant select, insert, update, delete on public.team_members to authenticated;

-- security definer: reads teammates' dates and minutes only, never exercises, weights, notes or emails.
create function public.compete_board() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', m.name, 'me', m.user_id = auth.uid(), 'challenge', m.challenge,
    'days', coalesce((select jsonb_object_agg(d.date, d.mins) from (
      select w.date, sum(coalesce(w.duration_min, 0)) as mins from workouts w
      where w.user_id = m.user_id and w.date <= (now() at time zone 'Europe/Stockholm')::date + 1 group by w.date) d), '{}'::jsonb))
    order by m.name, m.user_id), '[]'::jsonb)
  from team_members m where m.code = (select code from team_members where user_id = auth.uid())
$$;
revoke execute on function public.compete_board() from public, anon;
grant execute on function public.compete_board() to authenticated;
