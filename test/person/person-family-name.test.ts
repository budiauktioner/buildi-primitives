import { describe, expect, it } from "vitest";
import { PersonFamilyName } from "../../src/person/index.js";

describe("PersonFamilyName", () => {
  it("parses simple family name", () => {
    expect(PersonFamilyName.tryParse("Andersson")!.value).toBe("Andersson");
  });

  it("normalizes uniform-case input", () => {
    expect(PersonFamilyName.tryParse("ANDERSSON")!.value).toBe("Andersson");
    expect(PersonFamilyName.tryParse("andersson")!.value).toBe("Andersson");
  });

  it("preserves mixed case", () => {
    expect(PersonFamilyName.tryParse("McDonald")!.value).toBe("McDonald");
    expect(PersonFamilyName.tryParse("von Trapp")!.value).toBe("von Trapp");
  });

  it("rejects invalid", () => {
    expect(PersonFamilyName.tryParse(null)).toBeNull();
    expect(PersonFamilyName.tryParse("")).toBeNull();
    expect(PersonFamilyName.tryParse("123")).toBeNull();
  });

  it("isNormalized true for normalized form", () => {
    expect(PersonFamilyName.isNormalized("Andersson")).toBe(true);
    expect(PersonFamilyName.isNormalized("andersson")).toBe(false);
  });

  it("accepts single-letter family name", () => {
    const r = PersonFamilyName.tryParse("B");
    expect(r).not.toBeNull();
    expect(r!.value).toBe("B");
    expect(PersonFamilyName.isValid("B")).toBe(true);
    expect(PersonFamilyName.normalize("b")).toBe("B");
  });

  it.each([
    ["S:t Exempel", "S:t Exempel"],
    ["S:T Exempel", "S:T Exempel"],
    ["S:T EXEMPEL", "S:t Exempel"],
    ["s:t exempel", "S:t Exempel"],
    ["S:a Provberg", "S:a Provberg"],
    ["Exempel-S:t Testsson", "Exempel-S:t Testsson"],
    ["  S:t Exempel  ", "S:t Exempel"],
    ["O'Exempel S:t Testsson", "O'Exempel S:t Testsson"],
    ["'t Exempel", "'t Exempel"],
  ])("accepts colon abbreviation in %s", (input, expected) => {
    expect(PersonFamilyName.isValid(input)).toBe(true);
    expect(PersonFamilyName.tryParse(input)!.value).toBe(expected);
    expect(PersonFamilyName.normalize(input)).toBe(expected);
    expect(PersonFamilyName.format(input)).toBe(expected);
  });

  it.each([
    ":",
    "S:",
    ":t Exempel",
    "S: t Exempel",
    "S :t Exempel",
    "S::t Exempel",
    "Exempel-:t Testsson",
    "S':t Exempel",
    "Exempel':t",
    "'':t Exempel",
    "S:'t Exempel",
    "S:-t Exempel",
  ])("rejects misplaced colon in %s", (input) => {
    expect(PersonFamilyName.isValid(input)).toBe(false);
    expect(PersonFamilyName.tryParse(input)).toBeNull();
    expect(PersonFamilyName.normalize(input)).toBeNull();
    expect(PersonFamilyName.format(input, { fallbackToTrimmedInputWhenInvalid: true })).toBe(
      input.trim(),
    );
  });
});
