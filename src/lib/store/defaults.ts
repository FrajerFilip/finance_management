import type { Category, CategoryType } from "../types";
import { uuid } from "./repo";

type Def = [name: string, icon: string, color: string, subs?: [string, string][]];

const EXPENSE: Def[] = [
  ["Jídlo", "utensils", "#c0693f", [["Nákupy", "cart"], ["Restaurace", "restaurant"], ["Rozvoz", "delivery"]]],
  ["Bydlení", "home", "#5a6ea3", [["Nájem", "key"], ["Energie", "energy"]]],
  ["Doprava", "bus", "#3b8687", [["MHD", "train"], ["Auto", "car"]]],
  ["Zábava", "ticket", "#a9587a"],
  ["Předplatné", "tv", "#7766a3"],
  ["Zdraví", "health", "#4d875a"],
  ["Oblečení", "shirt", "#837650"],
  ["Vzdělání", "book", "#ab8630"],
  ["Dárky", "gift", "#a8463c"],
  ["Ostatní", "package", "#8f8c85"],
];
const INCOME: Def[] = [
  ["Výplata", "briefcase", "#2b7350"],
  ["Brigáda", "wrench", "#4d875a"],
  ["Podnikání", "trending", "#3b6b4f"],
  ["Ostatní", "coins", "#7aa58a"],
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
