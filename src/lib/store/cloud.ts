import type { SupabaseClient } from "@supabase/supabase-js";
import { importHashes } from "../domain/csv";
import { dueOccurrences, nextOccurrence } from "../domain/recurring";
import type { Account, Budget, Category, CategoryRule, Debt, DebtPayment, ExchangeRate, Goal, GoalDeposit, Profile, Recurring, SplitEntry, SplitGroup, Transaction } from "../types";
import { matchRule } from "../domain/rules";
import { validShares } from "../domain/split";
import { BACKUP_VERSION, type Backup, type Repo, type TxFilter } from "./repo";

const num = <T extends { amount: number }>(x: T): T => ({ ...x, amount: Number(x.amount) });
const CHUNK = 500;

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

/** Úložiště v Supabase. Bezpečnost zajišťují RLS politiky v databázi. */
export class CloudRepo implements Repo {
  readonly kind = "cloud" as const;
  private listeners = new Set<() => void>();

  constructor(private sb: SupabaseClient) {}

  subscribe(cb: () => void) {
    this.listeners.add(cb);
    return () => void this.listeners.delete(cb);
  }
  private changed() {
    this.listeners.forEach((l) => l());
  }

  private spaceCache: { user: string; space: string } | null = null;

  /**
   * ID „prostoru“, do kterého se zapisuje: vlastní účet, nebo vlastník sdílené
   * domácnosti, ve které je uživatel členem (viz migrace 0004).
   */
  private async uid(): Promise<string> {
    const { data } = await this.sb.auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw new Error("Nejsi přihlášený/á.");
    if (this.spaceCache?.user === id) return this.spaceCache.space;
    const { data: space, error } = await this.sb.rpc("current_space");
    // Bez migrace 0004 funkce neexistuje → prostor = vlastní účet.
    const resolved = !error && typeof space === "string" ? space : id;
    this.spaceCache = { user: id, space: resolved };
    return resolved;
  }

  /** Po vstupu do domácnosti / odchodu z ní se prostor změní. */
  resetSpace() {
    this.spaceCache = null;
    this.changed();
  }

  // ---------- Profil ----------
  async getProfile(): Promise<Profile> {
    const id = await this.uid();
    const data = check(await this.sb.from("profiles").select("*").eq("id", id).maybeSingle());
    if (data) return { ...data, monthly_income: data.monthly_income == null ? null : Number(data.monthly_income), monthly_budget: data.monthly_budget == null ? null : Number(data.monthly_budget) };
    return check(await this.sb.from("profiles").insert({ id }).select("*").single())!;
  }

  async completeOnboarding(v: Parameters<Repo["completeOnboarding"]>[0]) {
    const id = await this.uid();
    const { count } = await this.sb.from("accounts").select("id", { count: "exact", head: true });
    if (!count) check(await this.sb.from("accounts").insert({ user_id: id, name: v.account_name, type: v.account_type, initial_balance: v.initial_balance, currency: v.currency }));
    check(await this.sb.from("profiles").upsert({ id, currency: v.currency, monthly_income: v.monthly_income, monthly_budget: v.monthly_budget, onboarded_at: new Date().toISOString() }));
    this.changed();
  }

  async updateProfile(patch: Parameters<Repo["updateProfile"]>[0]) {
    check(await this.sb.from("profiles").update(patch).eq("id", await this.uid()));
    this.changed();
  }

  // ---------- Účty ----------
  async listAccounts(opts: { includeArchived?: boolean } = {}) {
    let q = this.sb.from("accounts").select("*").order("sort_order").order("created_at");
    if (!opts.includeArchived) q = q.eq("archived", false);
    const [accounts, balances] = await Promise.all([q, this.sb.from("account_balances").select("account_id, balance")]);
    const map = new Map((check(balances) ?? []).map((b) => [b.account_id as string, Number(b.balance)]));
    return (check(accounts) as Account[]).map((a) => ({ ...a, initial_balance: Number(a.initial_balance), balance: map.get(a.id) ?? Number(a.initial_balance) }));
  }

