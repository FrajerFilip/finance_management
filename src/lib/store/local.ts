import { accountBalance } from "../domain/balances";
import { importHashes } from "../domain/csv";
import { dueOccurrences, nextOccurrence } from "../domain/recurring";
import type { Account, Budget, Category, CategoryRule, Debt, DebtPayment, ExchangeRate, Goal, GoalDeposit, Profile, Recurring, SplitEntry, SplitGroup, Transaction } from "../types";
import { validShares } from "../domain/split";
import { matchRule } from "../domain/rules";
import { defaultCategories } from "./defaults";
import { BACKUP_VERSION, compareTx, matchesFilter, uuid, type Backup, type Repo, type TxFilter } from "./repo";

interface LocalTransaction extends Transaction {
  import_hash?: string | null;
}

export interface LocalState {
  version: number;
  profile: Profile;
  accounts: Account[];
  categories: Category[];
  transactions: LocalTransaction[];
  recurring: Recurring[];
  budgets: Budget[];
  goals: Goal[];
  goal_deposits: GoalDeposit[];
  rules: CategoryRule[];
  debts: Debt[];
  debt_payments: DebtPayment[];
  split_groups: SplitGroup[];
  split_entries: SplitEntry[];
  rates: ExchangeRate[];
}

const COLLECTIONS = ["budgets", "goals", "goal_deposits", "rules", "debts", "debt_payments", "split_groups", "split_entries", "rates"] as const;

/** Doplní kolekce, které ve starších uložených datech chybí (data z Fáze 1). */
function upgrade(s: Partial<LocalState>): LocalState {
  const out = { ...emptyState(), ...s } as LocalState;
  for (const c of COLLECTIONS) (out[c] as unknown[]) = (s[c] as unknown[] | undefined) ?? [];
  return out;
}

/** Kam se stav ukládá – v prohlížeči IndexedDB, v testech paměť. */
export interface Persistence {
  load(): Promise<LocalState | null>;
  save(state: LocalState): Promise<void>;
}

export function emptyState(): LocalState {
  return {
    version: 1,
    profile: { id: "local", currency: "CZK", monthly_income: null, monthly_budget: null, onboarded_at: null },
    accounts: [],
    categories: defaultCategories(),
    transactions: [],
    recurring: [],
    budgets: [],
    goals: [],
    goal_deposits: [],
    rules: [],
    debts: [],
    debt_payments: [],
    split_groups: [],
    split_entries: [],
    rates: [],
  };
}

const now = () => new Date().toISOString();

/**
 * Úložiště v prohlížeči. Celý stav drží v paměti a po každé změně ho uloží.
 * Pro osobní finance (tisíce transakcí) je to rychlé a jednoduché.
 */
