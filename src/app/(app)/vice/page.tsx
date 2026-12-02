import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/header";

const links = [
  { href: "/cile", icon: "🐷", label: "Spořicí cíle", text: "Na co šetříš a kolik odkládat" },
  { href: "/analyzy", icon: "📊", label: "Analýzy", text: "Trendy, průměry, kalendář útrat" },
  { href: "/odznaky", icon: "🔥", label: "Série a odznaky", text: "Dny bez zbytečných útrat, úspěchy" },
  { href: "/shrnuti", icon: "🖼️", label: "Měsíc v číslech", text: "Shrnutí měsíce jako obrázek ke sdílení" },
  { href: "/domacnost", icon: "🏡", label: "Sdílená domácnost", text: "Společné finance s partnerem (cloud)" },
  { href: "/dluhy", icon: "🤝", label: "Dluhy a půjčky", text: "Kdo dluží tobě a komu dlužíš ty" },
  { href: "/deleni", icon: "🧾", label: "Dělení útrat", text: "Společné útraty ve skupině" },
  { href: "/podnikani", icon: "💼", label: "Podnikání (OSVČ)", text: "Firemní transakce, štítky, daňový přehled" },
  { href: "/predplatne", icon: "📺", label: "Předplatné", text: "Pravidelné výdaje měsíčně i ročně" },
  { href: "/ucty", icon: "🏦", label: "Účty", text: "Zůstatky, nové účty, archiv" },
  { href: "/kategorie", icon: "🏷️", label: "Kategorie", text: "Vlastní kategorie a podkategorie" },
  { href: "/opakovane", icon: "🔁", label: "Opakované platby", text: "Nájem, výplata, předplatné" },
  { href: "/kurzy", icon: "💱", label: "Kurzy měn", text: "Účty v cizích měnách, kurzy ČNB" },
  { href: "/pravidla", icon: "🪄", label: "Pravidla kategorizace", text: "Automatické zařazení podle popisu" },
  { href: "/import", icon: "📥", label: "Import z banky", text: "Nahrát výpis v CSV" },
  { href: "/nastaveni#zaloha", icon: "💾", label: "Záloha a export", text: "Stáhnout zálohu, export do CSV" },
  { href: "/nastaveni", icon: "⚙️", label: "Nastavení", text: "Měna, vzhled, zámek, soukromí, účet" },
];

export default function MorePage() {
  return (
    <>
      <PageHeader title="Více" />
      <ul className="card divide-y divide-line overflow-hidden">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="flex items-center gap-3 px-4 py-3.5 hover:bg-surface-2">
              <span className="text-2xl" aria-hidden>
                {l.icon}
              </span>
              <span className="flex-1">
                <span className="block font-medium">{l.label}</span>
                <span className="block text-sm text-muted">{l.text}</span>
              </span>
              <ChevronRight size={18} className="text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
