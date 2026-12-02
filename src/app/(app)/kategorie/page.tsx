"use client";

import { PageHeader } from "@/components/header";
import { Skeleton } from "@/components/app-shell";
import { useQuery } from "@/lib/store";
import { CategoryEditor } from "./category-editor";

export default function CategoriesPage() {
  const { data: categories } = useQuery((r) => r.listCategories(), []);
  if (!categories) return <Skeleton />;
  const active = categories.filter((c) => !c.archived);
  const archived = categories.filter((c) => c.archived && !c.parent_id);
  const section = (type: "expense" | "income", title: string) => {
    const mains = active.filter((c) => c.type === type && !c.parent_id);
    return (
      <section className="mb-6">
        <h2 className="mb-2 px-1 font-semibold">{title}</h2>
        <ul className="card divide-y divide-line overflow-hidden">
          {mains.map((c) => (
            <li key={c.id}>
              <CategoryEditor category={c} parents={mains} />
              {active
                .filter((s) => s.parent_id === c.id)
                .map((s) => (
                  <div key={s.id} className="pl-8">
                    <CategoryEditor category={s} parents={mains} />
                  </div>
                ))}
            </li>
          ))}
        </ul>
        <div className="mt-2">
          <CategoryEditor type={type} parents={mains} />
        </div>
      </section>
    );
  };
  return (
    <>
      <PageHeader title="Kategorie" back="/vice" />
      {section("expense", "Výdaje")}
      {section("income", "Příjmy")}
      {archived.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-muted">Skryté kategorie ({archived.length})</summary>
          <ul className="card mt-2 divide-y divide-line overflow-hidden opacity-70">
            {archived.map((c) => (
              <li key={c.id}>
                <CategoryEditor category={c} parents={[]} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