  async saveAccount(id: string | null, data: Parameters<Repo["saveAccount"]>[1]) {
    if (id) check(await this.sb.from("accounts").update(data).eq("id", id));
    else check(await this.sb.from("accounts").insert({ ...data, user_id: await this.uid() }));
    this.changed();
  }

  async setAccountArchived(id: string, archived: boolean) {
    check(await this.sb.from("accounts").update({ archived }).eq("id", id));
    this.changed();
  }

  // ---------- Kategorie ----------
  async listCategories() {
    const data = check(await this.sb.from("categories").select("*")) as Category[];
    return data.sort((a, b) => a.name.localeCompare(b.name, "cs"));
  }

  async saveCategory(id: string | null, data: Parameters<Repo["saveCategory"]>[1]) {
    if (data.parent_id) {
      const parent = check(await this.sb.from("categories").select("type, parent_id").eq("id", data.parent_id).single())!;
      if (parent.parent_id) throw new Error("Podkategorie může být jen pod hlavní kategorií.");
      data = { ...data, type: parent.type };
    }
    if (id) check(await this.sb.from("categories").update(data).eq("id", id));
    else check(await this.sb.from("categories").insert({ ...data, user_id: await this.uid() }));
    this.changed();
  }

  async setCategoryArchived(id: string, archived: boolean) {
    check(await this.sb.from("categories").update({ archived }).or(`id.eq.${id},parent_id.eq.${id}`));
    this.changed();
  }

  // ---------- Transakce ----------
  async queryTransactions(f: TxFilter) {
    let q = this.sb.from("transactions").select("*");
    if (f.from) q = q.gte("date", f.from);
    if (f.to) q = q.lte("date", f.to);
    if (f.type) q = q.eq("type", f.type);
    if (f.accountId) q = q.or(`account_id.eq.${f.accountId},transfer_account_id.eq.${f.accountId}`);
    if (f.categoryIds) q = q.in("category_id", f.categoryIds);
    if (f.min != null) q = q.gte("amount", f.min);
    if (f.max != null) q = q.lte("amount", f.max);
    if (f.business !== undefined) q = q.eq("business", f.business);
    if (f.tag) q = q.contains("tags", [f.tag]);
    if (f.q) q = q.ilike("note", `%${f.q.replace(/[\\%_]/g, (c) => "\\" + c)}%`);
    q = q.order("date", { ascending: false }).order("created_at", { ascending: false });
    const limit = f.limit ?? 10000;
    const out: Transaction[] = [];
    for (let from = 0; from < limit; from += 1000) {
      const page = check(await q.range(from, Math.min(from + 999, limit - 1))) as Transaction[];
      out.push(...page.map(num));
      if (page.length < 1000) break;
    }
    return out;
  }

  async getTransaction(id: string) {
    const data = check(await this.sb.from("transactions").select("*").eq("id", id).maybeSingle());
    return data ? num(data as Transaction) : null;
  }

  async saveTransaction(id: string | null, v: Parameters<Repo["saveTransaction"]>[1], repeat: Parameters<Repo["saveTransaction"]>[2], today: string) {
    const user_id = await this.uid();
    if (id) {
      check(await this.sb.from("transactions").update(v).eq("id", id));
    } else if (repeat === "none") {
      check(await this.sb.from("transactions").insert({ ...v, user_id }));
    } else {
      const { date, ...template } = v;
      const rule = { frequency: repeat, interval_count: 1, start_date: date };
      const rec = check(await this.sb.from("recurring").insert({ ...template, user_id, ...rule, next_date: date }).select("id").single())!;
      if (date <= today) {
        check(await this.sb.from("transactions").insert({ ...v, user_id, recurring_id: rec.id }));
        check(await this.sb.from("recurring").update({ next_date: nextOccurrence(date, rule) }).eq("id", rec.id));
      }
    }
    this.changed();
  }

  async deleteTransaction(id: string) {
    check(await this.sb.from("transactions").delete().eq("id", id));
    this.changed();
  }

  // ---------- Opakované ----------
  async listRecurring() {
    const data = check(await this.sb.from("recurring").select("*").order("active", { ascending: false }).order("next_date")) as Recurring[];
    return data.map(num);
  }

