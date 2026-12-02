import { beforeEach, describe, expect, it } from "vitest";
import { LocalRepo, memoryPersistence, type LocalState } from "./local";
import { splitEqually } from "../domain/split";

let r: LocalRepo;
let bank: string;
let eur: string;

beforeEach(async () => {
  r = new LocalRepo(memoryPersistence());
  await r.completeOnboarding({ currency: "CZK", account_name: "Banka", account_type: "checking", initial_balance: 1000000, monthly_income: null, monthly_budget: null });
  await r.saveAccount(null, { name: "Revolut EUR", type: "checking", initial_balance: 0, color: "#000000" });
  [bank, eur] = (await r.listAccounts()).map((a) => a.id);
});

describe("LocalRepo – Fáze 3", () => {
  it("settings merge", async () => {
    await r.updateSettings({ business_mode: true });
    await r.updateSettings({ wasteful_category_ids: ["x"] });
    expect((await r.getProfile()).settings).toEqual({ business_mode: true, wasteful_category_ids: ["x"] });
  });

  it("debts with payments, close, delete cascades", async () => {
    const id = await r.saveDebt(null, { direction: "owed_to_me", person: "Petr", title: "Koncert", amount: 150000, currency: "CZK", date: "2026-11-01", due_date: "2026-12-31" });
    await r.addDebtPayment(id, 50000, "2026-12-01", "");
    await r.addDebtPayment(id, 20000, "2026-12-02", "hotově");
    expect((await r.listDebts())[0].paid).toBe(70000);
    await expect(r.addDebtPayment(id, -5, "2026-12-02", "")).rejects.toThrow();
    await r.setDebtClosed(id, true);
    expect((await r.listDebts())[0].closed).toBe(true);
    await r.deleteDebt(id);
    expect(await r.listDebtPayments(id)).toEqual([]);
  });

  it("split groups: entries validated, members with entries cannot be removed", async () => {
    const g = await r.saveSplitGroup(null, { name: "Chata", members: [{ id: "a", name: "Petr" }, { id: "b", name: "Jana" }], currency: "CZK" });
    await r.addSplitEntry({ group_id: g, kind: "expense", title: "Nákup", amount: 90000, date: "2026-12-01", paid_by: "me", shares: splitEqually(90000, ["me", "a", "b"]) });
    await expect(r.addSplitEntry({ group_id: g, kind: "expense", title: "x", amount: 100, date: "2026-12-01", paid_by: "me", shares: [{ member_id: "a", amount: 99 }] })).rejects.toThrow();
    await expect(r.addSplitEntry({ group_id: g, kind: "expense", title: "x", amount: 100, date: "2026-12-01", paid_by: "zz", shares: [{ member_id: "a", amount: 100 }] })).rejects.toThrow();
    await expect(r.saveSplitGroup(g, { name: "Chata", members: [{ id: "a", name: "Petr" }], currency: "CZK" })).rejects.toThrow(/Jana/);
    await r.saveSplitGroup(g, { name: "Chata 2026", members: [{ id: "a", name: "Petr" }, { id: "b", name: "Jana" }, { id: "c", name: "Ota" }], currency: "CZK" });
    expect((await r.listSplitGroups())[0].members).toHaveLength(3);
    expect(await r.listSplitEntries(g)).toHaveLength(1);
    await r.deleteSplitGroup(g);
    expect(await r.listSplitEntries(g)).toEqual([]);
  });

  it("business flag, tags and filters", async () => {
    const base = { account_id: bank, transfer_account_id: null, category_id: null, date: "2026-12-01" };
    await r.saveTransaction(null, { ...base, type: "income", amount: 5000000, note: "Faktura 2026-12", business: true, tags: ["faktura"] }, "none", "2026-12-02");
    await r.saveTransaction(null, { ...base, type: "expense", amount: 10000, note: "Oběd" }, "none", "2026-12-02");
    expect(await r.queryTransactions({ business: true })).toHaveLength(1);
    expect(await r.queryTransactions({ business: false })).toHaveLength(1);
    expect((await r.queryTransactions({ tag: "faktura" }))[0].note).toBe("Faktura 2026-12");
  });

  it("transfer between currencies credits transfer_amount", async () => {
    await r.saveTransaction(null, { type: "transfer", amount: 250000, transfer_amount: 10000, account_id: bank, transfer_account_id: eur, category_id: null, date: "2026-12-01", note: "" }, "none", "2026-12-02");
    const [b, e] = await r.listAccounts();
    expect(b.balance).toBe(1000000 - 250000);
    expect(e.balance).toBe(10000);
  });

  it("rates: one current rate per currency", async () => {
    await r.setRates([{ currency: "EUR", rate: 25.1, date: "2026-12-01", source: "manual" }]);
    await r.setRates([{ currency: "EUR", rate: 25.3, date: "2026-12-02", source: "cnb" }, { currency: "USD", rate: 23.4, date: "2026-12-02", source: "cnb" }]);
    expect(await r.listRates()).toEqual([
      { currency: "EUR", rate: 25.3, date: "2026-12-02", source: "cnb" },
      { currency: "USD", rate: 23.4, date: "2026-12-02", source: "cnb" },
    ]);
    await expect(r.setRates([{ currency: "GBP", rate: 0, date: "2026-12-02", source: "manual" }])).rejects.toThrow();
  });

  it("backup v3 round trip; phase 2 state upgraded", async () => {
    const id = await r.saveDebt(null, { direction: "i_owe", person: "Máma", title: "", amount: 100, currency: "CZK", date: "2026-12-01", due_date: null });
    await r.addDebtPayment(id, 40, "2026-12-01", "");
    await r.setRates([{ currency: "EUR", rate: 25, date: "2026-12-01", source: "manual" }]);
    const b = await r.exportBackup();
    expect(b.version).toBe(3);
    await r.deleteAll();
    await r.restoreBackup(JSON.parse(JSON.stringify(b)));
    expect((await r.listDebts())[0].paid).toBe(40);
    expect(await r.listRates()).toHaveLength(1);

    const legacy = JSON.parse(JSON.stringify({ ...b, debts: undefined, debt_payments: undefined, split_groups: undefined, split_entries: undefined, rates: undefined, profile: { id: "local", ...b.profile } })) as LocalState;
    const r2 = new LocalRepo(memoryPersistence(legacy));
    expect(await r2.listDebts()).toEqual([]);
    expect(await r2.listSplitGroups()).toEqual([]);
  });
});
