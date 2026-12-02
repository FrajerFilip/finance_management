import Link from "next/link";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  Briefcase,
  ChartColumn,
  ChevronRight,
  Flame,
  Handshake,
  HardDriveDownload,
  Home,
  Image as ImageIcon,
  Landmark,
  PiggyBank,
  Repeat,
  Settings,
  Tags,
  Tv,
  Users,
  WandSparkles,
  type LucideIcon,
} from "lucide-react";
import { PageHeader } from "@/components/header";

type Item = { href: string; icon: LucideIcon; label: string; text: string };

// Skupiny podle toho, k čemu slouží – menší mezera uvnitř skupiny, větší mezi nimi.
const groups: { title: string; items: Item[] }[] = [
  {
    title: "Plánování a přehledy",
    items: [
      { href: "/cile", icon: PiggyBank, label: "Spořicí cíle", text: "Na co šetříš a kolik odkládat" },
      { href: "/analyzy", icon: ChartColumn, label: "Analýzy", text: "Trendy, průměry, kalendář útrat" },
      { href: "/shrnuti", icon: ImageIcon, label: "Měsíc v číslech", text: "Shrnutí měsíce ke sdílení" },
      { href: "/odznaky", icon: Flame, label: "Série a odznaky", text: "Dny bez zbytečných útrat" },
      { href: "/predplatne", icon: Tv, label: "Předplatné", text: "Pravidelné výdaje měsíčně i ročně" },
    ],
  },
  {
    title: "Lidé a peníze",
    items: [
      { href: "/dluhy", icon: Handshake, label: "Dluhy a půjčky", text: "Kdo dluží tobě a komu dlužíš ty" },
      { href: "/deleni", icon: Users, label: "Dělení útrat", text: "Společné útraty ve skupině" },
      { href: "/domacnost", icon: Home, label: "Sdílená domácnost", text: "Společné finance s partnerem" },
      { href: "/podnikani", icon: Briefcase, label: "Podnikání", text: "Firemní transakce a daňový přehled" },
    ],
  },
  {
    title: "Správa",
    items: [
      { href: "/ucty", icon: Landmark, label: "Účty", text: "Zůstatky, nové účty, archiv" },
      { href: "/kategorie", icon: Tags, label: "Kategorie", text: "Vlastní kategorie a podkategorie" },
      { href: "/opakovane", icon: Repeat, label: "Opakované platby", text: "Nájem, výplata, předplatné" },
      { href: "/pravidla", icon: WandSparkles, label: "Pravidla kategorizace", text: "Automatické zařazení podle popisu" },
      { href: "/kurzy", icon: ArrowLeftRight, label: "Kurzy měn", text: "Účty v cizích měnách" },
      { href: "/import", icon: ArrowDownToLine, label: "Import z banky", text: "Výpis v CSV" },
      { href: "/nastaveni#zaloha", icon: HardDriveDownload, label: "Záloha a export", text: "Záloha, export do CSV" },
      { href: "/nastaveni", icon: Settings, label: "Nastavení", text: "Měna, vzhled, zámek, účet" },
    ],
  },
];

export default function MorePage() {
  return (
    <>
      <PageHeader title="Více" />
      <div className="space-y-6">
        {groups.map((g) => (
          <section key={g.title}>
            <h2 className="mb-2 px-1 text-sm text-muted">{g.title}</h2>
            <ul className="card divide-y divide-line overflow-hidden">
              {g.items.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="flex items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-surface-2">
                    <l.icon size={18} strokeWidth={1.5} className="shrink-0 text-muted" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block">{l.label}</span>
                      <span className="block truncate text-sm text-muted">{l.text}</span>
                    </span>
                    <ChevronRight size={16} strokeWidth={1.5} className="text-faint" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
