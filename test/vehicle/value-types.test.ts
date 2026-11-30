import { describe, expect, it } from "vitest";
import * as vehicle from "../../src/vehicle/index.js";
import { PrimitivesDefaults } from "../../src/primitives-defaults.js";
import { TextMatchConfidence } from "../../src/text-scanning/text-match-confidence.js";
import vectors from "./value-dotnet-vectors.json" with { type: "json" };

/**
 * The Vehicle types that carry a structured value rather than a name from a closed
 * set: measurements, identifiers and dimensions. Inputs come from the .NET suite's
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

const exported = vehicle as unknown as Record<string, unknown>;
const allVectors = vectors as unknown as Record<string, TypeVectors>;

const camel = (name: string): string => name.charAt(0).toLowerCase() + name.slice(1);

/** Properties that hold another primitive rather than a scalar are checked via its string form. */
const NESTED_PROPERTY_TYPES = new Set([
  "Volume",
  "Power",
  "Length",
  "Weight",
  "Speed",
  "Energy",
  "Count",
  "FuelConsumptionNorm",
  "EuVehicleCategory",
  "Country",
  "FuelType",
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

const DOTNET_TYPE_NAME = /^<>z__|^System\./u;

const ported = Object.keys(allVectors).filter((name) => exported[name] !== undefined);

it("has ported every Vehicle value type", () => {
  expect(ported).toEqual(Object.keys(allVectors));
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
        const actual = parsed[camel(prop.name)];
        if (expected === undefined) continue;

        if (expected === null) {
          expect(actual ?? null).toBeNull();
        } else if (typeof expected === "string" && DOTNET_TYPE_NAME.test(expected)) {
          // The probe rendered collection properties through ToString, which yields a
          // .NET type name instead of the elements; only the shape survives.
          expect(Array.isArray(actual)).toBe(true);
        } else if (NESTED_PROPERTY_TYPES.has(prop.type)) {
          expect(String(actual)).toBe(expected);
        } else if (prop.type === "Decimal") {
          expect(Number(actual)).toBeCloseTo(Number(expected), 9);
        } else if (prop.type === "Char") {
          expect(actual).toBe(expected);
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
      const found = type.findCandidatesInText!(scan.text);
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

describe("register notations compare like .NET", () => {
  const { TireDimension, TireSizeNotation, WheelRimDimension, EuTypeApprovalNumber } = vehicle;

  it("treats tire sizes in different notations as distinct", () => {
    const inch = TireDimension.parse("11.00-28");
    expect(inch.notation).toBe(TireSizeNotation.Inch);
    expect(inch.equals(TireDimension.parse("11,00-28"))).toBe(true);
    expect(inch.equals(TireDimension.parse("11R28"))).toBe(false);
    expect(TireDimension.parse("155R13").compareTo(TireDimension.parse("155/80R13"))).toBe(1);
    expect(TireDimension.parse("205/55R16").compareTo(inch)).toBeLessThan(0);
  });

  it("includes hump code and offset in rim equality and ordering", () => {
    const withOffset = WheelRimDimension.parse("6.5Jx16 ET51");
    expect(withOffset.equals(WheelRimDimension.parse("6.5J16 - 51"))).toBe(true);
    expect(withOffset.equals(WheelRimDimension.parse("16x6.5J"))).toBe(false);
    expect(WheelRimDimension.parse("16x6.5J").compareTo(withOffset)).toBe(-1);
    expect(WheelRimDimension.parse("15x6J").compareTo(WheelRimDimension.parse("15x6JH2"))).toBe(-1);
  });

  it("reports the approval scheme and leaves missing parts null", () => {
    const national = EuTypeApprovalNumber.parse("VV-LB-1234-56");
    expect(national.scheme).toBe(vehicle.TypeApprovalScheme.SwedishNational);
    expect(national.directive).toBeNull();
    expect(national.nationalVehicleCategory).toBe("LB");

    const legacy = EuTypeApprovalNumber.parse("E1-74/150-1234");
    expect(legacy.scheme).toBe(vehicle.TypeApprovalScheme.EecLegacy);
    expect(legacy.extension).toBeNull();
    expect(legacy.toNormalizedString()).toBe("e1-74/150-1234");
  });
});

describe("review fixes match .NET", () => {
  const {
    TireDimension,
    WheelRimDimension,
    EuTypeApprovalNumber,
    EmissionRate,
    SwedishEnvironmentalClass,
    maskSwedishEnvironmentalClass,
  } = vehicle;

  it.each(["480/70R38", "650/65R42", "380/85R28", "600/50R22.5"])(
    "accepts agricultural radial tire %s",
    (input) => {
      expect(TireDimension.isValid(input)).toBe(true);
    },
  );

  it.each([
    "5R10",
    "10D12",
    "8D15",
    "12-22.5",
    "480/70D38",
    "205/55R28",
    "401/55R19",
    "２０５/５５R１６",
    "٢٠٥/٥٥R١٦",
  ])("rejects tire %j", (input) => {
    expect(TireDimension.isValid(input)).toBe(false);
  });

  it("compares tires by normalized size, ignoring load suffix and spacing", () => {
    const tire = TireDimension.parse("205/55R16");
    expect(tire.equals(TireDimension.parse("205/55 R 16 91H"))).toBe(true);
    expect(tire.equals(TireDimension.parse("205/55R16C"))).toBe(true);
    expect(TireDimension.parse("11.0-28").equals(TireDimension.parse("11.00-28"))).toBe(false);
  });

  it("parses long whitespace runs quickly", () => {
    const input = `205/55R16${" ".repeat(3000)}x`;
    const started = performance.now();
    expect(TireDimension.isValid(input)).toBe(false);
    expect(performance.now() - started).toBeLessThan(1000);
  });

  it.each([
    "Mötet 10:30-12:00 och 14.00-16.00",
    "Pris 99.90-120 kr",
    "Version 1.10-15 släpptes",
    "Däck 75/80-12 på släpet",
    "Kartong 50x20-30 cm",
    "Bilden är 10x20",
    "Värde 1.205/55R16",
  ])("does not scan tire sizes in %j", (text) => {
    expect(TireDimension.findCandidatesInText(text)).toEqual([]);
  });

  it("scans tire sizes without hyphens", () => {
    const found = TireDimension.findCandidatesInText(
      "Traktor med 11.00-28 bak, släpet har 155R13 och fyrhjulingen 31x10.50R15.",
    );
    expect(found.map((c) => c.normalizedForm)).toEqual(["155R13", "31x10.50R15"]);
  });

  it.each([
    "25x8-12",
    "16x6.5-44",
    "16x6.5J-44",
    "6.00J15-44",
    "6x15 - 44",
    "10x20",
    "12x18",
    "１６x６.５J",
  ])("rejects rim %j", (input) => {
    expect(WheelRimDimension.isValid(input)).toBe(false);
  });

  it.each([
    ["11.75x22.5", "22.5x11.75"],
    ["8.25x22.5", "22.5x8.25"],
    ["9x22.5", "22.5x9"],
    ["6x15", "15x6"],
    ["6.00 J 15 - 44", "15x6J ET44"],
  ])("normalizes width-first rim %j to %j", (input, expected) => {
    expect(WheelRimDimension.normalize(input)).toBe(expected);
  });

  it("does not scan picture sizes as rims", () => {
    expect(WheelRimDimension.findCandidatesInText("Tavla 10x20 och 12x18 cm")).toEqual([]);
  });

  it.each(["e9*2007/46*٦*09", "e٩*2007/46*0001*09", "VV-ſB-1234-56", "VV-LB-１２３４-56"])(
    "rejects type approval %j with non-ASCII characters",
    (input) => {
      expect(EuTypeApprovalNumber.isValid(input)).toBe(false);
    },
  );

  it.each(["-0 g/km", "-0", "\u22120 g/km"])("rejects negative zero emission %j", (input) => {
    expect(EmissionRate.isValid(input)).toBe(false);
  });

  it("orders environmental classes in register order", () => {
    expect(SwedishEnvironmentalClass.Mk1.compareTo(SwedishEnvironmentalClass.Class2005)).toBe(-1);
    expect(SwedishEnvironmentalClass.Class2008.compareTo(SwedishEnvironmentalClass.Class2005)).toBe(
      1,
    );
    expect(SwedishEnvironmentalClass.Electric.compareTo(SwedishEnvironmentalClass.Eev)).toBe(1);
    expect(SwedishEnvironmentalClass.typeInfo.sources).toHaveLength(3);
  });

  it("masks environmental classes", () => {
    expect(maskSwedishEnvironmentalClass(SwedishEnvironmentalClass.Class2005Pm)).toBe("******");
    expect(maskSwedishEnvironmentalClass(SwedishEnvironmentalClass.Electric)).toBe("**");
  });

  it("scans environmental classes written with the Miljöklass label", () => {
    const found = SwedishEnvironmentalClass.findCandidatesInText(
      "Bilen har miljöklass 2005 PM, bussen Miljöklass EEV och den nya Miljöklass El.",
    );
    expect(found.map((c) => c.normalizedForm)).toEqual(["2005PM", "EEV", "El"]);
    expect(found[0]!.originalText).toBe("miljöklass 2005 PM");
    expect(found[0]!.maskedForm).toBe("******");
  });

  it.each([
    "Årsmodell 2005, miljöbil",
    "Miljöklassning saknas",
    "Miljöklass 2010",
    "xMiljöklass 2005",
  ])("does not scan environmental classes in %j", (text) => {
    expect(SwedishEnvironmentalClass.findCandidatesInText(text)).toEqual([]);
  });
});
