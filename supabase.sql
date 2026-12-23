-- Klistra in i Supabase: SQL Editor > New query > Run. Går bra att köra flera gånger.
create table if not exists public.entries (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Ger inloggade användare rätt att använda tabellen (saknades förut)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.entries to authenticated;

alter table public.entries enable row level security;

drop policy if exists "egna rader" on public.entries;
create policy "egna rader" on public.entries
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

do $$ begin
  alter publication supabase_realtime add table public.entries;
exception when duplicate_object then null;
end $$;
