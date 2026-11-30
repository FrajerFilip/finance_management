import { beforeEach, describe, expect, it } from "vitest";
import { LocalRepo, memoryPersistence } from "./local";

let p: ReturnType<typeof memoryPersistence>;
let r: LocalRepo;
let bank: string;
let savings: string;
let groceries: string;

const tx = (o: Partial<Parameters<LocalRepo["saveTransaction"]>[1]> = {}) => ({
  type: "expense" as const,
  amount: 10000,
  account_id: bank,
  transfer_account_id: null,
  category_id: null,
  date: "2026-11-30",
  note: "",
  ...o,
});

beforeEach(async () => {
  p = memoryPersistence();
  r = new LocalRepo(p);
  await r.completeOnboarding({ currency: "CZK", account_name: "Banka", account_type: "checking", initial_balance: 100000, monthly_income: null, monthly_budget: null });
  await r.saveAccount(null, { name: "Spoření", type: "savings", initial_balance: 0, color: "#000000" });
  const accounts = await r.listAccounts();
  bank = accounts[0].id;
  savings = accounts[1].id;
  groceries = (await r.listCategories()).find((c) => c.name === "Nákupy")!.id;
});

describe("LocalRepo", () => {
  it("seeds default categories with subcategories", async () => {
    const cats = await r.listCategories();
    const food = cats.find((c) => c.name === "Jídlo")!;
    expect(cats.filter((c) => c.parent_id === food.id).map((c) => c.name).sort()).toEqual(["Nákupy", "Restaurace", "Rozvoz"]);
    expect(cats.filter((c) => c.type === "income" && !c.parent_id)).toHaveLength(4);
  });

  it("onboarding marks profile and creates one account", async () => {
    const profile = await r.getProfile();
    expect(profile.onboarded_at).toBeTruthy();
    await r.completeOnboarding({ currency: "CZK", account_name: "X", account_type: "cash", initial_balance: 0, monthly_income: null, monthly_budget: null });
    expect(await r.listAccounts()).toHaveLength(2);
  });

  it("balances with expense, income and transfer", async () => {
    await r.saveTransaction(null, tx({ category_id: groceries, amount: 25050 }), "none", "2026-11-30");
    await r.saveTransaction(null, tx({ type: "income", amount: 3000000 }), "none", "2026-11-30");
    await r.saveTransaction(null, tx({ type: "transfer", amount: 500000, transfer_account_id: savings }), "none", "2026-11-30");
    const [b, s] = await r.listAccounts();
    expect(b.balance).toBe(100000 - 25050 + 3000000 - 500000);
    expect(s.balance).toBe(500000);
  });

  it("rejects transfer to same account and unknown refs", async () => {
    await expect(r.saveTransaction(null, tx({ type: "transfer", transfer_account_id: bank }), "none", "2026-11-30")).rejects.toThrow();
    await expect(r.saveTransaction(null, tx({ account_id: "nope" }), "none", "2026-11-30")).rejects.toThrow();
    expect(await r.queryTransactions({})).toHaveLength(0);
  });

  it("persists across instances", async () => {
    await r.saveTransaction(null, tx({ note: "Albert" }), "none", "2026-11-30");
    const r2 = new LocalRepo(p);
    expect((await r2.queryTransactions({ q: "albert" }))[0].note).toBe("Albert");
  });

  it("filters and sorts like the cloud query", async () => {
    await r.saveTransaction(null, tx({ date: "2026-11-01", note: "Lidl", amount: 5000 }), "none", "2026-11-30");
    await r.saveTransaction(null, tx({ date: "2026-11-20", note: "Albert", amount: 20000, category_id: groceries }), "none", "2026-11-30");
    await r.saveTransaction(null, tx({ date: "2026-10-31", note: "Old" }), "none", "2026-11-30");
    expect((await r.queryTransactions({ from: "2026-11-01" })).map((t) => t.note)).toEqual(["Albert", "Lidl"]);
    expect((await r.queryTransactions({ min: 10000 })).map((t) => t.note)).toEqual(["Albert", "Old"]);
    expect((await r.queryTransactions({ categoryIds: [groceries] })).map((t) => t.note)).toEqual(["Albert"]);
    expect(await r.queryTransactions({ limit: 1 })).toHaveLength(1);
  });

  it("recurring: first occurrence now, missed ones on materialize, no duplicates", async () => {
    await r.saveTransaction(null, tx({ note: "Nájem", amount: 1200000, date: "2026-09-01" }), "monthly", "2026-11-30");
    expect(await r.queryTransactions({})).toHaveLength(1);
    expect(await r.materializeRecurring("2026-11-30")).toBe(2);
    expect(await r.materializeRecurring("2026-11-30")).toBe(0);
    expect((await r.queryTransactions({})).map((t) => t.date)).toEqual(["2026-11-01", "2026-10-01", "2026-09-01"]);
    expect((await r.listRecurring())[0].next_date).toBe("2026-12-01");
  });

  it("recurring in the future is not written yet; pause skips missed", async () => {
    await r.saveTransaction(null, tx({ date: "2026-12-15" }), "weekly", "2026-11-30");
    expect(await r.queryTransactions({})).toHaveLength(0);
    const rule = (await r.listRecurring())[0];
    await r.setRecurringActive(rule.id, false, "2026-11-30");
    await r.setRecurringActive(rule.id, true, "2027-01-01");
    expect((await r.listRecurring())[0].next_date).toBe("2027-01-05");
  });

  it("import deduplicates", async () => {
    const rows = [
      { date: "2026-11-28", amount: 123450, type: "expense" as const, note: "Lidl" },
      { date: "2026-11-28", amount: 123450, type: "expense" as const, note: "Lidl" },
    ];
    expect(await r.importTransactions(bank, rows)).toEqual({ inserted: 2, skipped: 0 });
    expect(await r.importTransactions(bank, rows)).toEqual({ inserted: 0, skipped: 2 });
  });

  it("backup round trip and delete all", async () => {
    await r.saveTransaction(null, tx({ note: "A" }), "none", "2026-11-30");
    const backup = await r.exportBackup();
    await r.deleteAll();
    expect((await r.getProfile()).onboarded_at).toBeNull();
    expect(await r.listAccounts()).toHaveLength(0);
    await r.restoreBackup(JSON.parse(JSON.stringify(backup)));
    expect(await r.queryTransactions({})).toHaveLength(1);
    expect((await r.listAccounts())[0].balance).toBe(90000);
  });

  it("archiving a category hides its subcategories too", async () => {
    const food = (await r.listCategories()).find((c) => c.name === "Jídlo")!;
    await r.setCategoryArchived(food.id, true);
    expect((await r.listCategories()).filter((c) => c.archived).length).toBe(4);
  });

  it("notifies subscribers on change", async () => {
    let n = 0;
    r.subscribe(() => n++);
    await r.saveTransaction(null, tx(), "none", "2026-11-30");
    expect(n).toBe(1);
  });
});
