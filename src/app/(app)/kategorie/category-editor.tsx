"use client";

import { CATEGORY_ICON_CHOICES, CatIcon, IconBox, iconKey } from "@/lib/icons";
import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { saveCategory, useFormAction } from "@/lib/actions";
import { repo } from "@/lib/store";
import { ColorPicker, FieldError, FormError } from "@/components/fields";
import type { Category, CategoryType } from "@/lib/types";

export function CategoryEditor({ category, type, parents }: { category?: Category; type?: CategoryType; parents: Category[] }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useFormAction(saveCategory);
  const [icon, setIcon] = useState(iconKey(category?.icon ?? "package"));
  useEffect(() => {
    if (state?.ok) setOpen(false);
  }, [state]);
  const t = category?.type ?? type ?? "expense";
  const isParentWithChildren = !!category && !category.parent_id;

  return (
    <div>
      {category ? (
        <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-surface-2" aria-expanded={open}>
          <IconBox icon={category.icon} size={32} />
          <span className="flex-1">{category.name}</span>
          <span className="h-2 w-2 rounded-full" style={{ background: category.color }} aria-label="Barva v grafech" />
        </button>
      ) : (
        !open && (
          <button onClick={() => setOpen(true)} className="btn-ghost w-full text-sm">
            <Plus size={16} /> Nová kategorie
          </button>
        )
      )}
      {open && (
        <form action={action} className={`space-y-3 p-4 ${category ? "border-t border-line" : "card"}`}>
          {category && <input type="hidden" name="id" value={category.id} />}
          <input type="hidden" name="type" value={t} />
          <input type="hidden" name="icon" value={icon} />
          <label className="block">
            <span className="label">Název</span>
            <input className="input" name="name" defaultValue={category?.name ?? ""} required autoFocus maxLength={40} />
            <FieldError state={state} name="name" />
          </label>
          {!(isParentWithChildren && category) && (
            <label className="block">
              <span className="label">Nadřazená kategorie</span>
              <select className="input" name="parent_id" defaultValue={category?.parent_id ?? ""}>
                <option value="">— žádná (hlavní kategorie) —</option>
                {parents
                  .filter((p) => p.id !== category?.id)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <div>
            <span className="label">Ikona</span>
            <div className="flex flex-wrap gap-1">
              {CATEGORY_ICON_CHOICES.map((i) => (
                <button
                  type="button"
                  key={i}
                  onClick={() => setIcon(i)}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors duration-150 ${icon === i ? "bg-brand/10 text-brand ring-1 ring-brand" : "text-muted hover:bg-surface-2"}`}
                  aria-pressed={icon === i}
                  aria-label={i}
                >
                  <CatIcon icon={i} />
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="label">Barva v grafech</span>
            <ColorPicker name="color" defaultValue={category?.color ?? "#1f5c4a"} />
          </div>
          <FormError state={state} />
          <div className="flex gap-2">
            <button className="btn-primary flex-1" disabled={pending}>
              Uložit
            </button>
            <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>
              Zavřít
            </button>
          </div>
          {category && (
            <button type="button" className="text-sm font-medium text-muted underline" onClick={() => repo().setCategoryArchived(category.id, !category.archived)}>
              {category.archived ? "Znovu zobrazit" : "Skrýt kategorii (transakce zůstanou)"}
            </button>
          )}
        </form>
      )}
    </div>
  );
}
