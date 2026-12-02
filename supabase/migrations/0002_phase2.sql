-- =====================================================================
-- Finance – Fáze 2: rozpočty, spořicí cíle, pravidla kategorizace
-- Spusť v Supabase SQL Editoru po 0001_init.sql. Lze spustit opakovaně.
-- =====================================================================

-- ---------- Rozpočty (měsíční limit hlavní výdajové kategorie) ----------
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  limit_amount bigint not null check (limit_amount > 0),
  created_at timestamptz not null default now(),
  unique (user_id, category_id)
);

-- ---------- Spořicí cíle ----------
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  target_amount bigint not null check (target_amount > 0),
  deadline date,
  icon text not null default 'target',
  color text not null default '#1f5c4a',
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists goals_user_idx on public.goals (user_id);

create table if not exists public.goal_deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid not null references public.goals (id) on delete cascade,
  amount bigint not null check (amount <> 0), -- záporná částka = výběr
  date date not null,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists goal_deposits_goal_idx on public.goal_deposits (goal_id);

-- ---------- Pravidla automatické kategorizace ----------
create table if not exists public.category_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  match_text text not null check (char_length(match_text) between 1 and 60),
  category_id uuid not null references public.categories (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists category_rules_user_idx on public.category_rules (user_id);

-- ---------- RLS ----------
alter table public.budgets enable row level security;
alter table public.goals enable row level security;
alter table public.goal_deposits enable row level security;
alter table public.category_rules enable row level security;

drop policy if exists "own budgets" on public.budgets;
create policy "own budgets" on public.budgets
  for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.categories c where c.id = category_id and c.user_id = auth.uid()));

drop policy if exists "own goals" on public.goals;
create policy "own goals" on public.goals
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own goal deposits" on public.goal_deposits;
create policy "own goal deposits" on public.goal_deposits
  for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.goals g where g.id = goal_id and g.user_id = auth.uid()));

drop policy if exists "own rules" on public.category_rules;
create policy "own rules" on public.category_rules
  for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.categories c where c.id = category_id and c.user_id = auth.uid()));

-- Uspořeno na cílech (součet vkladů), respektuje RLS volajícího.
create or replace view public.goal_totals
with (security_invoker = true) as
select g.id as goal_id, coalesce(sum(d.amount), 0) as saved
from public.goals g
left join public.goal_deposits d on d.goal_id = g.id
group by g.id;
