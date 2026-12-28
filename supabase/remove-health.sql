-- Removes the Apple Health import.
drop function if exists public.ingest_health(text,text,text,text,text,date);
drop function if exists public.health_num(text,numeric,numeric);
drop function if exists public.create_health_token();
drop function if exists public.revoke_health_token();
drop table if exists public.health_days;
drop table if exists public.health_tokens;
