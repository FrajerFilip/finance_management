import Link from "next/link";

/** Upozornění, že součty neobsahují částky v měnách bez zadaného kurzu. */
export function MissingRates({ currencies }: { currencies: string[] }) {
  if (currencies.length === 0) return null;
  return (
    <Link href="/kurzy" className="mb-4 block rounded-2xl border border-warn/40 bg-warn/10 p-3 text-sm">
      ⚠️ Chybí kurz pro <strong>{currencies.join(", ")}</strong> – součty tyto částky nezahrnují. <span className="font-semibold text-brand">Doplnit kurz</span>
    </Link>
  );
}
