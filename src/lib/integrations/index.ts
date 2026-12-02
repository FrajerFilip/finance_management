/**
 * Místo pro placené integrace Fáze 3 (ve specifikaci označené jako placené). Zatím NEJSOU implementované
 * a v UI se nezobrazují – zapnou se až přepínačem v `features.ts` a doplněním
 * implementace, která poběží na serveru (např. Supabase Edge Function), aby
 * placené klíče nikdy nebyly v prohlížeči.
 */
import { features } from "../features";
import type { Transaction } from "../types";

/** AI asistent: dotazy v přirozeném jazyce nad vlastními daty a tipy na úspory. */
export interface AssistantProvider {
  ask(question: string, context: { currency: string; from: string; to: string }): Promise<{ answer: string }>;
  savingTips(): Promise<string[]>;
}

/** Napojení na banku přes PSD2 agregátor (GoCardless Bank Account Data, Salt Edge…). */
export interface BankSyncProvider {
  /** Vrátí URL, kam uživatele přesměrovat k udělení souhlasu v bance. */
  connect(institutionId: string, redirectUrl: string): Promise<{ consentUrl: string }>;
  /** Stáhne nové pohyby; do aplikace se zapíší stejně jako import CSV (s deduplikací). */
  fetchTransactions(accountRef: string, since: string): Promise<Pick<Transaction, "date" | "amount" | "type" | "note">[]>;
}

class NotConfigured extends Error {
  constructor(what: string) {
    super(`${what} není nastavený – jde o placenou službu (viz DECISIONS.md, Fáze 3).`);
  }
}

export function assistant(): AssistantProvider | null {
  if (!features.aiAssistant) return null;
  throw new NotConfigured("AI asistent");
}

export function bankSync(): BankSyncProvider | null {
  if (!features.bankSync) return null;
  throw new NotConfigured("Napojení na banku");
}
