-- =====================================================================
-- Finance – Fáze 1 (MVP)
-- Spusť v Supabase: SQL Editor → New query → vlož celý soubor → Run.
-- Všechny částky jsou celá čísla v haléřích (bigint), vždy kladná.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Typy ----------
do $$ begin
  create type account_type as enum ('checking', 'cash', 'savings', 'credit_card');
exception when duplicate_object then null; end $$;
do $$ begin
  create type category_type as enum ('expense', 'income');
exception when duplicate_object then null; end $$;
do $$ begin
  create type transaction_type as enum ('expense', 'income', 'transfer');
exception when duplicate_object then null; end $$;
do $$ begin
  create type recurring_frequency as enum ('daily', 'weekly', 'monthly', 'yearly');
exception when duplicate_object then null; end $$;

-- ---------- Profil ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  currency text not null default 'CZK',
  monthly_income bigint check (monthly_income >= 0),
  monthly_budget bigint check (monthly_budget >= 0),
  onboarded_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------- Účty ----------
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  household_id uuid, -- Fáze 3: sdílená domácnost
  name text not null check (char_length(name) between 1 and 60),
  type account_type not null default 'checking',
  initial_balance bigint not null default 0, -- může být záporný (kreditka)
  currency text not null default 'CZK',
  color text not null default '#2563eb',
  archived boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists accounts_user_idx on public.accounts (user_id);

-- ---------- Kategorie ----------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  parent_id uuid references public.categories (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  type category_type not null,
  icon text not null default 'package',
  color text not null default '#8f8c85',
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists categories_user_idx on public.categories (user_id);

-- ---------- Opakované transakce ----------
create table if not exists public.recurring (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type transaction_type not null,
  amount bigint not null check (amount > 0),
  account_id uuid not null references public.accounts (id) on delete cascade,
  transfer_account_id uuid references public.accounts (id) on delete cascade,
  category_id uuid references public.categories (id) on delete set null,
  note text not null default '',
  frequency recurring_frequency not null,
  interval_count int not null default 1 check (interval_count between 1 and 365),
  start_date date not null,
  next_date date not null,
  end_date date,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check ((type = 'transfer') = (transfer_account_id is not null)),
  check (transfer_account_id is null or transfer_account_id <> account_id)
);
create index if not exists recurring_user_idx on public.recurring (user_id, active, next_date);

-- ---------- Transakce ----------
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  household_id uuid, -- Fáze 3
  account_id uuid not null references public.accounts (id) on delete cascade,
  transfer_account_id uuid references public.accounts (id) on delete cascade,
  category_id uuid references public.categories (id) on delete set null,
  type transaction_type not null,
  amount bigint not null check (amount > 0),
  date date not null,
  note text not null default '',
  recurring_id uuid references public.recurring (id) on delete set null,
  import_hash text,
  created_at timestamptz not null default now(),
  -- převod má cílový účet a nemá kategorii; výdaj/příjem cílový účet nemá
  check ((type = 'transfer') = (transfer_account_id is not null)),
  check (type <> 'transfer' or category_id is null),
  check (transfer_account_id is null or transfer_account_id <> account_id)
);
create index if not exists transactions_user_date_idx on public.transactions (user_id, date desc);
create index if not exists transactions_account_idx on public.transactions (account_id);
-- Úplné (ne částečné) unikátní indexy, aby fungoval upsert ON CONFLICT; NULL se neporovnává.
create unique index if not exists transactions_recurring_once on public.transactions (recurring_id, date);
create unique index if not exists transactions_import_once on public.transactions (user_id, import_hash);

-- ---------- Zůstatky účtů ----------
create or replace view public.account_balances
with (security_invoker = true) as
select
  a.id as account_id,
  a.initial_balance
    + coalesce(sum(case
        when t.type = 'income'   and t.account_id = a.id then t.amount
        when t.type = 'expense'  and t.account_id = a.id then -t.amount
        when t.type = 'transfer' and t.account_id = a.id then -t.amount
        when t.type = 'transfer' and t.transfer_account_id = a.id then t.amount
        else 0 end), 0) as balance
