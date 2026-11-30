import type { Category, CategoryType } from "../types";
import { uuid } from "./repo";

type Def = [name: string, icon: string, color: string, subs?: [string, string][]];

const EXPENSE: Def[] = [
  ["Jídlo", "🍽️", "#f97316", [["Nákupy", "🛒"], ["Restaurace", "🍝"], ["Rozvoz", "🛵"]]],
  ["Bydlení", "🏠", "#8b5cf6", [["Nájem", "🔑"], ["Energie", "💡"]]],
  ["Doprava", "🚌", "#0ea5e9", [["MHD", "🚇"], ["Auto", "🚗"]]],
  ["Zábava", "🎉", "#ec4899"],
  ["Předplatné", "📺", "#6366f1"],
  ["Zdraví", "💊", "#10b981"],
  ["Oblečení", "👕", "#14b8a6"],
  ["Vzdělání", "📚", "#eab308"],
  ["Dárky", "🎁", "#ef4444"],
  ["Ostatní", "📦", "#64748b"],
];
const INCOME: Def[] = [
  ["Výplata", "💼", "#16a34a"],
  ["Brigáda", "🧰", "#22c55e"],
  ["Podnikání", "📈", "#15803d"],
  ["Ostatní", "💰", "#4ade80"],
];

/** Výchozí kategorie – stejné jako v SQL migraci (seed_default_categories). */
export function defaultCategories(): Category[] {
  const out: Category[] = [];
  const add = (defs: Def[], type: CategoryType) => {
    for (const [name, icon, color, subs] of defs) {
      const id = uuid();
      out.push({ id, parent_id: null, name, type, icon, color, archived: false });
      for (const [sn, si] of subs ?? []) out.push({ id: uuid(), parent_id: id, name: sn, type, icon: si, color, archived: false });
    }
  };
  add(EXPENSE, "expense");
  add(INCOME, "income");
  return out;
}