  async setRecurringActive(id: string, active: boolean, today: string) {
    const patch: { active: boolean; next_date?: string } = { active };
    if (active) {
      const r = check(await this.sb.from("recurring").select("*").eq("id", id).single()) as Recurring;
      let d = r.next_date;
      while (d < today) d = nextOccurrence(d, r);
      patch.next_date = d;
    }
    check(await this.sb.from("recurring").update(patch).eq("id", id));
    this.changed();
  }

  async deleteRecurring(id: string) {
    check(await this.sb.from("recurring").delete().eq("id", id));
    this.changed();
  }

  async materializeRecurring(today: string) {
    const user_id = await this.uid();
    const due = check(await this.sb.from("recurring").select("*").eq("active", true).lte("next_date", today)) as Recurring[];
    let created = 0;
    for (const r of due) {
      const { dates, nextDate, finished } = dueOccurrences(r.next_date, r, today);
      if (dates.length) {
        const rows = dates.map((date) => ({
          user_id,
          account_id: r.account_id,
          transfer_account_id: r.transfer_account_id,
          category_id: r.type === "transfer" ? null : r.category_id,
          type: r.type,
          amount: r.amount,
          date,
          note: r.note,
          recurring_id: r.id,
          business: r.business ?? false,
          tags: r.tags ?? [],
          transfer_amount: r.transfer_amount ?? null,
        }));
        // Unikátní index (recurring_id, date) brání duplicitám i při souběhu dvou zařízení.
        const { error } = await this.sb.from("transactions").upsert(rows, { onConflict: "recurring_id,date", ignoreDuplicates: true });
        if (error) continue;
        created += rows.length;
      }
      await this.sb.from("recurring").update({ next_date: nextDate, active: !finished }).eq("id", r.id).eq("next_date", r.next_date);
    }
    if (created) this.changed();
    return created;
  }

  // ---------- Import / záloha ----------
  async importTransactions(accountId: string, rows: Parameters<Repo["importTransactions"]>[1]) {
    const user_id = await this.uid();
    const hashes = importHashes(accountId, rows);
    let inserted = 0;
    for (let i = 0; i < rows.length; i += CHUNK) {
      const records = rows.slice(i, i + CHUNK).map((r, j) => ({ ...r, user_id, account_id: accountId, import_hash: hashes[i + j] }));
      const data = check(await this.sb.from("transactions").upsert(records, { onConflict: "user_id,import_hash", ignoreDuplicates: true }).select("id"));
      inserted += data?.length ?? 0;
    }
    this.changed();
    return { inserted, skipped: rows.length - inserted };
  }

  async exportBackup(): Promise<Backup> {
    const [profile, accounts, categories, transactions, recurring, budgets, goals, deposits, rules, debts, debtPayments, groups, entries, rates] = await Promise.all([
      this.getProfile(),
      this.listAccounts({ includeArchived: true }),
      this.listCategories(),
      this.queryTransactions({ limit: 1_000_000 }),
      this.listRecurring(),
      this.listBudgets(),
      this.listGoals(),
      this.sb.from("goal_deposits").select("*"),
      this.listRules(),
      this.listDebts(),
      this.sb.from("debt_payments").select("*"),
      this.listSplitGroups(),
      this.sb.from("split_entries").select("*"),
      this.listRates(),
    ]);
    const { id: _id, ...p } = profile;
    return {
      app: "finance",
      version: BACKUP_VERSION,
      exported_at: new Date().toISOString(),
      profile: p,
      accounts: accounts.map(({ balance: _b, ...a }) => a),
      categories,
      transactions,
      recurring,
      budgets,
      goals: goals.map(({ saved: _s, ...g }) => g),
      goal_deposits: (check(deposits) as GoalDeposit[]).map(num),
      rules,
      debts: debts.map(({ paid: _p, ...d }) => d),
      debt_payments: (check(debtPayments) as DebtPayment[]).map(num),
      split_groups: groups,
      split_entries: (check(entries) as SplitEntry[]).map(num),
      rates,
    };
  }