export class LocalRepo implements Repo {
  readonly kind = "local" as const;
  private state: LocalState | null = null;
  private loading: Promise<LocalState> | null = null;
  private listeners = new Set<() => void>();
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private persistence: Persistence) {}

  subscribe(cb: () => void) {
    this.listeners.add(cb);
    return () => void this.listeners.delete(cb);
  }

  private async read(): Promise<LocalState> {
    if (this.state) return this.state;
    this.loading ??= this.persistence.load().then((s) => (this.state = s ? upgrade(s) : emptyState()));
    return this.loading;
  }

  /** Změny se provádějí postupně (fronta), uloží se a upozorní UI. */
  private write<T>(fn: (s: LocalState) => T): Promise<T> {
    const run = this.queue.then(async () => {
      const s = await this.read();
      const draft = structuredClone(s);
      const result = fn(draft);
      await this.persistence.save(draft);
      this.state = draft;
      this.listeners.forEach((l) => l());
      return result;
    });
    this.queue = run.catch(() => {});
    return run;
  }

  // ---------- Profil ----------
  async getProfile() {
    return { ...(await this.read()).profile };
  }

  completeOnboarding(v: Parameters<Repo["completeOnboarding"]>[0]) {
    return this.write((s) => {
      if (s.accounts.length === 0) {
        s.accounts.push({ id: uuid(), name: v.account_name, type: v.account_type, initial_balance: v.initial_balance, currency: v.currency, color: "#1f5c4a", archived: false, sort_order: 0 });
      }
      s.profile = { ...s.profile, currency: v.currency, monthly_income: v.monthly_income, monthly_budget: v.monthly_budget, onboarded_at: now() };
    });
  }

  updateProfile(patch: Parameters<Repo["updateProfile"]>[0]) {
    return this.write((s) => void (s.profile = { ...s.profile, ...patch }));
  }

  // ---------- Účty ----------
  async listAccounts(opts: { includeArchived?: boolean } = {}) {
    const s = await this.read();
    return s.accounts
      .filter((a) => opts.includeArchived || !a.archived)
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((a) => ({ ...a, balance: accountBalance(a.initial_balance, a.id, s.transactions) }));
  }

  saveAccount(id: string | null, data: Parameters<Repo["saveAccount"]>[1]) {
    return this.write((s) => {
      if (id) {
        const a = s.accounts.find((x) => x.id === id);
        if (!a) throw new Error("Účet nenalezen");
        Object.assign(a, data);
      } else {
        s.accounts.push({ id: uuid(), ...data, currency: data.currency ?? s.profile.currency, archived: false, sort_order: s.accounts.length });
      }
    });
  }

  setAccountArchived(id: string, archived: boolean) {
    return this.write((s) => s.accounts.filter((a) => a.id === id).forEach((a) => (a.archived = archived)));
  }

  // ---------- Kategorie ----------
  async listCategories() {
    return [...(await this.read()).categories].sort((a, b) => a.name.localeCompare(b.name, "cs"));
  }

  saveCategory(id: string | null, data: Parameters<Repo["saveCategory"]>[1]) {
    return this.write((s) => {
      if (data.parent_id) {
        const parent = s.categories.find((c) => c.id === data.parent_id);
        if (!parent || parent.parent_id) throw new Error("Podkategorie může být jen pod hlavní kategorií.");
        if (id && s.categories.some((c) => c.parent_id === id)) throw new Error("Kategorie s podkategoriemi nemůže být podkategorií.");
        data = { ...data, type: parent.type };
      }
      if (id) {
        const c = s.categories.find((x) => x.id === id);
        if (!c) throw new Error("Kategorie nenalezena");
        Object.assign(c, data);
      } else {
        s.categories.push({ id: uuid(), ...data, archived: false });
      }
    });
  }

  setCategoryArchived(id: string, archived: boolean) {
    return this.write((s) => s.categories.filter((c) => c.id === id || c.parent_id === id).forEach((c) => (c.archived = archived)));
  }

  // ---------- Transakce ----------
  async queryTransactions(f: TxFilter) {
    const list = (await this.read()).transactions.filter((t) => matchesFilter(t, f)).sort(compareTx);
    return (f.limit ? list.slice(0, f.limit) : list).map(strip);
  }

  async getTransaction(id: string) {
    const t = (await this.read()).transactions.find((x) => x.id === id);
    return t ? strip(t) : null;
  }

  saveTransaction(id: string | null, data: Parameters<Repo["saveTransaction"]>[1], repeat: Parameters<Repo["saveTransaction"]>[2], today: string) {
    return this.write((s) => {
      validateRefs(s, data);
      if (id) {
        const t = s.transactions.find((x) => x.id === id);
        if (!t) throw new Error("Transakce nenalezena");
        Object.assign(t, data);
        return;
      }
      if (repeat === "none") {
        s.transactions.push({ id: uuid(), ...data, recurring_id: null, created_at: now() });
        return;
      }
      const { date, ...template } = data;
      const rule: Recurring = { id: uuid(), ...template, frequency: repeat, interval_count: 1, start_date: date, next_date: date, end_date: null, active: true };
      s.recurring.push(rule);
      if (date <= today) {
        s.transactions.push({ id: uuid(), ...data, recurring_id: rule.id, created_at: now() });
        rule.next_date = nextOccurrence(date, rule);
      }
    });
  }

  deleteTransaction(id: string) {
    return this.write((s) => void (s.transactions = s.transactions.filter((t) => t.id !== id)));
  }

  // ---------- Opakované ----------
  async listRecurring() {
    return [...(await this.read()).recurring].sort((a, b) => Number(b.active) - Number(a.active) || a.next_date.localeCompare(b.next_date));
  }

  setRecurringActive(id: string, active: boolean, today: string) {
    return this.write((s) => {
      const r = s.recurring.find((x) => x.id === id);
      if (!r) return;
      r.active = active;
      // Po obnovení nedopisujeme zmeškané výskyty – pokračujeme od dneška.
      if (active) while (r.next_date < today) r.next_date = nextOccurrence(r.next_date, r);
    });
  }

  deleteRecurring(id: string) {
    return this.write((s) => {
      s.recurring = s.recurring.filter((r) => r.id !== id);
      s.transactions.forEach((t) => t.recurring_id === id && (t.recurring_id = null));
    });
  }

  async materializeRecurring(today: string) {
    const s = await this.read();
    if (!s.recurring.some((r) => r.active && r.next_date <= today)) return 0;
    return this.write((st) => {
      let created = 0;
      for (const r of st.recurring) {
        if (!r.active || r.next_date > today) continue;
        const { dates, nextDate, finished } = dueOccurrences(r.next_date, r, today);
        const existing = new Set(st.transactions.filter((t) => t.recurring_id === r.id).map((t) => t.date));
        for (const date of dates) {
          if (existing.has(date)) continue;
          st.transactions.push({
            id: uuid(),
            type: r.type,
            amount: r.amount,
            account_id: r.account_id,
            transfer_account_id: r.transfer_account_id,
            category_id: r.type === "transfer" ? null : r.category_id,
            date,
            note: r.note,
            recurring_id: r.id,
            created_at: now(),
            business: r.business ?? false,
            tags: r.tags ?? [],
            transfer_amount: r.transfer_amount ?? null,
          });
          created++;
        }
        r.next_date = nextDate;
        if (finished) r.active = false;
      }
      return created;
    });
  }

  // ---------- Import / záloha ----------
  importTransactions(accountId: string, rows: Parameters<Repo["importTransactions"]>[1]) {
    return this.write((s) => {
      if (!s.accounts.some((a) => a.id === accountId)) throw new Error("Účet nenalezen");
      const seen = new Set(s.transactions.map((t) => t.import_hash).filter(Boolean));
      const hashes = importHashes(accountId, rows);
      let inserted = 0;
      rows.forEach((r, i) => {
        if (seen.has(hashes[i])) return;
        const { category_id, ...row } = r;
        s.transactions.push({ id: uuid(), ...row, account_id: accountId, transfer_account_id: null, category_id: category_id ?? null, recurring_id: null, created_at: now(), import_hash: hashes[i] });
        inserted++;
      });
      return { inserted, skipped: rows.length - inserted };
    });
  }

  async exportBackup(): Promise<Backup> {
    const s = await this.read();
    const { id: _id, ...profile } = s.profile;
    return {
      app: "finance",
      version: BACKUP_VERSION,
      exported_at: now(),
      profile,
      accounts: s.accounts,
      categories: s.categories,
      transactions: s.transactions,
      recurring: s.recurring,
      budgets: s.budgets,
      goals: s.goals,
      goal_deposits: s.goal_deposits,
      rules: s.rules,
      debts: s.debts,
      debt_payments: s.debt_payments,
      split_groups: s.split_groups,
      split_entries: s.split_entries,
      rates: s.rates,
    };
  }

  restoreBackup(b: Backup) {
    return this.write((s) => {
      s.profile = { ...b.profile, id: "local", onboarded_at: b.profile.onboarded_at ?? now() };
      s.accounts = b.accounts;
      s.categories = b.categories;
      s.transactions = b.transactions.map((t) => ({ ...t, amount: Number(t.amount) }));
      s.recurring = b.recurring;
      s.budgets = b.budgets ?? [];
      s.goals = b.goals ?? [];
      s.goal_deposits = (b.goal_deposits ?? []).map((d) => ({ ...d, amount: Number(d.amount) }));
      s.rules = b.rules ?? [];
      s.debts = (b.debts ?? []).map((d) => ({ ...d, amount: Number(d.amount) }));
      s.debt_payments = (b.debt_payments ?? []).map((d) => ({ ...d, amount: Number(d.amount) }));
      s.split_groups = b.split_groups ?? [];
      s.split_entries = (b.split_entries ?? []).map((e) => ({ ...e, amount: Number(e.amount) }));
      s.rates = b.rates ?? [];
    });
  }

  // ---------- Rozpočty ----------
  async listBudgets() {
    return [...(await this.read()).budgets];
  }

  setBudget(categoryId: string, limit: number | null) {
    return this.write((s) => {
      const cat = s.categories.find((c) => c.id === categoryId);
      if (!cat || cat.parent_id || cat.type !== "expense") throw new Error("Rozpočet jde nastavit jen hlavní výdajové kategorii.");
      const existing = s.budgets.find((b) => b.category_id === categoryId);
      if (limit === null || limit <= 0) s.budgets = s.budgets.filter((b) => b.category_id !== categoryId);
      else if (existing) existing.limit_amount = limit;
      else s.budgets.push({ id: uuid(), category_id: categoryId, limit_amount: limit });
    });
  }

  // ---------- Cíle ----------
  async listGoals() {
    const s = await this.read();
    return s.goals
      .map((g) => ({ ...g, saved: s.goal_deposits.filter((d) => d.goal_id === g.id).reduce((sum, d) => sum + d.amount, 0) }))
      .sort((a, b) => Number(a.archived) - Number(b.archived) || a.created_at.localeCompare(b.created_at));
  }

  saveGoal(id: string | null, data: Parameters<Repo["saveGoal"]>[1]) {
    return this.write((s) => {
      if (id) {
        const g = s.goals.find((x) => x.id === id);
        if (!g) throw new Error("Cíl nenalezen");
        Object.assign(g, data);
        return id;
      }
      const goal: Goal = { id: uuid(), ...data, archived: false, created_at: now() };
      s.goals.push(goal);
      return goal.id;
    });
  }

  deleteGoal(id: string) {
    return this.write((s) => {
      s.goals = s.goals.filter((g) => g.id !== id);
      s.goal_deposits = s.goal_deposits.filter((d) => d.goal_id !== id);
    });
  }

  async listGoalDeposits(goalId: string) {
    return (await this.read()).goal_deposits.filter((d) => d.goal_id === goalId).sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at));
  }

  addGoalDeposit(goalId: string, amount: number, date: string, note: string) {
    return this.write((s) => {
      if (!s.goals.some((g) => g.id === goalId)) throw new Error("Cíl nenalezen");
      if (!Number.isInteger(amount) || amount === 0) throw new Error("Neplatná částka");
      s.goal_deposits.push({ id: uuid(), goal_id: goalId, amount, date, note, created_at: now() });
    });
  }

  deleteGoalDeposit(id: string) {
    return this.write((s) => void (s.goal_deposits = s.goal_deposits.filter((d) => d.id !== id)));
  }

  // ---------- Pravidla ----------
  async listRules() {
    return [...(await this.read()).rules].sort((a, b) => a.match_text.localeCompare(b.match_text, "cs"));
  }

  saveRule(id: string | null, data: Parameters<Repo["saveRule"]>[1]) {
    return this.write((s) => {
      if (!s.categories.some((c) => c.id === data.category_id)) throw new Error("Kategorie nenalezena");
      if (id) {
        const r = s.rules.find((x) => x.id === id);
        if (!r) throw new Error("Pravidlo nenalezeno");
        Object.assign(r, data);
      } else {
        // Stejný text = úprava existujícího pravidla, ne duplicita.
        const same = s.rules.find((r) => r.match_text.trim().toLowerCase() === data.match_text.trim().toLowerCase());
        if (same) same.category_id = data.category_id;
        else s.rules.push({ id: uuid(), ...data, created_at: now() });
      }
    });
  }

  deleteRule(id: string) {
    return this.write((s) => void (s.rules = s.rules.filter((r) => r.id !== id)));
  }

  applyRules() {
    return this.write((s) => {
      const typeOf = new Map(s.categories.map((c) => [c.id, c.type]));
      let n = 0;
      for (const t of s.transactions) {
        if (t.category_id || t.type === "transfer" || !t.note) continue;
        // jen pravidla, jejichž kategorie odpovídá typu transakce (výdaj/příjem)
        const rule = matchRule(t.note, s.rules.filter((r) => typeOf.get(r.category_id) === t.type));
        if (rule) {
          t.category_id = rule.category_id;
          n++;
        }
      }
      return n;
    });
  }

  // ---------- Fáze 3: nastavení ----------
  updateSettings(patch: Parameters<Repo["updateSettings"]>[0]) {
    return this.write((s) => void (s.profile = { ...s.profile, settings: { ...s.profile.settings, ...patch } }));
  }

  // ---------- Dluhy a půjčky ----------
  async listDebts() {
    const s = await this.read();
    return s.debts
      .map((d) => ({ ...d, paid: s.debt_payments.filter((p) => p.debt_id === d.id).reduce((a, p) => a + p.amount, 0) }))
      .sort((a, b) => Number(a.closed) - Number(b.closed) || b.date.localeCompare(a.date));
  }

  saveDebt(id: string | null, data: Parameters<Repo["saveDebt"]>[1]) {
    return this.write((s) => {
      if (id) {
        const d = s.debts.find((x) => x.id === id);
        if (!d) throw new Error("Záznam nenalezen");
        Object.assign(d, data);
        return id;
      }
      const debt: Debt = { id: uuid(), ...data, closed: false, created_at: now() };
      s.debts.push(debt);
      return debt.id;
    });
  }

  setDebtClosed(id: string, closed: boolean) {
    return this.write((s) => s.debts.filter((d) => d.id === id).forEach((d) => (d.closed = closed)));
  }

  deleteDebt(id: string) {
    return this.write((s) => {
      s.debts = s.debts.filter((d) => d.id !== id);
      s.debt_payments = s.debt_payments.filter((p) => p.debt_id !== id);
    });
  }

  async listDebtPayments(debtId: string) {
    return (await this.read()).debt_payments.filter((p) => p.debt_id === debtId).sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at));
  }

  addDebtPayment(debtId: string, amount: number, date: string, note: string) {
    return this.write((s) => {
      if (!s.debts.some((d) => d.id === debtId)) throw new Error("Záznam nenalezen");
      if (!Number.isInteger(amount) || amount <= 0) throw new Error("Neplatná částka");
      s.debt_payments.push({ id: uuid(), debt_id: debtId, amount, date, note, created_at: now() });
    });
  }

  deleteDebtPayment(id: string) {
    return this.write((s) => void (s.debt_payments = s.debt_payments.filter((p) => p.id !== id)));
  }

  // ---------- Dělení útrat ----------
  async listSplitGroups() {
    return [...(await this.read()).split_groups].sort((a, b) => Number(a.archived) - Number(b.archived) || a.created_at.localeCompare(b.created_at));
  }

  saveSplitGroup(id: string | null, data: Parameters<Repo["saveSplitGroup"]>[1]) {
    return this.write((s) => {
      if (id) {
        const g = s.split_groups.find((x) => x.id === id);
        if (!g) throw new Error("Skupina nenalezena");
        // člena, který už má záznamy, nejde odebrat (salda by nesouhlasila)
        const used = new Set(s.split_entries.filter((e) => e.group_id === id).flatMap((e) => [e.paid_by, ...e.shares.map((x) => x.member_id)]));
        const removed = g.members.filter((m) => !data.members.some((n) => n.id === m.id) && used.has(m.id));
        if (removed.length) throw new Error(`Člena ${removed[0].name} nejde odebrat – má záznamy ve skupině.`);
        Object.assign(g, data);
        return id;
      }
      const g: SplitGroup = { id: uuid(), archived: false, ...data, created_at: now() };
      s.split_groups.push(g);
      return g.id;
    });
  }

  deleteSplitGroup(id: string) {
    return this.write((s) => {
      s.split_groups = s.split_groups.filter((g) => g.id !== id);
      s.split_entries = s.split_entries.filter((e) => e.group_id !== id);
    });
  }

  async listSplitEntries(groupId: string) {
    return (await this.read()).split_entries.filter((e) => e.group_id === groupId).sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at));
  }

  addSplitEntry(data: Parameters<Repo["addSplitEntry"]>[0]) {
    return this.write((s) => {
      const g = s.split_groups.find((x) => x.id === data.group_id);
      if (!g) throw new Error("Skupina nenalezena");
      const ids = new Set(["me", ...g.members.map((m) => m.id)]);
      if (!ids.has(data.paid_by) || data.shares.some((x) => !ids.has(x.member_id))) throw new Error("Neznámý člen skupiny");
      if (!validShares(data.amount, data.shares)) throw new Error("Podíly nedávají dohromady celou částku.");
      s.split_entries.push({ id: uuid(), ...data, created_at: now() });
    });
  }

  deleteSplitEntry(id: string) {
    return this.write((s) => void (s.split_entries = s.split_entries.filter((e) => e.id !== id)));
  }

  // ---------- Kurzy ----------
  async listRates() {
    return [...(await this.read()).rates].sort((a, b) => a.currency.localeCompare(b.currency));
  }

  setRates(rates: ExchangeRate[]) {
    return this.write((s) => {
      for (const r of rates) {
        if (!(r.rate > 0)) throw new Error("Kurz musí být kladný");
        s.rates = s.rates.filter((x) => x.currency !== r.currency);
        s.rates.push(r);
      }
    });
  }

  deleteAll() {
    return this.write((s) => void Object.assign(s, emptyState()));
  }
}

