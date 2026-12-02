-- =====================================================================
-- Finance – Fáze 3: sdílená domácnost
-- Domácnost patří vlastníkovi; pozvaní členové pracují s jeho daty
-- („společný prostor“). Člen může být jen v jedné domácnosti; jeho vlastní
-- data zůstávají uložená, ale po dobu členství je nevidí.
-- Spusť po 0003. Lze spustit opakovaně.
-- =====================================================================

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users (id) on delete cascade,
  name text not null default 'Domácnost' check (char_length(name) between 1 and 60),
  invite_code text unique,
  created_at timestamptz not null default now()
);

create table if not exists public.household_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  joined_at timestamptz not null default now()
);

alter table public.households enable row level security;
alter table public.household_members enable row level security;
-- Přímý přístup k tabulkám domácnosti není potřeba – vše jde přes funkce níže.
drop policy if exists "no direct access" on public.households;
drop policy if exists "no direct access" on public.household_members;

-- Aktuální prostor uživatele: vlastník domácnosti, ve které je členem, jinak on sám.
create or replace function public.current_space()
returns uuid language sql stable security definer set search_path = public as $$
  select coalesce(
    (select h.owner_id from household_members m join households h on h.id = m.household_id where m.user_id = auth.uid()),
    auth.uid()
  )
$$;
grant execute on function public.current_space() to authenticated;

-- ---------- RLS: všude „aktuální prostor“ místo „já“ ----------
do $$
declare
  t text;
begin
  foreach t in array array['accounts','categories','recurring','transactions','budgets','goals','goal_deposits','category_rules','debts','debt_payments','split_groups','split_entries','exchange_rates'] loop
    execute format('alter table public.%I alter column user_id set default public.current_space()', t);
  end loop;
end $$;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all using (id = auth.uid() or id = (select public.current_space()))
  with check (id = auth.uid() or id = (select public.current_space()));

drop policy if exists "own accounts" on public.accounts;
create policy "own accounts" on public.accounts
  for all using (user_id = (select public.current_space())) with check (user_id = (select public.current_space()));

drop policy if exists "own categories" on public.categories;
create policy "own categories" on public.categories
  for all using (user_id = (select public.current_space())) with check (user_id = (select public.current_space()));

drop policy if exists "own recurring" on public.recurring;
create policy "own recurring" on public.recurring
  for all using (user_id = (select public.current_space()))
  with check (
    user_id = (select public.current_space())
    and exists (select 1 from public.accounts a where a.id = account_id and a.user_id = (select public.current_space()))
    and (transfer_account_id is null or exists (select 1 from public.accounts a where a.id = transfer_account_id and a.user_id = (select public.current_space())))
    and (category_id is null or exists (select 1 from public.categories c where c.id = category_id and c.user_id = (select public.current_space())))
  );

drop policy if exists "own transactions" on public.transactions;
create policy "own transactions" on public.transactions
  for all using (user_id = (select public.current_space()))
  with check (
    user_id = (select public.current_space())
    and exists (select 1 from public.accounts a where a.id = account_id and a.user_id = (select public.current_space()))
    and (transfer_account_id is null or exists (select 1 from public.accounts a where a.id = transfer_account_id and a.user_id = (select public.current_space())))
    and (category_id is null or exists (select 1 from public.categories c where c.id = category_id and c.user_id = (select public.current_space())))
  );

drop policy if exists "own budgets" on public.budgets;
create policy "own budgets" on public.budgets
  for all using (user_id = (select public.current_space()))
  with check (user_id = (select public.current_space()) and exists (select 1 from public.categories c where c.id = category_id and c.user_id = (select public.current_space())));

drop policy if exists "own goals" on public.goals;
create policy "own goals" on public.goals
  for all using (user_id = (select public.current_space())) with check (user_id = (select public.current_space()));

drop policy if exists "own goal deposits" on public.goal_deposits;
create policy "own goal deposits" on public.goal_deposits
  for all using (user_id = (select public.current_space()))
  with check (user_id = (select public.current_space()) and exists (select 1 from public.goals g where g.id = goal_id and g.user_id = (select public.current_space())));

