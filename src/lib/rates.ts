import { parseCnbRates } from "./domain/currency";
import { CLOUD_ENABLED, SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabase/client";
import type { ExchangeRate } from "./types";

const CNB_DIRECT = "https://www.cnb.cz/cs/financni-trhy/devizovy-trh/kurzy-devizoveho-trhu/kurzy-devizoveho-trhu/denni_kurz.txt";

/** Odkud načítat kurzovní lístek: vlastní URL > Supabase Edge Function > přímo ČNB. */
function sources(): { url: string; headers?: Record<string, string> }[] {
  const out: { url: string; headers?: Record<string, string> }[] = [];
  if (process.env.NEXT_PUBLIC_RATES_URL) out.push({ url: process.env.NEXT_PUBLIC_RATES_URL });
  if (CLOUD_ENABLED) out.push({ url: `${SUPABASE_URL}/functions/v1/cnb-rates`, headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } });
  out.push({ url: CNB_DIRECT });
  return out;
}

/** Načte aktuální kurzy ČNB pro zadané měny. Vyhodí chybu, když žádný zdroj nefunguje. */
export async function fetchCnbRates(currencies: string[]): Promise<ExchangeRate[]> {
  let lastError: unknown = null;
  for (const s of sources()) {
    try {
      const res = await fetch(s.url, { headers: s.headers });
      if (!res.ok) throw new Error(String(res.status));
      const { date, rates } = parseCnbRates(await res.text());
      if (!rates.size) throw new Error("prázdný kurzovní lístek");
      return currencies.filter((c) => rates.has(c)).map((c) => ({ currency: c, rate: rates.get(c)!, date: date ?? new Date().toISOString().slice(0, 10), source: "cnb" as const }));
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Kurzy se nepodařilo načíst");
}