  /**
   * Nahraje zálohu (např. data z lokálního režimu) do cloudu.
   * Kvůli bezpečí jen do účtu, který ještě nemá žádné transakce ani účty.
   */
  async restoreBackup(b: Backup) {
    const user_id = await this.uid();
    const { count: txCount } = await this.sb.from("transactions").select("id", { count: "exact", head: true });
    const { count: accCount } = await this.sb.from("accounts").select("id", { count: "exact", head: true });
    if ((txCount ?? 0) > 0 || (accCount ?? 0) > 1) throw new Error("Cloudový účet už obsahuje data. Přenos je možný jen do prázdného účtu.");

    // Prázdný účet: smažeme výchozí kategorie a případný účet z onboardingu, nahradíme je zálohou.
    check(await this.sb.from("accounts").delete().eq("user_id", user_id));
    check(await this.sb.from("goals").delete().eq("user_id", user_id));
    check(await this.sb.from("debts").delete().eq("user_id", user_id));
    check(await this.sb.from("split_groups").delete().eq("user_id", user_id));
    check(await this.sb.from("exchange_rates").delete().eq("user_id", user_id));
    check(await this.sb.from("categories").delete().eq("user_id", user_id)); // kaskádně i rozpočty a pravidla
    const ins = async (table: string, rows: object[]) => {
      for (let i = 0; i < rows.length; i += CHUNK) check(await this.sb.from(table).insert(rows.slice(i, i + CHUNK).map((r) => ({ ...r, user_id }))));
    };
    // Nová ID – stejnou zálohu tak jde nahrát i do jiného účtu bez kolize klíčů.
    const ids = new Map<string, string>();
    const map = (id: string | null | undefined) => (id ? (ids.get(id) ?? (ids.set(id, crypto.randomUUID()), ids.get(id)!)) : null);
    const pick = <T extends object>(o: T, keys: (keyof T)[]) => Object.fromEntries(keys.map((k) => [k, o[k]]));
    const cats = b.categories.map((c) => ({ ...pick(c, ["name", "type", "icon", "color", "archived"]), id: map(c.id), parent_id: map(c.parent_id) }));
    await ins("categories", cats.filter((c) => !c.parent_id));
    await ins("categories", cats.filter((c) => c.parent_id));
    await ins(
      "accounts",
      b.accounts.map((a) => ({ ...pick(a, ["name", "type", "initial_balance", "currency", "color", "archived", "sort_order"]), id: map(a.id) })),
    );
    await ins(
      "recurring",
      b.recurring.map((r) => ({
        ...pick(r, ["type", "amount", "note", "frequency", "interval_count", "start_date", "next_date", "end_date", "active", "business", "tags", "transfer_amount"]),
        id: map(r.id),
        account_id: map(r.account_id),
        transfer_account_id: map(r.transfer_account_id),
        category_id: map(r.category_id),
      })),
    );
    // Otisky importu závisí na ID účtu – přepočítáme je, aby deduplikace fungovala dál.
    const newHash = new Map<string, string>();
    const imported = b.transactions.filter((t) => (t as { import_hash?: string | null }).import_hash);
    for (const accId of new Set(imported.map((t) => t.account_id))) {
      const group = imported.filter((t) => t.account_id === accId).sort((x, y) => x.created_at.localeCompare(y.created_at));
      const hashes = importHashes(map(accId)!, group.map((t) => ({ date: t.date, amount: Number(t.amount), type: t.type as "income" | "expense", note: t.note })));
      group.forEach((t, i) => newHash.set(t.id, hashes[i]));
    }
    await ins(
      "transactions",
      b.transactions.map((t) => ({
        ...pick(t, ["type", "amount", "date", "note", "created_at", "business", "tags", "transfer_amount"]),
        import_hash: newHash.get(t.id) ?? null,
        id: map(t.id),
        account_id: map(t.account_id),
        transfer_account_id: map(t.transfer_account_id),
        category_id: map(t.category_id),
        recurring_id: map(t.recurring_id),
      })),
    );
    await ins(
      "budgets",
      (b.budgets ?? []).filter((x) => ids.has(x.category_id)).map((x) => ({ id: map(x.id), category_id: map(x.category_id), limit_amount: x.limit_amount })),
    );
    await ins(
      "category_rules",
      (b.rules ?? []).filter((x) => ids.has(x.category_id)).map((x) => ({ id: map(x.id), category_id: map(x.category_id), match_text: x.match_text, created_at: x.created_at })),
    );
    await ins(
      "goals",
      (b.goals ?? []).map((g) => ({ ...pick(g, ["name", "target_amount", "deadline", "icon", "color", "archived", "created_at"]), id: map(g.id) })),
    );
    await ins(
      "goal_deposits",
      (b.goal_deposits ?? []).filter((d) => ids.has(d.goal_id)).map((d) => ({ ...pick(d, ["amount", "date", "note", "created_at"]), id: map(d.id), goal_id: map(d.goal_id) })),
    );
    await ins(
      "debts",
      (b.debts ?? []).map((d) => ({ ...pick(d, ["direction", "person", "title", "amount", "currency", "date", "due_date", "closed", "created_at"]), id: map(d.id) })),
    );
    await ins(
      "debt_payments",
      (b.debt_payments ?? []).filter((p) => ids.has(p.debt_id)).map((p) => ({ ...pick(p, ["amount", "date", "note", "created_at"]), id: map(p.id), debt_id: map(p.debt_id) })),
    );
    await ins(
      "split_groups",
      (b.split_groups ?? []).map((g) => ({ ...pick(g, ["name", "members", "currency", "archived", "created_at"]), id: map(g.id) })),
    );
    await ins(
      "split_entries",
      (b.split_entries ?? []).filter((e) => ids.has(e.group_id)).map((e) => ({ ...pick(e, ["kind", "title", "amount", "date", "paid_by", "shares", "created_at"]), id: map(e.id), group_id: map(e.group_id) })),
    );
    await ins("exchange_rates", (b.rates ?? []).map((r) => pick(r, ["currency", "rate", "date", "source"])));
    check(await this.sb.from("profiles").upsert({ id: user_id, settings: b.profile.settings ?? {}, currency: b.profile.currency, monthly_income: b.profile.monthly_income, monthly_budget: b.profile.monthly_budget, onboarded_at: b.profile.onboarded_at ?? new Date().toISOString() }));
    this.changed();
  }

