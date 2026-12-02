import { beforeEach, describe, expect, it } from "vitest";
import { LocalRepo, memoryPersistence, type LocalState } from "./local";

let r: LocalRepo;
let bank: string;
const cat = async (name: string, type = "expense") => (await r.listCategories()).find((c) => c.name === name && c.type === type)!.id;

beforeEach(async () => {
  r = new LocalRepo(memoryPersistence());
  await r.completeOnboarding({ currency: "CZK", account_name: "Banka", account_type: "checking", initial_balance: 0, monthly_income: null, monthly_budget: null });
  bank = (await r.listAccounts())[0].id;
});

describe("LocalRepo – Fáze 2", () => {
  it("budgets: set, update, remove; only main expense categories", async () => {
    const food = await cat("Jídlo");
    await r.setBudget(food, 500000);
    await r.setBudget(food, 600000);
    expect(await r.listBudgets()).toEqual([expect.objectContaining({ category_id: food, limit_amount: 600000 })]);
    await r.setBudget(food, null);
    expect(await r.listBudgets()).toHaveLength(0);
    await expect(r.setBudget(await cat("Nákupy"), 100)).rejects.toThrow();
    await expect(r.setBudget(await cat("Výplata", "income"), 100)).rejects.toThrow();
  });

  it("goals: deposits, withdrawals, saved sum, delete cascades", async () => {
    const id = await r.saveGoal(null, { name: "Dovolená", target_amount: 3000000, deadline: "2027-06-30", icon: "🏖️", color: "#000000" });
    await r.addGoalDeposit(id, 500000, "2026-12-01", "");
    await r.addGoalDeposit(id, 250000, "2026-12-02", "");
    await r.addGoalDeposit(id, -100000, "2026-12-02", "výběr");
    expect((await r.listGoals())[0].saved).toBe(650000);
    const deps = await r.listGoalDeposits(id);
    expect(deps).toHaveLength(3);
    await r.deleteGoalDeposit(deps[0].id);
    expect((await r.listGoals())[0].saved).toBeLessThan(650000);
    await expect(r.addGoalDeposit(id, 0, "2026-12-02", "")).rejects.toThrow();
    await r.deleteGoal(id);
    expect(await r.listGoals()).toHaveLength(0);
    expect(await r.listGoalDeposits(id)).toHaveLength(0);
  });

  it("rules: same text updates instead of duplicating; apply to uncategorized by type", async () => {
    const groceries = await cat("Nákupy");
    const salary = await cat("Výplata", "income");
    await r.saveRule(null, { match_text: "Albert", category_id: await cat("Restaurace") });
    await r.saveRule(null, { match_text: "albert", category_id: groceries });
    await r.saveRule(null, { match_text: "Mzda", category_id: salary });
    expect(await r.listRules()).toHaveLength(2);

    const base = { account_id: bank, transfer_account_id: null, date: "2026-12-01" };
    await r.saveTransaction(null, { ...base, type: "expense", amount: 100, category_id: null, note: "ALBERT HM PRAHA" }, "none", "2026-12-02");
    await r.saveTransaction(null, { ...base, type: "expense", amount: 100, category_id: await cat("Zábava"), note: "Albert" }, "none", "2026-12-02");
    await r.saveTransaction(null, { ...base, type: "income", amount: 100, category_id: null, note: "MZDA 11/2026" }, "none", "2026-12-02");
    await r.saveTransaction(null, { ...base, type: "income", amount: 100, category_id: null, note: "albert vratka" }, "none", "2026-12-02");
    expect(await r.applyRules()).toBe(2);
    const txs = await r.queryTransactions({});
    expect(txs.find((t) => t.note === "ALBERT HM PRAHA")!.category_id).toBe(groceries);
    expect(txs.find((t) => t.note === "MZDA 11/2026")!.category_id).toBe(salary);
    expect(txs.find((t) => t.note === "albert vratka")!.category_id).toBeNull(); // příjem × výdajové pravidlo
    expect(await r.applyRules()).toBe(0);
  });

  it("import keeps category from rules", async () => {
    const groceries = await cat("Nákupy");
    await r.importTransactions(bank, [{ date: "2026-12-01", amount: 100, type: "expense", note: "Lidl", category_id: groceries }]);
    expect((await r.queryTransactions({}))[0].category_id).toBe(groceries);
  });

  it("backup includes phase 2 data; old (phase 1) state is upgraded", async () => {
    const food = await cat("Jídlo");
    await r.setBudget(food, 1000);
    const g = await r.saveGoal(null, { name: "Auto", target_amount: 100, deadline: null, icon: "🚗", color: "#000000" });
    await r.addGoalDeposit(g, 50, "2026-12-01", "");
    await r.saveRule(null, { match_text: "x", category_id: food });
    const b = await r.exportBackup();
    expect(b.version).toBeGreaterThanOrEqual(2);
    await r.deleteAll();
    await r.restoreBackup(JSON.parse(JSON.stringify(b)));
    expect((await r.listGoals())[0].saved).toBe(50);
    expect(await r.listBudgets()).toHaveLength(1);
    expect(await r.listRules()).toHaveLength(1);

    // stav uložený Fází 1 nemá nové kolekce
    const old = JSON.parse(JSON.stringify(b));
    const legacy = { version: 1, profile: { id: "local", ...old.profile }, accounts: old.accounts, categories: old.categories, transactions: old.transactions, recurring: old.recurring } as unknown as LocalState;
    const r2 = new LocalRepo(memoryPersistence(legacy));
    expect(await r2.listGoals()).toEqual([]);
    expect(await r2.listBudgets()).toEqual([]);
    await r2.setBudget(food, 5);
    expect(await r2.listBudgets()).toHaveLength(1);
  });
});
