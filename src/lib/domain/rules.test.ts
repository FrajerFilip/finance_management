import { describe, expect, it } from "vitest";
import { matchRule, normalizeText, suggestRuleText } from "./rules";

const rules = [
  { id: "1", match_text: "Albert", category_id: "groceries" },
  { id: "2", match_text: "albert drogerie", category_id: "drugstore" },
  { id: "3", match_text: "Lékárna", category_id: "health" },
];

describe("rules", () => {
  it("normalizes case, diacritics and spaces", () => {
    expect(normalizeText("  LÉKÁRNA   Dr.Max ")).toBe("lekarna dr.max");
  });
  it("matches substring regardless of case/diacritics", () => {
    expect(matchRule("ALBERT HM 1234 PRAHA", rules)?.category_id).toBe("groceries");
    expect(matchRule("lekarna u nadrazi", rules)?.category_id).toBe("health");
    expect(matchRule("Lidl", rules)).toBeNull();
    expect(matchRule("", rules)).toBeNull();
  });
  it("longest match wins", () => {
    expect(matchRule("Albert Drogerie Brno", rules)?.category_id).toBe("drugstore");
  });
  it("suggests merchant keyword", () => {
    expect(suggestRuleText("ALBERT HM 1234 PRAHA")).toBe("ALBERT");
    expect(suggestRuleText("Platba kartou: Lidl Praha 5")).toBe("Lidl");
    expect(suggestRuleText("Káva; Mamacoffee")).toBe("Káva");
  });
});