  // ---------- Rozpočty ----------
  async listBudgets() {
    return (check(await this.sb.from("budgets").select("id, category_id, limit_amount")) as Budget[]).map((b) => ({ ...b, limit_amount: Number(b.limit_amount) }));
  }

  async setBudget(categoryId: string, limit: number | null) {
    if (limit === null || limit <= 0) check(await this.sb.from("budgets").delete().eq("category_id", categoryId));
    else check(await this.sb.from("budgets").upsert({ user_id: await this.uid(), category_id: categoryId, limit_amount: limit }, { onConflict: "user_id,category_id" }));
    this.changed();
  }

  // ---------- Cíle ----------
  async listGoals() {
    const [goals, totals] = await Promise.all([this.sb.from("goals").select("*").order("archived").order("created_at"), this.sb.from("goal_totals").select("goal_id, saved")]);
    const saved = new Map((check(totals) ?? []).map((t) => [t.goal_id as string, Number(t.saved)]));
    return (check(goals) as Goal[]).map((g) => ({ ...g, target_amount: Number(g.target_amount), saved: saved.get(g.id) ?? 0 }));
  }

  async saveGoal(id: string | null, data: Parameters<Repo["saveGoal"]>[1]) {
    let goalId = id;
    if (id) check(await this.sb.from("goals").update(data).eq("id", id));
    else goalId = check(await this.sb.from("goals").insert({ ...data, user_id: await this.uid() }).select("id").single())!.id;
    this.changed();
    return goalId!;
  }

  async deleteGoal(id: string) {
    check(await this.sb.from("goals").delete().eq("id", id));
    this.changed();
  }

