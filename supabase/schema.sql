-- Eiendomsbaronen: shared online accounts, private cloud saves and presence.
-- Run this in the Supabase SQL Editor. Never expose a service_role key to the browser.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Spiller' check (char_length(display_name) between 1 and 20),
  created_at timestamptz not null default now(),
  online_at timestamptz
);

create table if not exists public.game_saves (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  save_data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.game_saves enable row level security;

drop policy if exists "Authenticated players can read profiles" on public.profiles;
create policy "Authenticated players can read profiles"
  on public.profiles for select to authenticated using (true);

drop policy if exists "Players can read their own save" on public.game_saves;
create policy "Players can read their own save"
  on public.game_saves for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Players can create their own save" on public.game_saves;
create policy "Players can create their own save"
  on public.game_saves for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Players can update their own save" on public.game_saves;
create policy "Players can update their own save"
  on public.game_saves for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

revoke all on public.profiles from anon, authenticated;
revoke all on public.game_saves from anon, authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update on public.game_saves to authenticated;

create or replace function public.create_player_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  initial_name text;
begin
  initial_name := coalesce(
    nullif(left(new.raw_user_meta_data ->> 'display_name', 20), ''),
    nullif(left(split_part(new.email, '@', 1), 20), ''),
    'Spiller'
  );
  insert into public.profiles (id, display_name)
  values (new.id, initial_name)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute procedure public.create_player_profile();

create or replace function public.touch_online_presence(requested_display_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  update public.profiles
  set display_name = coalesce(nullif(left(trim(requested_display_name), 20), ''), display_name),
      online_at = now()
  where id = auth.uid();
end;
$$;

revoke all on function public.touch_online_presence(text) from public;
grant execute on function public.touch_online_presence(text) to authenticated;

create or replace function public.list_online_players()
returns table (player_id uuid, display_name text, online boolean)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.id, p.display_name, coalesce(p.online_at > now() - interval '90 seconds', false)
  from public.profiles p
  where p.id <> auth.uid()
  order by p.online_at desc nulls last
  limit 100;
$$;

revoke all on function public.list_online_players() from public;
grant execute on function public.list_online_players() to authenticated;

-- Enable realtime updates for online profiles where the default publication exists.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'profiles'
     ) then
    execute 'alter publication supabase_realtime add table public.profiles';
  end if;
end;
$$;
