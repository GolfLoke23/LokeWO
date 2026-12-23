-- Tävlingsfliken. Klistra in i Supabase: SQL Editor > New query > Run. Går bra att köra flera gånger.
-- Bara dessa uppgifter delas med laget: namn, antal träningsdagar och medaljer. Aldrig vikter, övningar eller anteckningar.
create table if not exists public.stats (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  group_code text not null check (char_length(group_code) between 4 and 30),
  display_name text not null check (char_length(display_name) between 1 and 30),
  week_key text,
  month_key text,
  week_days int not null default 0,
  month_days int not null default 0,
  total_days int not null default 0,
  medal_points int not null default 0,
  medal_counts jsonb not null default '[0,0,0,0,0,0]',
  updated_at timestamptz not null default now()
);

-- Hjälpfunktion: vilket lag tillhör den inloggade? (kringgår radskyddet för att undvika rekursion)
create or replace function public.my_group() returns text
language sql security definer set search_path = public stable as $$
  select group_code from public.stats where user_id = auth.uid()
$$;
revoke all on function public.my_group() from public;
grant execute on function public.my_group() to authenticated;

grant select, insert, update, delete on public.stats to authenticated;
alter table public.stats enable row level security;

drop policy if exists "se laget" on public.stats;
create policy "se laget" on public.stats for select to authenticated
  using (user_id = auth.uid() or group_code = public.my_group());

drop policy if exists "skapa egen" on public.stats;
create policy "skapa egen" on public.stats for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "ändra egen" on public.stats;
create policy "ändra egen" on public.stats for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "ta bort egen" on public.stats;
create policy "ta bort egen" on public.stats for delete to authenticated
  using (user_id = auth.uid());

-- Fler tävlingsmått (bara siffror: serie och träningstid). Går bra att köra flera gånger.
alter table public.stats add column if not exists streak int not null default 0;
alter table public.stats add column if not exists best_streak int not null default 0;
alter table public.stats add column if not exists week_mins int not null default 0;
alter table public.stats add column if not exists month_mins int not null default 0;
alter table public.stats add column if not exists total_mins int not null default 0;

-- Veckans utmaning i laget. Går bra att köra flera gånger.
alter table public.stats add column if not exists challenge int;
alter table public.stats add column if not exists challenge_at timestamptz;

-- Lagkalender: bara datum då man tränat (inga övningar eller vikter). Går bra att köra flera gånger.
alter table public.stats add column if not exists days jsonb not null default '[]';
