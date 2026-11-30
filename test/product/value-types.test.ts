import { describe, expect, it } from "vitest";
import * as product from "../../src/product/index.js";
import { PrimitivesDefaults } from "../../src/primitives-defaults.js";
import { TextMatchConfidence } from "../../src/text-scanning/text-match-confidence.js";
import vectors from "./value-dotnet-vectors.json" with { type: "json" };

/**
 * The Product types that carry a structured value rather than a name from a closed
 * set: capacities, identifiers, sizes and colors. Inputs come from the .NET suite's
 * own inline data, expanded into casing and spacing variants, and every expectation
 * was captured by running the .NET implementation over them.
 */

interface Case {
  input: string;
  valid: boolean;
  isValid: boolean;
  format: string | null;
  formatFallback: string | null;
  normalize: string | null;
  normalizeFallback: string | null;
  isNormalized: boolean;
  toString?: string;
  toNormalizedString?: string;
  toNaturalString?: string;
  masked?: string;
  properties?: Record<string, string | number | boolean | null>;
}

interface ScanCase {
  text: string;
  candidates: {
    text: string;
    start: number;
    length: number;
    normalized: string;
    formatted: string;
    masked: string;
    typeName: string;
    category: string;
    confidence: string;
  }[];
}

interface TypeVectors {
  typeInfo: { englishName: string; localizedName: string; emoji: string; sources: string[] };
  properties: { name: string; type: string; nullable: boolean }[];
  hasMask: boolean;
  cases: Case[];
  scans: ScanCase[];
}

interface ValueType {
  typeInfo: { englishName: string; localizedName: string; emoji: string; sources: string[] };
  tryParse(input: string | null | undefined): Record<string, unknown> | null;
  parse(input: string): Record<string, unknown>;
  isValid(input: string | null | undefined): boolean;
  format(input: string | null | undefined, options?: Record<string, unknown>): string | null;
  normalize(input: string | null | undefined, options?: Record<string, unknown>): string | null;
  isNormalized(input: string | null | undefined): boolean;
  findCandidatesInText?(text: string): readonly Record<string, unknown>[];
}

const exported = product as unknown as Record<string, unknown>;
const allVectors = vectors as unknown as Record<string, TypeVectors>;

const camel = (name: string): string => name.charAt(0).toLowerCase() + name.slice(1);

/** Where a C# name only exists to dodge a type-name collision, TypeScript uses the plain one. */
const PROPERTY_ALIASES: Record<string, Record<string, string>> = {
  BatteryCapacity: { EnergyValue: "energy" },
};

/** Properties that hold another primitive rather than a scalar are checked via its string form. */
const NESTED_PROPERTY_TYPES = new Set([
  "Color",
  "DataSize",
  "ElectricCharge",
  "Energy",
  "Frequency",
  "Length",
  "OperatingSystemName",
  "OperatingSystemVersion",
]);

const DOTNET_TYPE_NAME = /^<>z__|^System\./u;

/** Types the probe writes as strings but TypeScript exposes as plain numbers. */
const NUMERIC_STRING_TYPES = new Set(["Byte", "Decimal", "Int64"]);

/** Nested C# enums are const objects in TypeScript, so members compare by name. */
const NESTED_ENUM_TYPES = new Set([
  "ClothingSizeSystem",
  "HsCodeLevel",
  "OperatingSystemFamily",
  "ShoeSizeSystem",
]);

/** The .NET run that produced these vectors used the invariant English culture. */
const inEnglish = <T>(run: () => T): T => {
  PrimitivesDefaults.uiCulture = "en-US";
  try {
    return run();
  } finally {
    PrimitivesDefaults.reset();
  }
};

/** Types still waiting for a port; the list shrinks to empty as the namespace is finished. */
const NOT_YET_PORTED: string[] = [];

const ported = Object.keys(allVectors).filter((name) => exported[name] !== undefined);

it("has ported every Product value type that is not on the waiting list", () => {
  const expected = Object.keys(allVectors).filter((name) => !NOT_YET_PORTED.includes(name));
  expect(ported).toEqual(expected);
});