  async listGoalDeposits(goalId: string) {
    const data = check(await this.sb.from("goal_deposits").select("*").eq("goal_id", goalId).order("date", { ascending: false }).order("created_at", { ascending: false })) as GoalDeposit[];
    return data.map(num);
  }

  async addGoalDeposit(goalId: string, amount: number, date: string, note: string) {
    check(await this.sb.from("goal_deposits").insert({ user_id: await this.uid(), goal_id: goalId, amount, date, note }));
    this.changed();
  }

  async deleteGoalDeposit(id: string) {
    check(await this.sb.from("goal_deposits").delete().eq("id", id));
    this.changed();
  }

  // ---------- Pravidla ----------
  async listRules() {
    const data = check(await this.sb.from("category_rules").select("id, match_text, category_id, created_at")) as CategoryRule[];
    return data.sort((a, b) => a.match_text.localeCompare(b.match_text, "cs"));
  }

  async saveRule(id: string | null, data: Parameters<Repo["saveRule"]>[1]) {
    const same = id ? null : (await this.listRules()).find((r) => r.match_text.trim().toLowerCase() === data.match_text.trim().toLowerCase());
    const target = id ?? same?.id;
    if (target) check(await this.sb.from("category_rules").update(data).eq("id", target));
    else check(await this.sb.from("category_rules").insert({ ...data, user_id: await this.uid() }));
    this.changed();
  }

  async deleteRule(id: string) {
    check(await this.sb.from("category_rules").delete().eq("id", id));
    this.changed();
  }

  async applyRules() {
    const [rules, categories] = await Promise.all([this.listRules(), this.listCategories()]);
    if (!rules.length) return 0;
    const typeOf = new Map(categories.map((c) => [c.id, c.type]));
    const open = (check(await this.sb.from("transactions").select("id, type, note").is("category_id", null).neq("type", "transfer").neq("note", "")) ?? []) as Pick<Transaction, "id" | "type" | "note">[];
    const byCategory = new Map<string, string[]>();
    for (const t of open) {
      const rule = matchRule(t.note, rules.filter((r) => typeOf.get(r.category_id) === t.type));
      if (rule) byCategory.set(rule.category_id, [...(byCategory.get(rule.category_id) ?? []), t.id]);
    }
    let n = 0;
    for (const [categoryId, txIds] of byCategory) {
      for (let i = 0; i < txIds.length; i += CHUNK) {
        check(await this.sb.from("transactions").update({ category_id: categoryId }).in("id", txIds.slice(i, i + CHUNK)));
      }
      n += txIds.length;
    }
    if (n) this.changed();
    return n;
  }

  // ---------- Fáze 3: nastavení ----------
  async updateSettings(patch: Parameters<Repo["updateSettings"]>[0]) {
    const p = await this.getProfile();
    check(await this.sb.from("profiles").update({ settings: { ...(p.settings ?? {}), ...patch } }).eq("id", p.id));
    this.changed();
  }

  // ---------- Dluhy a půjčky ----------
  async listDebts() {
    const [debts, totals] = await Promise.all([this.sb.from("debts").select("*").order("closed").order("date", { ascending: false }), this.sb.from("debt_totals").select("debt_id, paid")]);
    const paid = new Map((check(totals) ?? []).map((t) => [t.debt_id as string, Number(t.paid)]));
    return (check(debts) as Debt[]).map((d) => ({ ...num(d), paid: paid.get(d.id) ?? 0 }));
  }

  async saveDebt(id: string | null, data: Parameters<Repo["saveDebt"]>[1]) {
    let debtId = id;
    if (id) check(await this.sb.from("debts").update(data).eq("id", id));
    else debtId = check(await this.sb.from("debts").insert({ ...data, user_id: await this.uid() }).select("id").single())!.id;
    this.changed();
    return debtId!;
  }

  async setDebtClosed(id: string, closed: boolean) {
    check(await this.sb.from("debts").update({ closed }).eq("id", id));
    this.changed();
  }

  async deleteDebt(id: string) {
    check(await this.sb.from("debts").delete().eq("id", id));
    this.changed();
  }

