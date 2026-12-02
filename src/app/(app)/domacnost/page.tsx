"use client";

import { Home as HomeIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Copy, RefreshCw, Share2, X } from "lucide-react";
import { PageHeader } from "@/components/header";
import { Skeleton } from "@/components/app-shell";
import { CLOUD_ENABLED, supabase } from "@/lib/supabase/client";
import { household, type HouseholdInfo } from "@/lib/household";

export default function HouseholdPage() {
  if (!CLOUD_ENABLED)
    return (
      <>
        <PageHeader title="Sdílená domácnost" back="/vice" />
        <div className="card space-y-2 p-5 text-center">
          <HomeIcon size={28} strokeWidth={1.5} className="mx-auto text-muted" />
          <p className="font-medium">Sdílení potřebuje cloud</p>
          <p className="text-sm text-muted">
            Teď máš data jen v tomto zařízení, takže je nejde sdílet s dalším člověkem. Po zapnutí cloudu (Supabase, zdarma – postup v README) tu půjde založit domácnost a pozvat partnera nebo spolubydlícího.
          </p>
        </div>
      </>
    );
  return <Household />;
}

function Household() {
  const [info, setInfo] = useState<HouseholdInfo | null | undefined>(undefined);
  const [me, setMe] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("Domácnost");
  const [code, setCode] = useState("");
  const [confirm, setConfirm] = useState<"leave" | "delete" | null>(null);

  const load = useCallback(async () => {
    try {
      setInfo(await household.info());
    } catch (e) {
      setError(e instanceof Error && e.message.includes("household_info") ? "Domácnost není v databázi nastavená – spusť migraci 0004_household.sql (viz README)." : (e as Error).message);
      setInfo(null);
    }
  }, []);
  useEffect(() => {
    load();
    supabase()
      .auth.getUser()
      .then(({ data }) => setMe(data.user?.id ?? null));
  }, [load]);

  const run = async (fn: () => Promise<HouseholdInfo | null | void>) => {
    setBusy(true);
    setError(null);
    try {
      const r = await fn();
      if (r !== undefined) setInfo(r);
      else await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  if (info === undefined) return <Skeleton />;
  const inviteText = info?.invite_code ? `Připoj se k mé domácnosti „${info.name}“ v aplikaci Finance: Více → Sdílená domácnost → kód ${info.invite_code}` : "";

  return (
    <>
      <PageHeader title="Sdílená domácnost" back="/vice" />
      {error && <p className="mb-4 rounded-xl bg-expense/10 p-3 text-sm text-expense">{error}</p>}

      {!info ? (
        <div className="space-y-4">
          <section className="card space-y-3 p-4">
            <h2 className="font-medium">Založit domácnost</h2>
            <p className="text-sm text-muted">Pozvaní členové uvidí a budou moct upravovat tvoje účty, transakce, rozpočty a cíle – budete hospodařit společně.</p>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} aria-label="Název domácnosti" />
            <button className="btn-primary w-full" disabled={busy} onClick={() => run(() => household.create(name))}>
              Založit a získat kód pozvánky
            </button>
          </section>
          <section className="card space-y-3 p-4">
            <h2 className="font-medium">Připojit se k domácnosti</h2>
            <p className="text-sm text-muted">Po připojení uvidíš společná data domácnosti. Tvoje dosavadní data zůstanou uložená, ale do odchodu z domácnosti nebudou vidět.</p>
            <input className="input font-mono uppercase tracking-widest" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={8} placeholder="KÓD" aria-label="Kód pozvánky" />
            <button className="btn-ghost w-full" disabled={busy || code.trim().length < 8} onClick={() => run(() => household.join(code))}>
              Připojit se
            </button>
          </section>
        </div>
      ) : (
        <div className="space-y-4">
          <section className="card space-y-1 p-4">
            <p className="text-sm text-muted">{info.role === "owner" ? "Tvoje domácnost" : "Jsi členem domácnosti"}</p>
            <p className="text-xl font-medium">{info.name}</p>
          </section>

          {info.role === "owner" && info.invite_code && (
            <section className="card space-y-3 p-4">
              <h2 className="font-medium">Pozvat člena</h2>
              <p className="text-sm text-muted">Pošli tento kód. Druhý člověk se zaregistruje a zadá ho ve Více → Sdílená domácnost.</p>
              <p className="rounded-xl bg-surface-2 py-3 text-center font-mono text-2xl font-medium tracking-[0.3em]" aria-label="Kód pozvánky">
                {info.invite_code}
              </p>
              <div className="grid grid-cols-3 gap-2">
                <button className="btn-ghost text-sm" onClick={() => navigator.clipboard?.writeText(info.invite_code!)}>
                  <Copy size={14} /> Kopírovat
                </button>
                <button className="btn-ghost text-sm" onClick={() => (navigator.share ? navigator.share({ text: inviteText }).catch(() => {}) : navigator.clipboard?.writeText(inviteText))}>
                  <Share2 size={14} /> Sdílet
                </button>
                <button className="btn-ghost text-sm" disabled={busy} onClick={() => run(household.regenerate)} title="Starý kód přestane platit">
                  <RefreshCw size={14} /> Nový kód
                </button>
              </div>
            </section>
          )}

          <section className="card p-4">
            <h2 className="mb-2 font-medium">Členové</h2>
            <ul className="divide-y divide-line">
              {info.members.map((m) => (
                <li key={m.user_id} className="flex items-center gap-2 py-2.5 text-sm">
                  <span className="flex-1 truncate">
                    {m.email}
                    {m.user_id === me && <span className="text-muted"> (ty)</span>}
                  </span>
                  {m.owner && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs">vlastník</span>}
                  {info.role === "owner" && !m.owner && (
                    <button className="rounded-full p-1.5 text-muted hover:text-expense" disabled={busy} onClick={() => run(() => household.remove(m.user_id))} aria-label={`Odebrat ${m.email}`}>
                      <X size={16} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>

          {confirm ? (
            <div className="space-y-2 rounded-xl border border-expense/40 p-3">
              <p className="text-sm">
                {confirm === "leave"
                  ? "Po odchodu přestaneš vidět společná data a uvidíš zase svoje vlastní."
                  : "Domácnost se zruší a členové přestanou vidět tvoje data. Tvoje data zůstanou."}
              </p>
              <div className="flex gap-2">
                <button className="btn flex-1 bg-expense text-white" disabled={busy} onClick={() => run(confirm === "leave" ? household.leave : household.remove_all)}>
                  {confirm === "leave" ? "Opustit domácnost" : "Zrušit domácnost"}
                </button>
                <button className="btn-ghost" onClick={() => setConfirm(null)}>
                  Zpět
                </button>
              </div>
            </div>
          ) : (
            <button className="w-full text-sm font-medium text-expense underline" onClick={() => setConfirm(info.role === "owner" ? "delete" : "leave")}>
              {info.role === "owner" ? "Zrušit domácnost" : "Opustit domácnost"}
            </button>
          )}
        </div>
      )}
    </>
  );
}