drop policy if exists "own rules" on public.category_rules;
create policy "own rules" on public.category_rules
  for all using (user_id = (select public.current_space()))
  with check (user_id = (select public.current_space()) and exists (select 1 from public.categories c where c.id = category_id and c.user_id = (select public.current_space())));

drop policy if exists "own debts" on public.debts;
create policy "own debts" on public.debts
  for all using (user_id = (select public.current_space())) with check (user_id = (select public.current_space()));

drop policy if exists "own debt payments" on public.debt_payments;
create policy "own debt payments" on public.debt_payments
  for all using (user_id = (select public.current_space()))
  with check (user_id = (select public.current_space()) and exists (select 1 from public.debts d where d.id = debt_id and d.user_id = (select public.current_space())));

drop policy if exists "own split groups" on public.split_groups;
create policy "own split groups" on public.split_groups
  for all using (user_id = (select public.current_space())) with check (user_id = (select public.current_space()));

drop policy if exists "own split entries" on public.split_entries;
create policy "own split entries" on public.split_entries
  for all using (user_id = (select public.current_space()))
  with check (user_id = (select public.current_space()) and exists (select 1 from public.split_groups g where g.id = group_id and g.user_id = (select public.current_space())));

drop policy if exists "own rates" on public.exchange_rates;
create policy "own rates" on public.exchange_rates
  for all using (user_id = (select public.current_space())) with check (user_id = (select public.current_space()));

-- ---------- Funkce pro správu domácnosti ----------
create or replace function public.household_code()
returns text language sql volatile as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
  from generate_series(1, 8)
$$;

/** Stav domácnosti volajícího (null, když v žádné není). */
create or replace function public.household_info()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  h households;
begin
  select * into h from households where owner_id = auth.uid();
  if not found then
    select hh.* into h from households hh join household_members m on m.household_id = hh.id where m.user_id = auth.uid();
  end if;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'id', h.id,
    'name', h.name,
    'role', case when h.owner_id = auth.uid() then 'owner' else 'member' end,
    'invite_code', case when h.owner_id = auth.uid() then h.invite_code end,
    'members', (
      select jsonb_agg(jsonb_build_object('user_id', u.id, 'email', u.email, 'owner', u.id = h.owner_id) order by u.id <> h.owner_id, u.email)
      from auth.users u
      where u.id = h.owner_id or u.id in (select user_id from household_members where household_id = h.id)
    )
  );
end $$;

create or replace function public.create_household(p_name text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if exists (select 1 from household_members where user_id = auth.uid()) then
    raise exception 'Už jsi členem jiné domácnosti.';
  end if;
  insert into households (owner_id, name, invite_code)
  values (auth.uid(), coalesce(nullif(trim(p_name), ''), 'Domácnost'), household_code())
  on conflict (owner_id) do update set name = excluded.name;
  return household_info();
end $$;

create or replace function public.regenerate_household_code()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  update households set invite_code = household_code() where owner_id = auth.uid();
  return household_info();
end $$;

create or replace function public.join_household(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  hid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if exists (select 1 from households where owner_id = auth.uid()) then
    raise exception 'Nejdřív zruš svou vlastní domácnost.';
  end if;
  select id into hid from households where invite_code = upper(trim(p_code));
  if hid is null then raise exception 'Neplatný kód pozvánky.'; end if;
  insert into household_members (user_id, household_id) values (auth.uid(), hid)
  on conflict (user_id) do update set household_id = excluded.household_id, joined_at = now();
  return household_info();
end $$;

create or replace function public.leave_household()
returns void language sql security definer set search_path = public as $$
  delete from household_members where user_id = auth.uid();
$$;

create or replace function public.remove_household_member(p_user uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  delete from household_members m using households h
  where m.household_id = h.id and h.owner_id = auth.uid() and m.user_id = p_user;
  return household_info();
end $$;

create or replace function public.delete_household()
returns void language sql security definer set search_path = public as $$
  delete from households where owner_id = auth.uid();
$$;

revoke execute on function public.household_code() from public, anon, authenticated;
do $$
declare
  f text;
begin
  foreach f in array array['household_info()','create_household(text)','regenerate_household_code()','join_household(text)','leave_household()','remove_household_member(uuid)','delete_household()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
