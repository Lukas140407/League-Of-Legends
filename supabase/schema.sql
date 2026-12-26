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
declare
  table_name text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then return; end if;
  foreach table_name in array array['profiles', 'player_wallets', 'rewarded_ad_sessions'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = table_name
    ) then
      execute format('alter publication supabase_realtime add table public.%I', table_name);
    end if;
  end loop;
end;
$$;

-- Server-owned coin wallet. Client code can read balances but cannot write them.
create table if not exists public.player_wallets (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  coins bigint not null default 50 check (coins >= 0),
  entitlements jsonb not null default jsonb_build_object(
    'perks', jsonb_build_object('magnet', 0, 'spekulant', 0, 'explorer', 0),
    'items', jsonb_build_object('boost', 0, 'reach', 0),
    'tickets', jsonb_build_object('5', 0, '10', 0, '24', 0),
    'figures', jsonb_build_array('🚶'),
    'vip', 0,
    'agentsPurchased', 0
  ),
  updated_at timestamptz not null default now(),
  migrated_at timestamptz
);
alter table public.player_wallets
  add column if not exists entitlements jsonb not null default '{}'::jsonb;

create table if not exists public.coin_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  delta bigint not null check (delta <> 0),
  balance_after bigint not null check (balance_after >= 0),
  reason text not null,
  reference text not null,
  created_at timestamptz not null default now(),
  unique (user_id, reference)
);

create table if not exists public.coin_packs (
  pack_id text primary key,
  coins integer not null check (coins > 0),
  price_nok integer check (price_nok > 0),
  enabled boolean not null default true
);

insert into public.coin_packs (pack_id, coins)
values ('100', 100), ('550', 550), ('1300', 1300), ('3200', 3200), ('8500', 8500), ('20000', 20000)
on conflict (pack_id) do nothing;

create table if not exists public.coin_payment_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  pack_id text not null references public.coin_packs (pack_id),
  checkout_session_id text unique,
  stripe_event_id text unique,
  status text not null default 'creating' check (status in ('creating', 'pending', 'paid', 'failed', 'expired')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create table if not exists public.rewarded_ad_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'granted', 'expired')),
  callback_transaction_id text unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '10 minutes',
  granted_at timestamptz
);

create table if not exists public.coin_reward_catalog (
  reward_id text primary key,
  coins integer not null check (coins >= 0),
  claim_period text not null check (claim_period in ('once', 'daily', 'weekly', 'monthly'))
);
alter table public.coin_reward_catalog drop constraint if exists coin_reward_catalog_coins_check;
alter table public.coin_reward_catalog add constraint coin_reward_catalog_coins_check check (coins >= 0);

create table if not exists public.coin_reward_claims (
  user_id uuid not null references public.profiles (id) on delete cascade,
  reward_id text not null references public.coin_reward_catalog (reward_id),
  period_key text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, reward_id, period_key)
);

insert into public.coin_reward_catalog (reward_id, coins, claim_period) values
  ('tutorial_kart', 10, 'once'), ('tutorial_forste', 20, 'once'),
  ('tutorial_leiefeber', 5, 'once'), ('tutorial_tomt', 20, 'once'),
  ('tutorial_skill', 30, 'once'), ('tutorial_bud', 15, 'once'),
  ('tutorial_agent', 20, 'once'), ('goal_fem', 100, 'once'),
  ('goal_niva3', 80, 'once'), ('goal_tjue', 300, 'once'),
  ('goal_vin', 120, 'once'), ('daily_dag-kjop', 20, 'daily'),
  ('daily_dag-leie', 10, 'daily'), ('daily_dag-video', 5, 'daily'),
  ('weekly_uke-kjop', 50, 'weekly'), ('weekly_uke-leie', 40, 'weekly'),
  ('monthly_fest-kjop', 30, 'monthly'), ('monthly_fest-bud', 30, 'monthly'),
  ('monthly_fest-agent', 40, 'monthly'), ('monthly_quest', 200, 'monthly'),
  ('event_top3', 150, 'monthly'),
  ('daily_reward_0', 25, 'daily'), ('daily_reward_1', 0, 'daily'),
  ('daily_reward_2', 40, 'daily'), ('daily_reward_3', 0, 'daily'),
  ('daily_reward_4', 60, 'daily'), ('daily_reward_5', 0, 'daily'),
  ('daily_reward_6', 150, 'daily'),
  ('first_property', 10, 'once'), ('property_upgrade', 5, 'monthly')
