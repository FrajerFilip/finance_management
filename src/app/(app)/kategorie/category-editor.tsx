"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { saveCategory, useFormAction } from "@/lib/actions";
import { repo } from "@/lib/store";
import { ColorPicker, FieldError, FormError } from "@/components/fields";
import type { Category, CategoryType } from "@/lib/types";

const ICONS = ["🍽️", "🛒", "🏠", "🚌", "🚗", "🎉", "📺", "💊", "👕", "📚", "🎁", "📦", "☕", "🍺", "🐶", "👶", "✈️", "🏋️", "💡", "📱", "💼", "💰", "📈", "🧰"];

export function CategoryEditor({ category, type, parents }: { category?: Category; type?: CategoryType; parents: Category[] }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useFormAction(saveCategory);
  const [icon, setIcon] = useState(category?.icon ?? "📦");
  useEffect(() => {
    if (state?.ok) setOpen(false);
  }, [state]);
  const t = category?.type ?? type ?? "expense";
  const isParentWithChildren = !!category && !category.parent_id;

  return (
    <div>
      {category ? (
        <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-surface-2" aria-expanded={open}>
          <span className="flex h-8 w-8 items-center justify-center rounded-full" style={{ background: category.color + "22" }} aria-hidden>
            {category.icon}
          </span>
          <span className="flex-1">{category.name}</span>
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
                      {p.icon} {p.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <div>
            <span className="label">Ikona</span>
            <div className="flex flex-wrap gap-1">
              {(ICONS.includes(icon) ? ICONS : [icon, ...ICONS]).map((i) => (
                <button
                  type="button"
                  key={i}
                  onClick={() => setIcon(i)}
                  className={`h-9 w-9 rounded-lg text-lg ${icon === i ? "bg-brand/15 ring-2 ring-brand" : "hover:bg-surface-2"}`}
                  aria-pressed={icon === i}
                >
                  {i}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="label">Barva</span>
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
            <button type="button" className="text-sm font-semibold text-muted underline" onClick={() => repo().setCategoryArchived(category.id, !category.archived)}>
              {category.archived ? "Znovu zobrazit" : "Skrýt kategorii (transakce zůstanou)"}
            </button>
          )}
        </form>
      )}
    </div>
  );
}