from public.accounts a
left join public.transactions t
  on t.account_id = a.id or t.transfer_account_id = a.id
group by a.id;

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.accounts enable row level security;
alter table public.categories enable row level security;
alter table public.recurring enable row level security;
alter table public.transactions enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "own accounts" on public.accounts;
create policy "own accounts" on public.accounts
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own categories" on public.categories;
create policy "own categories" on public.categories
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Cizí klíče na účty/kategorie musí ukazovat na vlastní záznamy uživatele.
drop policy if exists "own recurring" on public.recurring;
create policy "own recurring" on public.recurring
  for all using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.accounts a where a.id = account_id and a.user_id = auth.uid())
    and (transfer_account_id is null or exists (select 1 from public.accounts a where a.id = transfer_account_id and a.user_id = auth.uid()))
    and (category_id is null or exists (select 1 from public.categories c where c.id = category_id and c.user_id = auth.uid()))
  );

drop policy if exists "own transactions" on public.transactions;
create policy "own transactions" on public.transactions
  for all using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.accounts a where a.id = account_id and a.user_id = auth.uid())
    and (transfer_account_id is null or exists (select 1 from public.accounts a where a.id = transfer_account_id and a.user_id = auth.uid()))
    and (category_id is null or exists (select 1 from public.categories c where c.id = category_id and c.user_id = auth.uid()))
  );

-- ---------- Nový uživatel: profil + výchozí kategorie ----------
create or replace function public.seed_default_categories(uid uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  parent uuid;
begin
  insert into categories (user_id, name, type, icon, color) values (uid, 'Jídlo', 'expense', 'utensils', '#c0693f') returning id into parent;
  insert into categories (user_id, parent_id, name, type, icon, color) values
    (uid, parent, 'Nákupy', 'expense', 'cart', '#c0693f'),
    (uid, parent, 'Restaurace', 'expense', 'restaurant', '#c0693f'),
    (uid, parent, 'Rozvoz', 'expense', 'delivery', '#c0693f');
  insert into categories (user_id, name, type, icon, color) values (uid, 'Bydlení', 'expense', 'home', '#5a6ea3') returning id into parent;
  insert into categories (user_id, parent_id, name, type, icon, color) values
    (uid, parent, 'Nájem', 'expense', 'key', '#5a6ea3'),
    (uid, parent, 'Energie', 'expense', 'energy', '#5a6ea3');
  insert into categories (user_id, name, type, icon, color) values (uid, 'Doprava', 'expense', 'bus', '#3b8687') returning id into parent;
  insert into categories (user_id, parent_id, name, type, icon, color) values
    (uid, parent, 'MHD', 'expense', 'train', '#3b8687'),
    (uid, parent, 'Auto', 'expense', 'car', '#3b8687');
  insert into categories (user_id, name, type, icon, color) values
    (uid, 'Zábava', 'expense', 'ticket', '#a9587a'),
    (uid, 'Předplatné', 'expense', 'tv', '#7766a3'),
    (uid, 'Zdraví', 'expense', 'health', '#4d875a'),
    (uid, 'Oblečení', 'expense', 'shirt', '#837650'),
    (uid, 'Vzdělání', 'expense', 'book', '#ab8630'),
    (uid, 'Dárky', 'expense', 'gift', '#a8463c'),
    (uid, 'Ostatní', 'expense', 'package', '#8f8c85'),
    (uid, 'Výplata', 'income', 'briefcase', '#2b7350'),
    (uid, 'Brigáda', 'income', 'wrench', '#4d875a'),
    (uid, 'Podnikání', 'income', 'trending', '#3b6b4f'),
    (uid, 'Ostatní', 'income', 'coins', '#7aa58a');
end $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id) values (new.id) on conflict do nothing;
  perform seed_default_categories(new.id);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

revoke execute on function public.seed_default_categories(uuid) from public, anon, authenticated;

-- ---------- GDPR: smazání účtu a všech dat ----------
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  delete from auth.users where id = auth.uid(); -- kaskádně smaže všechna data
end $$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