on conflict (reward_id) do nothing;

create table if not exists public.invite_reward_claims (
  user_id uuid not null references public.profiles (id) on delete cascade,
  invite_number smallint not null check (invite_number between 1 and 5),
  created_at timestamptz not null default now(),
  primary key (user_id, invite_number)
);

alter table public.player_wallets enable row level security;
alter table public.coin_ledger enable row level security;
alter table public.coin_packs enable row level security;
alter table public.coin_payment_orders enable row level security;
alter table public.rewarded_ad_sessions enable row level security;
alter table public.coin_reward_catalog enable row level security;
alter table public.coin_reward_claims enable row level security;
alter table public.invite_reward_claims enable row level security;

drop policy if exists "Players can read their own wallet" on public.player_wallets;
create policy "Players can read their own wallet"
  on public.player_wallets for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Players can read their own coin ledger" on public.coin_ledger;
create policy "Players can read their own coin ledger"
  on public.coin_ledger for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Coin packs are visible" on public.coin_packs;
create policy "Coin packs are visible"
  on public.coin_packs for select to anon, authenticated using (enabled);
drop policy if exists "Players can read their own payment orders" on public.coin_payment_orders;
create policy "Players can read their own payment orders"
  on public.coin_payment_orders for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Players can read their own rewarded ad sessions" on public.rewarded_ad_sessions;
create policy "Players can read their own rewarded ad sessions"
  on public.rewarded_ad_sessions for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Coin reward catalog is visible" on public.coin_reward_catalog;
create policy "Coin reward catalog is visible"
  on public.coin_reward_catalog for select to authenticated using (true);
drop policy if exists "Players can read their own reward claims" on public.coin_reward_claims;
create policy "Players can read their own reward claims"
  on public.coin_reward_claims for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Players can read their own invite rewards" on public.invite_reward_claims;
create policy "Players can read their own invite rewards"
  on public.invite_reward_claims for select to authenticated using (auth.uid() = user_id);

revoke all on public.player_wallets from anon, authenticated;
revoke all on public.coin_ledger from anon, authenticated;
revoke all on public.coin_packs from anon, authenticated;
revoke all on public.coin_payment_orders from anon, authenticated;
revoke all on public.rewarded_ad_sessions from anon, authenticated;
revoke all on public.coin_reward_catalog from anon, authenticated;
revoke all on public.coin_reward_claims from anon, authenticated;
revoke all on public.invite_reward_claims from anon, authenticated;
grant select on public.player_wallets, public.coin_ledger, public.coin_payment_orders, public.rewarded_ad_sessions to authenticated;
grant select on public.coin_reward_catalog, public.coin_reward_claims, public.invite_reward_claims to authenticated;
grant select on public.coin_packs to anon, authenticated;

drop function if exists public.ensure_player_wallet();
create or replace function public.ensure_player_wallet()
returns table (coins bigint, entitlements jsonb)
language plpgsql
security definer
set search_path = ''
as $$
declare
  player uuid := auth.uid();
  legacy_coins bigint;
  legacy_state jsonb;
  legacy_entitlements jsonb;
begin
  if player is null then raise exception 'Authentication required'; end if;

  if not exists (select 1 from public.player_wallets w where w.user_id = player) then
    select s.save_data, case
      when coalesce(s.save_data ->> 'coins', '') ~ '^[0-9]+$'
        then least((s.save_data ->> 'coins')::bigint, 9007199254740991)
      else 50
    end
    into legacy_state, legacy_coins
    from public.game_saves s
    where s.user_id = player;

    legacy_coins := coalesce(legacy_coins, 50);
    legacy_entitlements := jsonb_build_object(
      'perks', coalesce(legacy_state -> 'perks', jsonb_build_object('magnet', 0, 'spekulant', 0, 'explorer', 0)),
      'items', coalesce(legacy_state -> 'items', jsonb_build_object('boost', 0, 'reach', 0)),
      'tickets', coalesce(legacy_state -> 'tickets', jsonb_build_object('5', 0, '10', 0, '24', 0)),
      'figures', coalesce(legacy_state -> 'figures', jsonb_build_array('🚶')),
      'vip', coalesce(legacy_state -> 'vip', '0'::jsonb),
      'agentsPurchased', greatest(coalesce(jsonb_array_length(legacy_state -> 'agents'), 1) - 1, 0)
    );
    insert into public.player_wallets (user_id, coins, entitlements, migrated_at)
    values (player, legacy_coins, legacy_entitlements, now())
    on conflict (user_id) do nothing;

    insert into public.coin_ledger (user_id, delta, balance_after, reason, reference)
    select player, legacy_coins, legacy_coins, 'one-time legacy balance import', 'legacy-import'
    where legacy_coins > 0
    on conflict (user_id, reference) do nothing;
  end if;

  return query select w.coins, w.entitlements from public.player_wallets w where w.user_id = player;