  async listDebtPayments(debtId: string) {
    const data = check(await this.sb.from("debt_payments").select("*").eq("debt_id", debtId).order("date", { ascending: false }).order("created_at", { ascending: false })) as DebtPayment[];
    return data.map(num);
  }

  async addDebtPayment(debtId: string, amount: number, date: string, note: string) {
    check(await this.sb.from("debt_payments").insert({ user_id: await this.uid(), debt_id: debtId, amount, date, note }));
    this.changed();
  }

  async deleteDebtPayment(id: string) {
    check(await this.sb.from("debt_payments").delete().eq("id", id));
    this.changed();
  }

  // ---------- Dělení útrat ----------
  async listSplitGroups() {
    return check(await this.sb.from("split_groups").select("*").order("archived").order("created_at")) as SplitGroup[];
  }

  async saveSplitGroup(id: string | null, data: Parameters<Repo["saveSplitGroup"]>[1]) {
    let groupId = id;
    if (id) {
      const entries = await this.listSplitEntries(id);
      const used = new Set(entries.flatMap((e) => [e.paid_by, ...e.shares.map((x) => x.member_id)]));
      const current = (await this.listSplitGroups()).find((g) => g.id === id);
      const removed = (current?.members ?? []).filter((m) => !data.members.some((n) => n.id === m.id) && used.has(m.id));
      if (removed.length) throw new Error(`Člena ${removed[0].name} nejde odebrat – má záznamy ve skupině.`);
      check(await this.sb.from("split_groups").update(data).eq("id", id));
    } else groupId = check(await this.sb.from("split_groups").insert({ ...data, user_id: await this.uid() }).select("id").single())!.id;
    this.changed();
    return groupId!;
  }

  async deleteSplitGroup(id: string) {
    check(await this.sb.from("split_groups").delete().eq("id", id));
    this.changed();
  }

  async listSplitEntries(groupId: string) {
    const data = check(await this.sb.from("split_entries").select("*").eq("group_id", groupId).order("date", { ascending: false }).order("created_at", { ascending: false })) as SplitEntry[];
    return data.map(num);
  }

  async addSplitEntry(data: Parameters<Repo["addSplitEntry"]>[0]) {
    const g = (await this.listSplitGroups()).find((x) => x.id === data.group_id);
    if (!g) throw new Error("Skupina nenalezena");
    const idsOk = new Set(["me", ...g.members.map((m) => m.id)]);
    if (!idsOk.has(data.paid_by) || data.shares.some((x) => !idsOk.has(x.member_id))) throw new Error("Neznámý člen skupiny");
    if (!validShares(data.amount, data.shares)) throw new Error("Podíly nedávají dohromady celou částku.");
    check(await this.sb.from("split_entries").insert({ ...data, user_id: await this.uid() }));
    this.changed();
  }

  async deleteSplitEntry(id: string) {
    check(await this.sb.from("split_entries").delete().eq("id", id));
    this.changed();
  }

  // ---------- Kurzy ----------
  async listRates() {
    const data = check(await this.sb.from("exchange_rates").select("currency, rate, date, source").order("currency")) as ExchangeRate[];
    return data.map((r) => ({ ...r, rate: Number(r.rate) }));
  }

  async setRates(rates: ExchangeRate[]) {
    if (rates.some((r) => !(r.rate > 0))) throw new Error("Kurz musí být kladný");
    const user_id = await this.uid();
    check(await this.sb.from("exchange_rates").upsert(rates.map((r) => ({ ...r, user_id })), { onConflict: "user_id,currency" }));
    this.changed();
  }

  async deleteAll() {
    check(await this.sb.rpc("delete_my_account"));
    // Uživatel už na serveru neexistuje (odhlášení přes API by skončilo 403) –
    // zahodíme jen uloženou session; stránka se pak načte znovu.
    for (const c of document.cookie.split(";")) {
      const name = c.split("=")[0].trim();
      if (name.startsWith("sb-")) document.cookie = `${name}=; Max-Age=0; path=/`;
    }
    Object.keys(localStorage)
      .filter((k) => k.startsWith("sb-"))
      .forEach((k) => localStorage.removeItem(k));
  }
}
