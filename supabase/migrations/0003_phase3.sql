-- =====================================================================
-- Finance – Fáze 3: dluhy a půjčky, dělení útrat, režim podnikání,
-- více měn (kurzy), nastavení profilu. Spusť po 0002. Lze spustit opakovaně.
-- =====================================================================

-- ---------- Profil: nastavení (režim podnikání, gamifikace) ----------
alter table public.profiles add column if not exists settings jsonb not null default '{}'::jsonb;

-- ---------- Transakce: podnikání, štítky, převod mezi měnami ----------
alter table public.transactions add column if not exists business boolean not null default false;
alter table public.transactions add column if not exists tags text[] not null default '{}';
alter table public.transactions add column if not exists transfer_amount bigint check (transfer_amount is null or transfer_amount > 0);
alter table public.recurring add column if not exists business boolean not null default false;
alter table public.recurring add column if not exists tags text[] not null default '{}';
alter table public.recurring add column if not exists transfer_amount bigint check (transfer_amount is null or transfer_amount > 0);
create index if not exists transactions_tags_idx on public.transactions using gin (tags);

-- Zůstatky: příchozí převod mezi měnami připisuje transfer_amount.
create or replace view public.account_balances
with (security_invoker = true) as
select
  a.id as account_id,
  a.initial_balance
    + coalesce(sum(case
        when t.type = 'income'   and t.account_id = a.id then t.amount
        when t.type = 'expense'  and t.account_id = a.id then -t.amount
        when t.type = 'transfer' and t.account_id = a.id then -t.amount
        when t.type = 'transfer' and t.transfer_account_id = a.id then coalesce(t.transfer_amount, t.amount)
        else 0 end), 0) as balance
from public.accounts a
left join public.transactions t
  on t.account_id = a.id or t.transfer_account_id = a.id
group by a.id;

-- ---------- Dluhy a půjčky ----------
create table if not exists public.debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  direction text not null check (direction in ('owed_to_me', 'i_owe')),
  person text not null check (char_length(person) between 1 and 60),
  title text not null default '' check (char_length(title) <= 120),
  amount bigint not null check (amount > 0),
  currency text not null default 'CZK',
  date date not null,
  due_date date,
  closed boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists debts_user_idx on public.debts (user_id);

create table if not exists public.debt_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  debt_id uuid not null references public.debts (id) on delete cascade,
  amount bigint not null check (amount > 0),
  date date not null,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists debt_payments_debt_idx on public.debt_payments (debt_id);

create or replace view public.debt_totals
with (security_invoker = true) as
select d.id as debt_id, coalesce(sum(p.amount), 0) as paid
from public.debts d
left join public.debt_payments p on p.debt_id = d.id
group by d.id;

-- ---------- Dělení útrat ----------
create table if not exists public.split_groups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  members jsonb not null default '[]'::jsonb, -- [{id, name}] bez uživatele ("me")
  currency text not null default 'CZK',
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists split_groups_user_idx on public.split_groups (user_id);

create table if not exists public.split_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  group_id uuid not null references public.split_groups (id) on delete cascade,
  kind text not null check (kind in ('expense', 'settlement')),
  title text not null default '' check (char_length(title) <= 120),
  amount bigint not null check (amount > 0),
  date date not null,
  paid_by text not null,
  shares jsonb not null, -- [{member_id, amount}]
  created_at timestamptz not null default now()
);
create index if not exists split_entries_group_idx on public.split_entries (group_id);

-- ---------- Kurzy měn (CZK za 1 jednotku) ----------
create table if not exists public.exchange_rates (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  rate numeric(18, 6) not null check (rate > 0),
  date date not null,
  source text not null default 'manual' check (source in ('manual', 'cnb')),
  primary key (user_id, currency)
);

-- ---------- RLS ----------
alter table public.debts enable row level security;
alter table public.debt_payments enable row level security;
alter table public.split_groups enable row level security;
alter table public.split_entries enable row level security;
alter table public.exchange_rates enable row level security;

drop policy if exists "own debts" on public.debts;
create policy "own debts" on public.debts for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own debt payments" on public.debt_payments;
create policy "own debt payments" on public.debt_payments for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.debts d where d.id = debt_id and d.user_id = auth.uid()));

drop policy if exists "own split groups" on public.split_groups;
create policy "own split groups" on public.split_groups for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own split entries" on public.split_entries;
create policy "own split entries" on public.split_entries for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.split_groups g where g.id = group_id and g.user_id = auth.uid()));

drop policy if exists "own rates" on public.exchange_rates;
create policy "own rates" on public.exchange_rates for all using (user_id = auth.uid()) with check (user_id = auth.uid());
