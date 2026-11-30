import { PageHeader } from "@/components/header";
import { getAccounts } from "@/lib/data";
import { CsvImporter } from "./csv-importer";

export const metadata = { title: "Import CSV" };

export default async function ImportPage() {
  const accounts = await getAccounts();
  return (
    <>
      <PageHeader title="Import z banky" back="/vice" />
      <p className="mb-4 text-sm text-muted">
        Stáhni si výpis z internetového bankovnictví ve formátu CSV a nahraj ho sem. Soubor se zpracuje přímo v telefonu; na server se pošlou jen vybrané řádky. Opakovaný import stejného výpisu nevytvoří duplicity.
      </p>
      <CsvImporter accounts={accounts.map((a) => ({ id: a.id, name: a.name }))} />
    </>
  );
}
