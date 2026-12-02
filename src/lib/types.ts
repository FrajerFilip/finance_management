export type AccountType = "checking" | "cash" | "savings" | "credit_card";
export type CategoryType = "expense" | "income";
export type TransactionType = "expense" | "income" | "transfer";
export type RecurringFrequency = "daily" | "weekly" | "monthly" | "yearly";

export interface ProfileSettings {
  /** Fáze 3: režim podnikání (OSVČ) – firemní transakce, štítky, daňový přehled */
  business_mode?: boolean;
  /** Fáze 3: kategorie „zbytečných útrat“ pro série dní (gamifikace) */
  wasteful_category_ids?: string[];
}

export interface Profile {
  id: string;
  currency: string;
  monthly_income: number | null;
  monthly_budget: number | null;
  onboarded_at: string | null;
  settings?: ProfileSettings;
}

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  initial_balance: number;
  currency: string;
  color: string;
  archived: boolean;
  sort_order: number;
}

export interface AccountWithBalance extends Account {
  balance: number;
}

export interface Category {
  id: string;
  parent_id: string | null;
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
  archived: boolean;
}

export interface Transaction {
  id: string;
  account_id: string;
  transfer_account_id: string | null;
  category_id: string | null;
  type: TransactionType;
  amount: number;
  date: string;
  note: string;
  recurring_id: string | null;
  created_at: string;
  /** Fáze 3: firemní transakce (režim podnikání) */
  business?: boolean;
  /** Fáze 3: štítky (např. pro OSVČ) */
  tags?: string[];
  /** Fáze 3: u převodu mezi účty v různých měnách částka připsaná na cílový účet (v jeho měně) */
  transfer_amount?: number | null;
}

export interface Recurring {
  id: string;
  type: TransactionType;
  amount: number;
  account_id: string;
  transfer_account_id: string | null;
  category_id: string | null;
  note: string;
  frequency: RecurringFrequency;
  interval_count: number;
  start_date: string;
  next_date: string;
  end_date: string | null;
  active: boolean;
  business?: boolean;
  tags?: string[];
  transfer_amount?: number | null;
}

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  checking: "Běžný účet",
  cash: "Hotovost",
  savings: "Spořicí účet",
  credit_card: "Kreditní karta",
};

export const TX_TYPE_LABELS: Record<TransactionType, string> = {
  expense: "Výdaj",
  income: "Příjem",
  transfer: "Převod",
};

// ---------- Fáze 2 ----------

/** Měsíční limit pro hlavní výdajovou kategorii (platí pro každý měsíc). */
export interface Budget {
  id: string;
  category_id: string;
  limit_amount: number;
}

export interface Goal {
  id: string;
  name: string;
  target_amount: number;
  deadline: string | null;
  icon: string;
  color: string;
  archived: boolean;
  created_at: string;
}

export interface GoalWithSaved extends Goal {
  saved: number;
}

/** Vklad na cíl (kladný) nebo výběr (záporný). */
export interface GoalDeposit {
  id: string;
  goal_id: string;
  amount: number;
  date: string;
  note: string;
  created_at: string;
}

export interface CategoryRule {
  id: string;
  match_text: string;
  category_id: string;
  created_at: string;
}

// ---------- Fáze 3 ----------

export type DebtDirection = "owed_to_me" | "i_owe";

/** Dluh nebo půjčka: kdo dluží uživateli (owed_to_me) a komu dluží on (i_owe). */
export interface Debt {
  id: string;
  direction: DebtDirection;
  person: string;
  title: string;
  amount: number;
  currency: string;
  date: string;
  due_date: string | null;
  closed: boolean;
  created_at: string;
}

export interface DebtWithPaid extends Debt {
  paid: number;
}

export interface DebtPayment {
  id: string;
  debt_id: string;
  amount: number;
  date: string;
  note: string;
  created_at: string;
}

export interface SplitMember {
  id: string;
  name: string;
}

export interface SplitGroup {
  id: string;
  name: string;
  /** Ostatní členové; uživatel aplikace je vždy člen s id "me". */
  members: SplitMember[];
  currency: string;
  archived: boolean;
  created_at: string;
}

export interface SplitEntry {
  id: string;
  group_id: string;
  kind: "expense" | "settlement";
  title: string;
  amount: number;
  date: string;
  paid_by: string;
  shares: { member_id: string; amount: number }[];
  created_at: string;
}

/** Kurz: kolik CZK stojí 1 jednotka měny (jako kurzovní lístek ČNB). */
export interface ExchangeRate {
  currency: string;
  rate: number;
  date: string;
  source: "manual" | "cnb";
}

export const DEBT_DIRECTION_LABELS: Record<DebtDirection, string> = {
  owed_to_me: "Dluží mně",
  i_owe: "Dlužím já",
};
