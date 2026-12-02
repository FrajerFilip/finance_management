"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download, Share2 } from "lucide-react";
import { useTheme } from "next-themes";
import { PageHeader } from "@/components/header";
import { Skeleton } from "@/components/app-shell";
import { MonthSwitcher, monthTitle } from "@/components/month-switcher";
import { useQuery } from "@/lib/store";
import { monthRange, todayISO } from "@/lib/domain/dates";
import { formatMoney } from "@/lib/domain/money";
import { monthSummary, type MonthSummary } from "@/lib/domain/summary";
import { canvasToBlob, drawSummary, ensureFonts, type SummaryImage } from "@/lib/summary-image";
import type { Category } from "@/lib/types";
import { moneyContext } from "@/lib/money-view";

export default function SummaryPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Summary />
    </Suspense>
  );
}

function Summary() {
  const today = todayISO();
  // výchozí: minulý (ukončený) měsíc
  const param = useSearchParams().get("mesic");
  const month = param && /^\d{4}-(0[1-9]|1[0-2])$/.test(param) ? param : monthRange(today, -1).start.slice(0, 7);
  const [hide, setHide] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { resolvedTheme } = useTheme();

  const { data } = useQuery(
    async (r) => {
      const prev = monthRange(month + "-01", -1);
      const end = monthRange(month + "-01").end;
      const [profile, categories, raw, accounts, rates] = await Promise.all([r.getProfile(), r.listCategories(), r.queryTransactions({ from: prev.start, to: end }), r.listAccounts({ includeArchived: true }), r.listRates()]);
      const { txs } = moneyContext(profile.currency, accounts, rates).inBase(raw);
      return { profile, categories, summary: monthSummary(txs, categories, month, today) };
    },
    [month],
  );

  useEffect(() => {
    if (!data || !canvas.current) return;
    let alive = true;
    ensureFonts().then(() => {
      if (!alive || !canvas.current) return;
      drawSummary(canvas.current, toImage(data.summary, data.categories, data.profile.currency, hide, resolvedTheme === "dark"));
      setUrl(canvas.current.toDataURL("image/png"));
    });
    return () => {
      alive = false;
    };
  }, [data, hide, resolvedTheme]);

  if (!data) return <Skeleton />;
  const file = async () => new File([await canvasToBlob(canvas.current!)], `muj-mesic-${month}.png`, { type: "image/png" });

  const share = async () => {
    setMsg(null);
    try {
      const f = await file();
      if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], title: `${monthTitle(month)} v číslech` });
      else download(f);
    } catch (e) {
      if ((e as Error).name !== "AbortError") setMsg("Sdílení se nepodařilo – obrázek si můžeš stáhnout.");
    }
  };
  const download = (f: File) => {
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(f), download: f.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <>
      <PageHeader title="Měsíc v číslech" back="/vice" />
      <div className="card mb-4 px-2 py-1">
        <MonthSwitcher month={month} today={today} path="/shrnuti" />
      </div>
      <canvas ref={canvas} className="hidden" aria-hidden />
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={`Shrnutí: ${monthTitle(month)} v číslech`} className={`mb-4 w-full rounded-2xl border border-line ${hide ? "" : "money"}`} />
      ) : (
        <div className="mb-4 aspect-[4/5] rounded-2xl bg-surface-2" />
      )}
      <label className="mb-4 flex items-center justify-between gap-3 text-sm">
        <span>
          <span className="block font-medium">Bez částek</span>
          <span className="block text-muted">Na obrázku budou jen procenta a počty – vhodné ke sdílení</span>
        </span>
        <input type="checkbox" className="h-5 w-5 accent-[var(--brand)]" checked={hide} onChange={(e) => setHide(e.target.checked)} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <button className="btn-primary" onClick={share}>
          <Share2 size={16} /> Sdílet
        </button>
        <button className="btn-ghost" onClick={async () => download(await file())}>
          <Download size={16} /> Stáhnout
        </button>
      </div>
      {msg && <p className="mt-2 text-sm text-expense">{msg}</p>}
      <p className="mt-4 text-xs text-muted">Obrázek se vytváří jen v tomto zařízení. Nic se neposílá na server, dokud ho sám/sama nesdílíš.</p>
    </>
  );
}

function toImage(s: MonthSummary, categories: Category[], currency: string, hide: boolean, dark: boolean): SummaryImage {
  const m = (v: number) => formatMoney(v, currency);
  const cat = s.topCategory ? categories.find((c) => c.id === s.topCategory!.id) : undefined;
  const pct = (v: number | null) => (v === null ? "–" : `${v.toLocaleString("cs-CZ")} %`);
  const change = s.expenseChange === null ? "–" : `${s.expenseChange > 0 ? "+" : ""}${s.expenseChange.toLocaleString("cs-CZ")} %`;
  return {
    subtitle: "Můj měsíc v číslech",
    title: monthTitle(s.month),
    hero: hide ? { label: "Míra úspor", value: pct(s.savingsRate) } : { label: s.saved >= 0 ? "Ušetřeno" : "Přečerpáno", value: m(Math.abs(s.saved)) },
    tiles: [
      hide ? { label: "Výdaje proti minulému měsíci", value: change } : { label: "Příjmy", value: m(s.income) },
      hide ? { label: "Počet transakcí", value: String(s.transactions) } : { label: "Výdaje", value: m(s.expense), sub: s.expenseChange === null ? undefined : `${change} proti minulému měsíci` },
      { label: "Nejvíc šlo na", value: cat ? cat.name : "–", sub: s.topCategory ? `${s.topCategory.share} % výdajů` : undefined },
      hide ? { label: "Dny bez útraty", value: `${s.noSpendDays} z ${s.daysCounted}` } : { label: "Míra úspor", value: pct(s.savingsRate) },
      hide ? { label: "Míra úspor", value: pct(s.savingsRate) } : { label: "Dny bez útraty", value: `${s.noSpendDays} z ${s.daysCounted}` },
      hide ? { label: "Největší výdaj", value: s.biggest ? (s.biggest.note || "bez popisu").slice(0, 22) : "–" } : { label: "Největší výdaj", value: s.biggest ? m(s.biggest.amount) : "–", sub: s.biggest?.note?.slice(0, 30) },
    ],
    footer: "Vytvořeno v aplikaci Finance",
    dark,
  };
}