end;
$$;
revoke all on function public.ensure_player_wallet() from public;
grant execute on function public.ensure_player_wallet() to authenticated;

create or replace function public.spend_coin_action(action_sku text, quantity integer default 1)
returns table (coins bigint, entitlements jsonb)
language plpgsql
security definer
set search_path = ''
as $$
declare
  player uuid := auth.uid();
  wallet_row public.player_wallets%rowtype;
  cost bigint;
  level_now integer;
  month_key text := to_char(now(), 'YYYY') || '-' || (extract(month from now())::integer - 1)::text;
  action_key text;
  perk_key text;
  figure_name text;
  price_list integer[] := array[300, 1000, 3000, 6000, 10000];
begin
  if player is null then raise exception 'Authentication required'; end if;
  if quantity < 1 or quantity > 10 then raise exception 'Invalid quantity'; end if;
  select * into wallet_row from public.player_wallets where user_id = player for update;
  if not found then raise exception 'Wallet missing'; end if;

  case action_sku
    when 'perk_magnet', 'perk_spekulant', 'perk_explorer' then
      perk_key := split_part(action_sku, '_', 2);
      level_now := coalesce((wallet_row.entitlements -> 'perks' ->> perk_key)::integer, 0);
      if level_now >= 20 then raise exception 'Upgrade limit reached'; end if;
      cost := case perk_key when 'magnet' then 50 when 'spekulant' then 20 else 30 end * (level_now + 1);
      wallet_row.entitlements := jsonb_set(wallet_row.entitlements, array['perks', perk_key], to_jsonb(level_now + 1), true);
    when 'manager_24h' then
      cost := 100;
      wallet_row.entitlements := jsonb_set(wallet_row.entitlements, '{managerUntil}', to_jsonb((extract(epoch from now()) * 1000)::bigint + 86400000), true);
    when 'item_boost' then
      cost := 40;
      wallet_row.entitlements := jsonb_set(wallet_row.entitlements, '{items,boost}', to_jsonb(coalesce((wallet_row.entitlements -> 'items' ->> 'boost')::integer, 0) + 1), true);
    when 'item_reach' then
      cost := 30;
      wallet_row.entitlements := jsonb_set(wallet_row.entitlements, '{items,reach}', to_jsonb(coalesce((wallet_row.entitlements -> 'items' ->> 'reach')::integer, 0) + 1), true);
    when 'ticket_5', 'ticket_10', 'ticket_24' then
      level_now := split_part(action_sku, '_', 2)::integer;
      cost := case level_now when 5 then 50 when 10 then 90 else 200 end;
      wallet_row.entitlements := jsonb_set(wallet_row.entitlements, array['tickets', level_now::text], to_jsonb(coalesce((wallet_row.entitlements -> 'tickets' ->> level_now::text)::integer, 0) + 1), true);
    when 'vip_next' then
      level_now := coalesce((wallet_row.entitlements ->> 'vip')::integer, 0);
      if level_now >= array_length(price_list, 1) then raise exception 'VIP level limit reached'; end if;
      cost := price_list[level_now + 1];
      wallet_row.entitlements := jsonb_set(wallet_row.entitlements, '{vip}', to_jsonb(level_now + 1), true);
    when 'boost_half' then
      cost := 25;
      wallet_row.entitlements := jsonb_set(wallet_row.entitlements, '{halfBoostUntil}', to_jsonb((extract(epoch from now()) * 1000)::bigint + 1800000), true);
    when 'agent' then
      cost := 200;
      wallet_row.entitlements := jsonb_set(wallet_row.entitlements, '{agentsPurchased}', to_jsonb(coalesce((wallet_row.entitlements ->> 'agentsPurchased')::integer, 0) + 1), true);
    when 'paperwork' then
      cost := quantity * 2;
      wallet_row.entitlements := jsonb_set(wallet_row.entitlements, '{paperworkCredits}', to_jsonb(coalesce((wallet_row.entitlements ->> 'paperworkCredits')::integer, 0) + quantity), true);
    when 'event_offer' then
      action_key := 'eventBought_' || month_key;
      level_now := coalesce((wallet_row.entitlements ->> action_key)::integer, 0);
      if level_now >= 2 then raise exception 'Event offer limit reached'; end if;
      cost := 100;
      wallet_row.entitlements := jsonb_set(wallet_row.entitlements, array[action_key], to_jsonb(level_now + 1), true);
      wallet_row.entitlements := jsonb_set(wallet_row.entitlements, '{items,boost}', to_jsonb(coalesce((wallet_row.entitlements -> 'items' ->> 'boost')::integer, 0) + 1), true);
      wallet_row.entitlements := jsonb_set(wallet_row.entitlements, '{tickets,10}', to_jsonb(coalesce((wallet_row.entitlements -> 'tickets' ->> '10')::integer, 0) + 1), true);
    when 'figure_bike', 'figure_dog', 'figure_hero', 'figure_unicorn' then
      cost := case action_sku when 'figure_bike' then 40 when 'figure_dog' then 60 when 'figure_hero' then 120 else 250 end;
      figure_name := case action_sku when 'figure_bike' then '🚴' when 'figure_dog' then '🐕' when 'figure_hero' then '🦸' else '🦄' end;
      if (wallet_row.entitlements -> 'figures') ? figure_name then raise exception 'Figure already owned'; end if;
      wallet_row.entitlements := jsonb_set(wallet_row.entitlements, '{figures}', (wallet_row.entitlements -> 'figures') || to_jsonb(figure_name), true);
    else
      raise exception 'Unknown coin action';
  end case;

  if wallet_row.coins < cost then raise exception 'Not enough coins'; end if;
  wallet_row.coins := wallet_row.coins - cost;
  wallet_row.updated_at := now();
  update public.player_wallets
  set coins = wallet_row.coins, entitlements = wallet_row.entitlements, updated_at = now()
  where user_id = player;
  insert into public.coin_ledger (user_id, delta, balance_after, reason, reference)
  values (player, -cost, wallet_row.coins, 'shop purchase: ' || action_sku, 'spend:' || gen_random_uuid()::text);
  return query select wallet_row.coins, wallet_row.entitlements;
