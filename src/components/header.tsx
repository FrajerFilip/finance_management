"use client";

import Link from "next/link";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { usePrivacy } from "./providers";

export function PrivacyToggle() {
  const { hidden, toggle } = usePrivacy();
  return (
    <button onClick={toggle} className="rounded-full p-2 text-muted hover:bg-surface-2" aria-label={hidden ? "Zobrazit částky" : "Skrýt částky"} title={hidden ? "Zobrazit částky" : "Skrýt částky"}>
      {hidden ? <EyeOff size={20} /> : <Eye size={20} />}
    </button>
  );
}

export function PageHeader({ title, back, action }: { title: string; back?: string; action?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-20 -mx-4 mb-4 flex items-center gap-2 bg-bg/90 px-4 py-3 backdrop-blur">
      {back && (
        <Link href={back} className="-ml-2 rounded-full p-2 hover:bg-surface-2" aria-label="Zpět">
          <ArrowLeft size={20} />
        </Link>
      )}
      <h1 className="flex-1 truncate text-xl font-bold">{title}</h1>
      {action}
      <PrivacyToggle />
    </header>
  );
}
