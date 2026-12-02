import type { Account, AccountType, AccountWithBalance, Budget, Category, CategoryRule, CategoryType, Debt, DebtDirection, DebtPayment, DebtWithPaid, ExchangeRate, Goal, GoalDeposit, GoalWithSaved, Profile, ProfileSettings, Recurring, RecurringFrequency, SplitEntry, SplitGroup, SplitMember, Transaction, TransactionType } from "../types";
import type { ImportedRow } from "../domain/csv";

/**
 * Společné rozhraní úložiště. Implementace:
 *  - LocalRepo  – data v prohlížeči (IndexedDB), výchozí, bez serveru
 *  - CloudRepo  – Supabase (zapne se doplněním klíčů do .env)
 * UI pracuje jen s tímto rozhraním, takže mezi režimy nejde žádný rozdíl.
 */
export interface Repo {
  readonly kind: "local" | "cloud";
  subscribe(cb: () => void): () => void;

  getProfile(): Promise<Profile>;
  completeOnboarding(v: OnboardingInput): Promise<void>;
  updateProfile(patch: Partial<Pick<Profile, "currency" | "monthly_income" | "monthly_budget">>): Promise<void>;

  listAccounts(opts?: { includeArchived?: boolean }): Promise<AccountWithBalance[]>;
  saveAccount(id: string | null, data: AccountInput): Promise<void>;
  setAccountArchived(id: string, archived: boolean): Promise<void>;

  listCategories(): Promise<Category[]>;
  saveCategory(id: string | null, data: CategoryInput): Promise<void>;
  setCategoryArchived(id: string, archived: boolean): Promise<void>;

  queryTransactions(f: TxFilter): Promise<Transaction[]>;
  getTransaction(id: string): Promise<Transaction | null>;
  saveTransaction(id: string | null, data: TxInput, repeat: RecurringFrequency | "none", today: string): Promise<void>;
  deleteTransaction(id: string): Promise<void>;

  listRecurring(): Promise<Recurring[]>;
  setRecurringActive(id: string, active: boolean, today: string): Promise<void>;
  deleteRecurring(id: string): Promise<void>;
  /** Zapíše splatné výskyty opakovaných transakcí do `today` včetně. */
  materializeRecurring(today: string): Promise<number>;

  importTransactions(accountId: string, rows: ImportRow[]): Promise<{ inserted: number; skipped: number }>;

  // ---------- Fáze 2 ----------
  listBudgets(): Promise<Budget[]>;
  /** Nastaví měsíční limit kategorie; `null` limit zruší. */
  setBudget(categoryId: string, limit: number | null): Promise<void>;

  listGoals(): Promise<GoalWithSaved[]>;
  saveGoal(id: string | null, data: GoalInput): Promise<string>;
  deleteGoal(id: string): Promise<void>;
  listGoalDeposits(goalId: string): Promise<GoalDeposit[]>;
  addGoalDeposit(goalId: string, amount: number, date: string, note: string): Promise<void>;
  deleteGoalDeposit(id: string): Promise<void>;

  listRules(): Promise<CategoryRule[]>;
  saveRule(id: string | null, data: RuleInput): Promise<void>;
  deleteRule(id: string): Promise<void>;
  /** Doplní kategorii nezařazeným transakcím podle pravidel. Vrací počet změněných. */
  applyRules(): Promise<number>;

  // ---------- Fáze 3 ----------
  updateSettings(patch: Partial<ProfileSettings>): Promise<void>;

  listDebts(): Promise<DebtWithPaid[]>;
  saveDebt(id: string | null, data: DebtInput): Promise<string>;
  setDebtClosed(id: string, closed: boolean): Promise<void>;
  deleteDebt(id: string): Promise<void>;
  listDebtPayments(debtId: string): Promise<DebtPayment[]>;
  addDebtPayment(debtId: string, amount: number, date: string, note: string): Promise<void>;
  deleteDebtPayment(id: string): Promise<void>;

  listSplitGroups(): Promise<SplitGroup[]>;
  saveSplitGroup(id: string | null, data: SplitGroupInput): Promise<string>;
  deleteSplitGroup(id: string): Promise<void>;
  listSplitEntries(groupId: string): Promise<SplitEntry[]>;
  addSplitEntry(data: SplitEntryInput): Promise<void>;
  deleteSplitEntry(id: string): Promise<void>;

