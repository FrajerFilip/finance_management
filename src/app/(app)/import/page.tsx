"use client";

import { PageHeader } from "@/components/header";
import { Skeleton } from "@/components/app-shell";
import { useQuery } from "@/lib/store";
import { CsvImporter } from "./csv-importer";

export default function ImportPage() {
  const { data: accounts } = useQuery((r) => r.listAccounts(), []);
  return (
    <>
      <PageHeader title="Import z banky" back="/vice" />
      <p className="mb-4 text-sm text-muted">
        Stáhni si výpis z internetového bankovnictví ve formátu CSV a nahraj ho sem. Soubor se zpracuje přímo v zařízení. Opakovaný import stejného výpisu nevytvoří duplicity.
      </p>
      {accounts ? <CsvImporter accounts={accounts.map((a) => ({ id: a.id, name: a.name }))} /> : <Skeleton />}
    </>
  );
}
