"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, List, Menu, Plus, Target } from "lucide-react";

const items = [
  { href: "/", label: "Přehled", icon: Home },
  { href: "/transakce", label: "Transakce", icon: List },
  { href: "/rozpocty", label: "Rozpočty", icon: Target },
  { href: "/vice", label: "Více", icon: Menu },
];

export function BottomNav() {
  // statický export používá koncové lomítko (/transakce/nova/)
  const path = usePathname().replace(/(.)\/$/, "$1");
  // Na formuláři transakce navigaci skryjeme, ať nezakrývá tlačítko Uložit.
  if (path === "/transakce/nova" || path === "/transakce/upravit") return null;
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const link = (i: (typeof items)[number]) => (
    <Link
      key={i.href}
      href={i.href}
      className={`flex flex-1 flex-col items-center gap-1 py-2 text-[11px] transition-colors duration-150 ${active(i.href) ? "text-fg" : "text-faint"}`}
      aria-current={active(i.href) ? "page" : undefined}
    >
      <i.icon size={20} strokeWidth={active(i.href) ? 2 : 1.5} />
      {i.label}
    </Link>
  );
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur" aria-label="Hlavní navigace">
      <div className="mx-auto flex max-w-xl items-end">
        {items.slice(0, 2).map(link)}
        <div className="flex flex-1 justify-center">
          <Link
            href="/transakce/nova"
            className="-mt-5 flex h-13 w-13 items-center justify-center rounded-2xl bg-brand text-brand-fg shadow-[0_2px_8px_rgb(0_0_0/0.12)] transition-transform duration-150 active:scale-95"
            aria-label="Přidat transakci"
          >
            <Plus size={24} strokeWidth={2} />
          </Link>
        </div>
        {items.slice(2).map(link)}
      </div>
    </nav>
  );
}
