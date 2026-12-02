"use client";

import { useState } from "react";
import { PageHeader } from "@/components/header";
import { Skeleton } from "@/components/app-shell";
import { repo, useQuery } from "@/lib/store";
import { formatDate, todayISO } from "@/lib/domain/dates";
import { fetchCnbRates } from "@/lib/rates";
import { CLOUD_ENABLED } from "@/lib/supabase/client";

const fmt = (n: number) => n.toLocaleString("cs-CZ", { maximumFractionDigits: 4 });

export default function RatesPage() {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const { data } = useQuery(async (r) => {
    const [profile, accounts, rates, debts, groups] = await Promise.all([r.getProfile(), r.listAccounts({ includeArchived: true }), r.listRates(), r.listDebts(), r.listSplitGroups()]);
    const used = new Set([profile.currency, ...accounts.map((a) => a.currency), ...debts.map((d) => d.currency), ...groups.map((g) => g.currency), ...rates.map((x) => x.currency)]);
    used.delete("CZK");
    return { profile, rates, currencies: [...used].sort() };
  }, []);
  if (!data) return <Skeleton />;
  const { profile, rates, currencies } = data;
  const byCur = new Map(rates.map((r) => [r.currency, r]));

  const loadCnb = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const got = await fetchCnbRates(currencies);
      if (!got.length) throw new Error("ČNB tyto měny nevede");
      await repo().setRates(got);
      setDraft({});
      setMsg({ ok: true, text: `Načteno ${got.length} kurzů z ČNB (${formatDate(got[0].date)}).` });
    } catch {
      setMsg({
        ok: false,
        text: CLOUD_ENABLED
          ? "Kurzy se nepodařilo načíst. Je nasazená funkce cnb-rates v Supabase (viz README)? Kurz můžeš zadat i ručně."
          : "ČNB nedovoluje načítání kurzů přímo z prohlížeče. Zadej kurz ručně (najdeš ho na cnb.cz → Kurzy devizového trhu), nebo zapni cloud, kde se načítají automaticky.",
      });
    } finally {
      setBusy(false);
    }
  };

  const saveManual = async (cur: string) => {
    const v = Number((draft[cur] ?? "").replace(",", ".").replace(/\s/g, ""));
    if (!(v > 0)) return setMsg({ ok: false, text: "Kurz musí být kladné číslo." });
    await repo().setRates([{ currency: cur, rate: v, date: todayISO(), source: "manual" }]);
    setDraft((d) => ({ ...d, [cur]: "" }));
    setMsg({ ok: true, text: `Kurz ${cur} uložen.` });
  };

  return (
    <>
      <PageHeader title="Kurzy měn" back="/vice" />
      <p className="mb-4 text-sm text-muted">
        Hlavní měna je <strong className="text-fg">{profile.currency}</strong>. Součty, grafy a rozpočty se přepočítávají aktuálním kurzem. Kurz se zadává jako počet Kč za 1 jednotku měny (jako kurzovní lístek ČNB).
      </p>
      {currencies.length === 0 ? (
        <div className="card p-5 text-center text-sm text-muted">Všechny účty jsou v Kč. Cizí měnu nastavíš u účtu (Více → Účty → upravit účet).</div>
      ) : (
        <>
          <ul className="card mb-4 divide-y divide-line overflow-hidden">
            {currencies.map((c) => {
              const r = byCur.get(c);
              return (
                <li key={c} className="space-y-2 px-4 py-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold">{c}</span>
                    {r ? (
                      <span className="text-sm">
                        1 {c} = <strong>{fmt(r.rate)} Kč</strong>{" "}
                        <span className="text-muted">
                          · {r.source === "cnb" ? "ČNB" : "ručně"} {formatDate(r.date)}
                        </span>
                      </span>
                    ) : (
                      <span className="text-sm font-semibold text-warn">chybí kurz</span>
                    )}
                  </div>
                  <form
                    className="flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      saveManual(c);
                    }}
                  >
                    <input className="input num py-1.5" inputMode="decimal" placeholder={r ? fmt(r.rate) : "např. 25,10"} value={draft[c] ?? ""} onChange={(e) => setDraft({ ...draft, [c]: e.target.value })} aria-label={`Kurz ${c} v Kč`} />
                    <button className="btn-ghost shrink-0 py-1.5 text-sm">Uložit</button>
                  </form>
                </li>
              );
            })}
          </ul>
          <button className="btn-primary w-full" onClick={loadCnb} disabled={busy}>
            {busy ? "Načítám…" : "Načíst aktuální kurzy ČNB"}
          </button>
        </>
      )}
      {msg && <p className={`mt-3 rounded-xl p-3 text-sm ${msg.ok ? "bg-income/10" : "bg-warn/10"}`}>{msg.text}</p>}
    </>
  );
}
