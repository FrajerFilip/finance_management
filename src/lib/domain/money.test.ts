import { describe, expect, it } from "vitest";
import { centsToInput, formatMoney, parseAmount } from "./money";

describe("parseAmount", () => {
  it.each([
    ["1 234,50", 123450],
    ["1234.5", 123450],
    ["250", 25000],
    ["-250,00", -25000],
    ["1.234,50", 123450],
    ["1,234.50", 123450],
    ["1.234.567", 123456700],
    ["1,234", 123400],
    ["0,05", 5],
    ["250 Kč", 25000],
    ["+12,3", 1230],
    ["−99,90", -9990],
    ["1 000", 100000],
  ])("%s → %d", (input, expected) => {
    expect(parseAmount(input)).toBe(expected);
  });

  it.each(["", "abc", "1,234,5x", "12,345,"])("rejects %s", (input) => {
    expect(parseAmount(input)).toBeNull();
  });

  it("does not lose precision (no floats)", () => {
    expect(parseAmount("0,10")! + parseAmount("0,20")!).toBe(30);
  });
});

describe("formatMoney", () => {
  it("formats Czech style", () => {
    expect(formatMoney(123450).replace(/\s/g, " ")).toBe("1 234,50 Kč");
    expect(formatMoney(-500).replace(/\s/g, " ")).toBe("-5,00 Kč");
  });
});

describe("centsToInput", () => {
  it("round trips", () => {
    expect(centsToInput(123450)).toBe("1234,50");
    expect(centsToInput(1000)).toBe("10");
    expect(parseAmount(centsToInput(-1205))).toBe(-1205);
  });
});