function strip(t: LocalTransaction): Transaction {
  const { import_hash: _h, ...rest } = t;
  return rest;
}

function validateRefs(s: LocalState, d: { account_id: string; transfer_account_id: string | null; category_id: string | null; type: string }) {
  if (!s.accounts.some((a) => a.id === d.account_id)) throw new Error("Účet nenalezen");
  if (d.type === "transfer") {
    if (!d.transfer_account_id || d.transfer_account_id === d.account_id) throw new Error("Neplatný cílový účet");
    if (!s.accounts.some((a) => a.id === d.transfer_account_id)) throw new Error("Účet nenalezen");
  }
  if (d.category_id && !s.categories.some((c) => c.id === d.category_id)) throw new Error("Kategorie nenalezena");
}

/** Úložiště v IndexedDB (jedna databáze, jeden záznam se stavem). */
export function indexedDbPersistence(dbName = "finance", key = "state"): Persistence {
  const open = () =>
    new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(dbName, 1);
      req.onupgradeneeded = () => req.result.createObjectStore("kv");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  let dbp: Promise<IDBDatabase> | null = null;
  const db = () => (dbp ??= open());
  const tx = async <T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>) => {
    const d = await db();
    return new Promise<T>((resolve, reject) => {
      const t = d.transaction("kv", mode);
      const req = fn(t.objectStore("kv"));
      t.oncomplete = () => resolve(req.result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  };
  return {
    load: async () => ((await tx("readonly", (s) => s.get(key))) as LocalState | undefined) ?? null,
    save: async (state) => void (await tx("readwrite", (s) => s.put(state, key))),
  };
}

export function memoryPersistence(initial: LocalState | null = null): Persistence & { saved: LocalState | null } {
  const p = {
    saved: initial,
    load: async () => (p.saved ? structuredClone(p.saved) : null),
    save: async (s: LocalState) => void (p.saved = structuredClone(s)),
  };
  return p;
}