describe.each(ported)("%s against .NET vectors", (typeName) => {
  const data = allVectors[typeName]!;
  const type = exported[typeName] as ValueType;
  const mask = exported[`mask${typeName}`] as ((value: unknown) => string) | undefined;

  it("exposes the same type info", () => {
    expect(type.typeInfo.englishName).toBe(data.typeInfo.englishName);
    expect(type.typeInfo.localizedName).toBe(data.typeInfo.localizedName);
    expect(type.typeInfo.emoji).toBe(data.typeInfo.emoji);
    expect([...type.typeInfo.sources]).toEqual(data.typeInfo.sources);
  });

  if (data.hasMask) {
    it("exposes a masking helper", () => {
      expect(mask).toBeTypeOf("function");
    });
  }

  it.each(data.cases.map((c) => [c.input, c] as const))("parses %j like .NET", (_input, vector) => {
    inEnglish(() => {
      const parsed = type.tryParse(vector.input);

      expect(parsed !== null).toBe(vector.valid);
      expect(type.isValid(vector.input)).toBe(vector.isValid);
      expect(type.format(vector.input)).toBe(vector.format);
      expect(type.format(vector.input, { fallbackToTrimmedInputWhenInvalid: true })).toBe(
        vector.formatFallback,
      );
      expect(type.normalize(vector.input)).toBe(vector.normalize);
      expect(type.normalize(vector.input, { fallbackToTrimmedInputWhenInvalid: true })).toBe(
        vector.normalizeFallback,
      );
      expect(type.isNormalized(vector.input)).toBe(vector.isNormalized);

      if (parsed === null) {
        expect(() => type.parse(vector.input)).toThrow();
        return;
      }

      expect(String(parsed)).toBe(vector.toString);
      if (vector.toNormalizedString !== undefined) {
        expect((parsed.toNormalizedString as () => string).call(parsed)).toBe(
          vector.toNormalizedString,
        );
      }
      if (vector.toNaturalString !== undefined) {
        expect((parsed.toNaturalString as () => string).call(parsed)).toBe(vector.toNaturalString);
      }
      if (vector.masked !== undefined && mask) {
        expect(mask(parsed)).toBe(vector.masked);
      }

      for (const prop of data.properties) {
        const expected = vector.properties?.[prop.name];
        const actual = parsed[PROPERTY_ALIASES[typeName]?.[prop.name] ?? camel(prop.name)];
        if (expected === undefined) continue;

        if (Array.isArray(expected)) {
          expect(actual).toEqual(expected);
        } else if (typeof expected === "string" && DOTNET_TYPE_NAME.test(expected)) {
          // The probe rendered collection properties through ToString, which yields a
          // .NET type name instead of the elements; only the shape survives.
          expect(Array.isArray(actual)).toBe(true);
        } else if (expected === null) {
          expect(actual ?? null).toBeNull();
        } else if (NESTED_PROPERTY_TYPES.has(prop.type)) {
          expect(String(actual)).toBe(expected);
        } else if (NESTED_ENUM_TYPES.has(prop.type)) {
          const members = exported[prop.type] as Record<string, number>;
          expect(actual).toBe(members[expected as string]);
        } else if (typeof actual === "bigint") {
          expect(actual.toString()).toBe(String(expected));
        } else if (NUMERIC_STRING_TYPES.has(prop.type)) {
          // .NET keeps the scale of a decimal, so 3.5 GHz reads back as 3500000000.0 hertz, and
          // numeric strings exposed as numbers compare by magnitude.
          expect(Number(actual)).toBeCloseTo(Number(expected), 9);
        } else {
          expect(actual ?? null).toBe(expected);
        }
      }
    });
  });

  it("treats null and undefined as invalid", () => {
    expect(type.tryParse(null)).toBeNull();
    expect(type.tryParse(undefined)).toBeNull();
    expect(type.isValid(null)).toBe(false);
    expect(type.format(null)).toBeNull();
    expect(type.normalize(null)).toBeNull();
    expect(type.isNormalized(null)).toBe(false);
  });

  if (data.scans.length > 0) {
    it.each(data.scans.map((s) => [s.text, s] as const))("scans %j like .NET", (_text, scan) => {
      const found = inEnglish(() => type.findCandidatesInText!(scan.text));
      expect(found.map((c) => c.originalText)).toEqual(scan.candidates.map((c) => c.text));

      for (const [index, expected] of scan.candidates.entries()) {
        const candidate = found[index]!;
        expect(candidate.startIndex).toBe(expected.start);
        expect(candidate.length).toBe(expected.length);
        expect(candidate.normalizedForm).toBe(expected.normalized);
        expect(candidate.formattedForm).toBe(expected.formatted);
        expect(candidate.maskedForm).toBe(expected.masked);
        expect(candidate.typeName).toBe(expected.typeName);
        expect(candidate.category).toBe(expected.category);
        expect(candidate.confidence).toBe(
          TextMatchConfidence[expected.confidence as keyof typeof TextMatchConfidence],
        );
      }
    });
  }
});

