-- Planned time on plans, and a private read-only calendar feed for the phone.
alter table public.plans add column time time;

create table public.calendar_feeds (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));
alter table public.calendar_feeds enable row level security;
create policy own_row on public.calendar_feeds for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.calendar_feeds from anon, authenticated;
grant select, delete on public.calendar_feeds to authenticated;
grant insert (user_id) on public.calendar_feeds to authenticated;

-- security definer: the secret token is the only key. Returns planned workouts (title and time), never notes.
create function public.calendar_feed(k text) returns text language sql stable security definer set search_path = public as $$
  select 'BEGIN:VCALENDAR' || E'\r\nVERSION:2.0\r\nPRODID:-//Level Up//SV\r\nX-WR-CALNAME:Level Up\r\nREFRESH-INTERVAL;VALUE=DURATION:PT1H\r\n'
    || coalesce((select string_agg('BEGIN:VEVENT' || E'\r\nUID:' || p.id || E'@levelup\r\nDTSTAMP:' || to_char(now() at time zone 'UTC', 'YYYYMMDD"T"HH24MISS"Z"') || E'\r\n'
      || case when p.time is null then 'DTSTART;VALUE=DATE:' || to_char(p.date, 'YYYYMMDD')
         else 'DTSTART:' || to_char(p.date + p.time, 'YYYYMMDD"T"HH24MISS') || E'\r\nDTEND:' || to_char(p.date + p.time + interval '1 hour', 'YYYYMMDD"T"HH24MISS') end
      || E'\r\nSUMMARY:' || replace(replace(replace(regexp_replace(p.title, '[\r\n]+', ' ', 'g'), '\', '\\'), ';', '\;'), ',', '\,') || E'\r\nEND:VEVENT\r\n', '' order by p.date, p.time)
      from plans p where p.user_id = f.user_id and p.kind = 'workout' and p.date > current_date - 60), '')
    || E'END:VCALENDAR\r\n'
  from calendar_feeds f where f.token = k
$$;
revoke execute on function public.calendar_feed(text) from public;
grant execute on function public.calendar_feed(text) to anon, authenticated;
