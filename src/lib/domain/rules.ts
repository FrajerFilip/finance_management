export interface RuleLike {
  id: string;
  match_text: string;
  category_id: string;
}

/** Malá písmena bez diakritiky a nadbytečných mezer – „ALBERT  Česko“ → „albert cesko“. */
export function normalizeText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Najde kategorii podle pravidel: popis obsahuje text pravidla (bez ohledu na velikost
 * písmen a diakritiku). Při více shodách vyhrává nejdelší (nejkonkrétnější) text.
 */
export function matchRule<R extends RuleLike>(note: string, rules: R[]): R | null {
  const n = normalizeText(note);
  if (!n) return null;
  let best: R | null = null;
  let bestLen = 0;
  for (const r of rules) {
    const m = normalizeText(r.match_text);
    if (m && n.includes(m) && m.length > bestLen) {
      best = r;
      bestLen = m.length;
    }
  }
  return best;
}

/**
 * Návrh textu pravidla z popisu transakce: první „slovo obchodníka“
 * („ALBERT HM 1234 PRAHA“ → „ALBERT“, „Platba kartou: Lidl Praha“ → „Lidl“).
 */
export function suggestRuleText(note: string): string {
  const cleaned = note
    .replace(/^(platba kartou|platba|nákup|nakup|karta|card payment|pos)\s*[:\-]?\s*/i, "")
    .replace(/[0-9*#/\\,.;:()[\]]+/g, " ")
    .trim();
  const words = cleaned.split(/\s+/).filter((w) => w.length >= 2);
  return (words[0] ?? note.trim()).slice(0, 40);
}
