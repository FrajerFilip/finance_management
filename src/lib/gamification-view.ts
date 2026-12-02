import { DEFAULT_WASTEFUL, expandCategories } from "./domain/gamification";
import { toISODate } from "./domain/dates";
import type { Category, Profile } from "./types";

/** Vybrané „zbytečné“ kategorie (výchozí: Zábava, Restaurace, Rozvoz). */
export function wastefulIds(profile: Profile, categories: Category[]): string[] {
  const chosen = profile.settings?.wasteful_category_ids;
  if (chosen) return chosen.filter((id) => categories.some((c) => c.id === id));
  return categories.filter((c) => c.type === "expense" && DEFAULT_WASTEFUL.includes(c.name)).map((c) => c.id);
}

export function wastefulSet(profile: Profile, categories: Category[]) {
  return expandCategories(wastefulIds(profile, categories), categories);
}

/** Začátek počítání série: den onboardingu. */
export function streakStart(profile: Profile, today: string): string {
  return profile.onboarded_at ? toISODate(new Date(profile.onboarded_at)) : today;
}