end;
$$;
revoke all on function public.spend_coin_action(text, integer) from public;
grant execute on function public.spend_coin_action(text, integer) to authenticated;

create or replace function public.consume_coin_entitlement(item_sku text)
returns table (coins bigint, entitlements jsonb)
language plpgsql
security definer
set search_path = ''
as $$
declare
  player uuid := auth.uid();
  wallet_row public.player_wallets%rowtype;
  item_key text;
  available integer;
  now_ms bigint := (extract(epoch from now()) * 1000)::bigint;
  until_key text;
begin
  if player is null then raise exception 'Authentication required'; end if;
  select * into wallet_row from public.player_wallets where user_id = player for update;
  if not found then raise exception 'Wallet missing'; end if;

  if item_sku in ('item_boost', 'item_reach') then
    item_key := split_part(item_sku, '_', 2);
    available := coalesce((wallet_row.entitlements -> 'items' ->> item_key)::integer, 0);
    if available < 1 then raise exception 'Item not owned'; end if;
    wallet_row.entitlements := jsonb_set(wallet_row.entitlements, array['items', item_key], to_jsonb(available - 1), true);
    until_key := case item_key when 'boost' then 'boostUntil' else 'reachUntil' end;
    wallet_row.entitlements := jsonb_set(
      wallet_row.entitlements,
      array[until_key],
      to_jsonb(greatest(coalesce((wallet_row.entitlements ->> until_key)::bigint, now_ms), now_ms) + 3600000),
      true
    );
  elsif item_sku in ('ticket_5', 'ticket_10', 'ticket_24') then
    item_key := split_part(item_sku, '_', 2);
    available := coalesce((wallet_row.entitlements -> 'tickets' ->> item_key)::integer, 0);
    if available < 1 then raise exception 'Ticket not owned'; end if;
    wallet_row.entitlements := jsonb_set(wallet_row.entitlements, array['tickets', item_key], to_jsonb(available - 1), true);
  else
    raise exception 'Unknown inventory item';
  end if;

  wallet_row.updated_at := now();
  update public.player_wallets
  set entitlements = wallet_row.entitlements, updated_at = now()
  where user_id = player;
  return query select wallet_row.coins, wallet_row.entitlements;