describe("review fixes match .NET", () => {
  const {
    ClothingSize,
    EuEnergyEfficiencyClass,
    OperatingSystemVersion,
    ElectricalPhase,
    ScreenResolution,
  } = product;

  it.each([
    ["XS/34", "XS", "EU 34"],
    ["XS/S", "XS", "EU 34"],
    ["M / L", "M", "EU 38"],
  ])("formats dual size %j by its first size", (input, formatted, normalized) => {
    expect(ClothingSize.format(input)).toBe(formatted);
    expect(ClothingSize.normalize(input)).toBe(normalized);
  });

  it.each(["32/34", "34/32", "EU 34/S"])("rejects numeric dual size %j", (input) => {
    expect(ClothingSize.isValid(input)).toBe(false);
    expect(ClothingSize.format(input)).toBeNull();
    expect(ClothingSize.normalize(input)).toBeNull();
  });

  it("formats valid child sizes even with fallback", () => {
    expect(ClothingSize.format("128", { fallbackToTrimmedInputWhenInvalid: true })).toBe("EU 128");
  });

  it("keeps the energy label scale in equality, ordering and normalized form", () => {
    const newA = EuEnergyEfficiencyClass.parse("NEW:A");
    expect(newA.equals(EuEnergyEfficiencyClass.APlusPlusPlus)).toBe(false);
    expect(newA.equals(EuEnergyEfficiencyClass.NewA)).toBe(true);
    expect(EuEnergyEfficiencyClass.G.compareTo(newA)).toBe(-1);
    expect(EuEnergyEfficiencyClass.normalize("new-b")).toBe("NEW:B");
    expect(EuEnergyEfficiencyClass.format("NEW:B")).toBe("B");
    expect(EuEnergyEfficiencyClass.isNormalized("NEW:B")).toBe(true);
    expect(EuEnergyEfficiencyClass.parse(newA.toNormalizedString()).equals(newA)).toBe(true);
  });

  it.each([
    ["BigSur 11.7", "Big Sur", null],
    ["Catalina 10.15.7", "Catalina", null],
    ["10 Enterprise LTSC", null, "Enterprise LTSC"],
    ["11 IoT Enterprise", null, "IoT Enterprise"],
  ])("parses OS version %j", (input, codename, edition) => {
    const parsed = OperatingSystemVersion.parse(input);
    expect(parsed.codename).toBe(codename);
    expect(parsed.edition).toBe(edition);
  });

  it.each([
    "Tahoe 10.3",
    "Sonoma 15",
    "Catalina 10.14",
    "11 Home Deluxe",
    "10 Pro Home Enterprise",
    "\u212Aavericks 10.9",
    "ſonoma 14",
  ])("rejects OS version %j", (input) => {
    expect(OperatingSystemVersion.isValid(input)).toBe(false);
  });

  it.each(["3N", "3+N", "3N~"])("reads %j as three-phase", (input) => {
    expect(ElectricalPhase.tryParse(input)).toBe(ElectricalPhase.ThreePhase);
  });

  it("does not treat QHD+ as a resolution name", () => {
    expect(ScreenResolution.isValid("QHD+")).toBe(false);
  });
});