  listRates(): Promise<ExchangeRate[]>;
  /** Uloží kurz měny (CZK za 1 jednotku); jeden aktuální kurz na měnu. */
  setRates(rates: ExchangeRate[]): Promise<void>;

  exportBackup(): Promise<Backup>;
  /** Obnoví zálohu. Lokálně nahradí vše; v cloudu jen do prázdného účtu. */
  restoreBackup(b: Backup): Promise<void>;
  deleteAll(): Promise<void>;
}

export interface OnboardingInput {
  currency: string;
  account_name: string;
  account_type: AccountType;
  initial_balance: number;
  monthly_income: number | null;
  monthly_budget: number | null;
}

export interface AccountInput {
  name: string;
  type: AccountType;
  initial_balance: number;
  color: string;
  currency?: string;
}

export interface CategoryInput {
  name: string;
  type: CategoryType;
  parent_id: string | null;
  icon: string;
  color: string;
}

export interface TxInput {
  type: TransactionType;
  amount: number;
  account_id: string;
  transfer_account_id: string | null;
  category_id: string | null;
  date: string;
  note: string;
  business?: boolean;
  tags?: string[];
  transfer_amount?: number | null;
}

export type ImportRow = ImportedRow & { category_id?: string | null };

export interface DebtInput {
  direction: DebtDirection;
  person: string;
  title: string;
  amount: number;
  currency: string;
  date: string;
  due_date: string | null;
}

export interface SplitGroupInput {
  name: string;
  members: SplitMember[];
  currency: string;
  archived?: boolean;
}

export interface SplitEntryInput {
  group_id: string;
  kind: "expense" | "settlement";
  title: string;
  amount: number;
  date: string;
  paid_by: string;
  shares: { member_id: string; amount: number }[];
}

export interface GoalInput {
  name: string;
  target_amount: number;
  deadline: string | null;
  icon: string;
  color: string;
  archived?: boolean;
}

export interface RuleInput {
  match_text: string;
  category_id: string;
}

export interface TxFilter {
  from?: string;
  to?: string;
  type?: TransactionType;
  accountId?: string;
  categoryIds?: string[];
  min?: number;
  max?: number;
  q?: string;
  limit?: number;
  /** Fáze 3: jen firemní (true) / jen osobní (false) */
  business?: boolean;
  tag?: string;
}

export const BACKUP_VERSION = 3;

export interface Backup {
  app: "finance";
  version: number;
  exported_at: string;
  profile: Omit<Profile, "id">;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  recurring: Recurring[];
  // od verze 2 (Fáze 2) – ve starších zálohách chybí
  budgets?: Budget[];
  goals?: Goal[];
  goal_deposits?: GoalDeposit[];
  rules?: CategoryRule[];
  // od verze 3 (Fáze 3)
  debts?: Debt[];
  debt_payments?: DebtPayment[];
  split_groups?: SplitGroup[];
  split_entries?: SplitEntry[];
  rates?: ExchangeRate[];
}

export function isBackup(x: unknown): x is Backup {
  const b = x as Backup;
  return !!b && b.app === "finance" && typeof b.version === "number" && Array.isArray(b.accounts) && Array.isArray(b.categories) && Array.isArray(b.transactions) && Array.isArray(b.recurring);
}

/** Filtrování v paměti (lokální režim) – stejná sémantika jako dotaz do Supabase. */
export function matchesFilter(t: Transaction, f: TxFilter): boolean {
  if (f.from && t.date < f.from) return false;
  if (f.to && t.date > f.to) return false;
  if (f.type && t.type !== f.type) return false;
  if (f.accountId && t.account_id !== f.accountId && t.transfer_account_id !== f.accountId) return false;
  if (f.categoryIds && (!t.category_id || !f.categoryIds.includes(t.category_id))) return false;
  if (f.min != null && t.amount < f.min) return false;
  if (f.max != null && t.amount > f.max) return false;
  if (f.q && !t.note.toLocaleLowerCase("cs").includes(f.q.toLocaleLowerCase("cs"))) return false;
  if (f.business !== undefined && !!t.business !== f.business) return false;
  if (f.tag && !(t.tags ?? []).includes(f.tag)) return false;
  return true;
}

export function compareTx(a: Transaction, b: Transaction): number {
  return a.date < b.date ? 1 : a.date > b.date ? -1 : a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0;
}

export function uuid(): string {
  return crypto.randomUUID();
}