end;
$$;
revoke all on function public.consume_coin_entitlement(text) from public;
grant execute on function public.consume_coin_entitlement(text) to authenticated;

drop function if exists public.claim_coin_reward(text);
create function public.claim_coin_reward(reward_key text)
returns table (coins bigint, claimed boolean, entitlements jsonb)
language plpgsql
security definer
set search_path = ''
as $$
declare
  player uuid := auth.uid();
  reward public.coin_reward_catalog%rowtype;
  wallet_row public.player_wallets%rowtype;
  period text;
  reward_amount bigint;
begin
  if player is null then raise exception 'Authentication required'; end if;
  select * into wallet_row from public.player_wallets w where w.user_id = player for update;
  if not found then raise exception 'Wallet missing'; end if;
  select * into reward from public.coin_reward_catalog where reward_id = reward_key;
  if not found then raise exception 'Unknown reward'; end if;

  period := case reward.claim_period
    when 'once' then 'once'
    when 'daily' then to_char(now() at time zone 'UTC', 'YYYY-MM-DD')
    when 'weekly' then to_char(date_trunc('week', now() at time zone 'UTC'), 'YYYY-MM-DD')
    else to_char(now() at time zone 'UTC', 'YYYY-MM')
  end;
  if reward.reward_id like 'daily_reward_%' and exists (
    select 1
    from public.coin_reward_claims c
    where c.user_id = player
      and c.reward_id like 'daily_reward_%'
      and c.period_key = period
  ) then
    return query select wallet_row.coins, false, wallet_row.entitlements;
    return;
  end if;
  insert into public.coin_reward_claims (user_id, reward_id, period_key)
  values (player, reward.reward_id, period)
  on conflict do nothing;
  if not found then
    return query select wallet_row.coins, false, wallet_row.entitlements;
    return;
  end if;

  reward_amount := reward.coins;
  if reward.reward_id like 'daily_reward_%' then
    reward_amount := reward_amount + coalesce((wallet_row.entitlements ->> 'vip')::integer, 0) * 5;
  end if;

  if reward.reward_id = 'daily_reward_5' then
    wallet_row.entitlements := jsonb_set(wallet_row.entitlements, '{items,boost}', to_jsonb(coalesce((wallet_row.entitlements -> 'items' ->> 'boost')::integer, 0) + 1), true);
  elsif reward.reward_id = 'monthly_quest' then
    wallet_row.entitlements := jsonb_set(wallet_row.entitlements, '{items,boost}', to_jsonb(coalesce((wallet_row.entitlements -> 'items' ->> 'boost')::integer, 0) + 1), true);
    wallet_row.entitlements := jsonb_set(wallet_row.entitlements, '{tickets,24}', to_jsonb(coalesce((wallet_row.entitlements -> 'tickets' ->> '24')::integer, 0) + 1), true);
  end if;

  wallet_row.coins := wallet_row.coins + reward_amount;
  wallet_row.updated_at := now();
  update public.player_wallets
  set coins = wallet_row.coins, entitlements = wallet_row.entitlements, updated_at = now()
  where user_id = player;
  if reward_amount > 0 then
    insert into public.coin_ledger (user_id, delta, balance_after, reason, reference)
    values (player, reward_amount, wallet_row.coins, 'game reward: ' || reward.reward_id, 'reward:' || reward.reward_id || ':' || period)
    on conflict (user_id, reference) do nothing;
  end if;
  return query select wallet_row.coins, true, wallet_row.entitlements;
end;
$$;
revoke all on function public.claim_coin_reward(text) from public;
grant execute on function public.claim_coin_reward(text) to authenticated;

