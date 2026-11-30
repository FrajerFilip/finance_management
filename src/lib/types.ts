export type AccountType = "checking" | "cash" | "savings" | "credit_card";
export type CategoryType = "expense" | "income";
export type TransactionType = "expense" | "income" | "transfer";
export type RecurringFrequency = "daily" | "weekly" | "monthly" | "yearly";

export interface Profile {
  id: string;
  currency: string;
  monthly_income: number | null;
  monthly_budget: number | null;
  onboarded_at: string | null;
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
