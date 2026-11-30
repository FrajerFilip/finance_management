import { PageHeader } from "@/components/header";
import { EmptyState } from "@/components/empty-state";

export const metadata = { title: "Rozpočty" };

export default function BudgetsPage() {
  return (
    <>
      <PageHeader title="Rozpočty" />
      <EmptyState icon="🎯" title="Rozpočty po kategoriích už brzy" text="Limity pro kategorie, bezpečná denní útrata a spořicí cíle přibudou v další verzi. Celkový měsíční rozpočet si zatím nastavíš v Nastavení." href="/nastaveni" cta="Nastavit měsíční rozpočet" />
    </>
  );
}