create or replace function public.claim_invite_coin_reward()
returns table (coins bigint, invites_claimed integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  player uuid := auth.uid();
  next_invite smallint;
  balance bigint;
begin
  if player is null then raise exception 'Authentication required'; end if;
  perform 1 from public.player_wallets where user_id = player for update;
  if not found then raise exception 'Wallet missing'; end if;
  select coalesce(max(c.invite_number), 0) + 1
  into next_invite
  from public.invite_reward_claims c
  where c.user_id = player;
  if next_invite > 5 then raise exception 'Invite reward limit reached'; end if;

  insert into public.invite_reward_claims (user_id, invite_number)
  values (player, next_invite);
  update public.player_wallets
  set coins = coins + 50, updated_at = now()
  where user_id = player
  returning coins into balance;
  if balance is null then raise exception 'Wallet missing'; end if;
  insert into public.coin_ledger (user_id, delta, balance_after, reason, reference)
  values (player, 50, balance, 'friend invite', 'invite:' || next_invite::text);
  return query select balance, next_invite::integer;
end;
$$;
revoke all on function public.claim_invite_coin_reward() from public;
grant execute on function public.claim_invite_coin_reward() to authenticated;

create or replace function public.complete_coin_purchase(
  target_order uuid,
  checkout_id text,
  stripe_event text
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  order_row public.coin_payment_orders%rowtype;
  pack_coins integer;
  new_balance bigint;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required'; end if;

  select * into order_row
  from public.coin_payment_orders
  where id = target_order
  for update;
  if not found then raise exception 'Payment order not found'; end if;
  if order_row.checkout_session_id <> checkout_id then raise exception 'Checkout session mismatch'; end if;
  if order_row.status = 'paid' then
    select w.coins into new_balance from public.player_wallets w where w.user_id = order_row.user_id;
    return new_balance;
  end if;
  if order_row.status <> 'pending' then raise exception 'Payment order is not pending'; end if;

  select p.coins into pack_coins from public.coin_packs p where p.pack_id = order_row.pack_id and p.enabled;
  if pack_coins is null then raise exception 'Coin pack is unavailable'; end if;

  insert into public.player_wallets (user_id, coins)
  values (order_row.user_id, 50)
  on conflict (user_id) do nothing;
  update public.player_wallets
  set coins = coins + pack_coins, updated_at = now()
  where user_id = order_row.user_id
  returning coins into new_balance;

  insert into public.coin_ledger (user_id, delta, balance_after, reason, reference)
  values (order_row.user_id, pack_coins, new_balance, 'paid coin pack', 'stripe:' || stripe_event)
  on conflict (user_id, reference) do nothing;

  update public.coin_payment_orders
  set status = 'paid', stripe_event_id = stripe_event, paid_at = now()
  where id = target_order;
  return new_balance;
end;
$$;
revoke all on function public.complete_coin_purchase(uuid, text, text) from public, anon, authenticated;
grant execute on function public.complete_coin_purchase(uuid, text, text) to service_role;

create or replace function public.complete_rewarded_ad(
  target_session uuid,
  callback_id text,
  reward_coins integer default 10
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  ad_row public.rewarded_ad_sessions%rowtype;
  new_balance bigint;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required'; end if;
  if reward_coins <> 10 then raise exception 'Unexpected reward amount'; end if;

  select * into ad_row from public.rewarded_ad_sessions where id = target_session for update;
  if not found then raise exception 'Ad session not found'; end if;
  if ad_row.status = 'granted' then
    select w.coins into new_balance from public.player_wallets w where w.user_id = ad_row.user_id;
    return new_balance;
  end if;
  if ad_row.status <> 'pending' or ad_row.expires_at < now() then raise exception 'Ad session expired'; end if;

  update public.player_wallets
  set coins = coins + reward_coins, updated_at = now()
  where user_id = ad_row.user_id
  returning coins into new_balance;
  if new_balance is null then raise exception 'Wallet missing'; end if;

  insert into public.coin_ledger (user_id, delta, balance_after, reason, reference)
  values (ad_row.user_id, reward_coins, new_balance, 'verified rewarded ad', 'gam:' || callback_id)
  on conflict (user_id, reference) do nothing;

  update public.rewarded_ad_sessions
  set status = 'granted', callback_transaction_id = callback_id, granted_at = now()
  where id = target_session;
  return new_balance;
end;
$$;
revoke all on function public.complete_rewarded_ad(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.complete_rewarded_ad(uuid, text, integer) to service_role;

create index if not exists coin_ledger_user_created_idx on public.coin_ledger (user_id, created_at desc);
create index if not exists payment_orders_user_created_idx on public.coin_payment_orders (user_id, created_at desc);
