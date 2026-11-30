import type { PrimitiveTypeInfo } from "../primitive-type-info.js";
import { PrimitivesDefaults } from "../primitives-defaults.js";
import { sanitizeInput } from "../internal/input-sanitization.js";
import { TextCandidate } from "../text-scanning/text-candidate.js";
import { TextCandidateCategory } from "../text-scanning/text-candidate-category.js";
import { TextMatchConfidence } from "../text-scanning/text-match-confidence.js";
import { maskSwedishEnvironmentalClass } from "./vehicle-masking.js";

/** Options shared by the string-in, string-out helpers. */
export interface SwedishEnvironmentalClassFormatOptions {
  /** Return the trimmed original input instead of `null` when the input is invalid. */
  fallbackToTrimmedInputWhenInvalid?: boolean;
}

interface SwedishEnvironmentalClassDef {
  readonly value: string;
  readonly englishName: string;
  readonly localizedName: string;
  readonly isElectrified: boolean;
  readonly englishDescription: string;
  readonly localizedDescription: string;
}

/**
 * A Swedish vehicle environmental class (`miljöklass`) as recorded in the Swedish vehicle
 * register, e.g. `2005`, `2005PM`, `MK1`, `EEV`, `El` or `Laddhybrid`.
 *
 * The register's miljöklass field sits next to the Euro emission class
 * (`EuroEmissionClass`) and the eco-vehicle classification
 * (`SwedishEcoVehicleClassification`), but is neither: it is the Swedish exhaust
 * classification under the repealed law (2001:1080) on motor vehicle exhaust cleaning and the
 * earlier miljöklass 1–3 system from the 1993 model year, complemented by `El`, `Elhybrid` and
 * `Laddhybrid` under the exhaust cleaning law (2011:318).
 *
 * A miljöklass does not map to a single Euro stage: miljöklass 2005 covers several Euro levels,
 * which is why `EuroEmissionClass` treats its `Miljöklass 2005` label as a representative default.
 *
 * Sources:
 * - https://www.transportstyrelsen.se/sv/vagtrafik/miljo/luftkvaliet-i-tatorter/avgaser/
 * - https://www.transportstyrelsen.se/TSFS/TSFS%202009_59k.pdf
 * - https://www.transportstyrelsen.se/globalassets/global/vag/fordon/for-fordonsbranschen/filbeskrivning---standardiserade-informationspaket.pdf
 *   (code list for miljöklass: 1E, 1H, 2000, 2005, 2005PM, 2008, EEV, EL, HYBRID, MK1–MK3)
 */
export class SwedishEnvironmentalClass {
  static readonly typeInfo: PrimitiveTypeInfo = Object.freeze({
    englishName: "Swedish Environmental Class",
    localizedName: "Miljöklass",
    emoji: "🍃",
    sources: Object.freeze([
      "https://www.transportstyrelsen.se/sv/vagtrafik/miljo/luftkvaliet-i-tatorter/avgaser/",
      "https://www.transportstyrelsen.se/TSFS/TSFS%202009_59k.pdf",
      "https://www.transportstyrelsen.se/globalassets/global/vag/fordon/for-fordonsbranschen/filbeskrivning---standardiserade-informationspaket.pdf",
    ]),
  });

  /** Canonical register code, e.g. `2005PM`, `MK1` or `Laddhybrid`. */
  readonly value: string;

  /** English display name, e.g. `Environmental class 2005`. */
  readonly englishName: string;

  /** Localized (Swedish) display name, e.g. `Miljöklass 2005`. */
  readonly localizedName: string;

  /** Whether the class marks an electric or hybrid drivetrain, e.g. `true` for `El`. */
  readonly isElectrified: boolean;

  /** English description of the class. */
  readonly englishDescription: string;

  /** Swedish description of the class. */
  readonly localizedDescription: string;

  private constructor(def: SwedishEnvironmentalClassDef) {
    this.value = def.value;
    this.englishName = def.englishName;
    this.localizedName = def.localizedName;
    this.isElectrified = def.isElectrified;
    this.englishDescription = def.englishDescription;
    this.localizedDescription = def.localizedDescription;
  }

  static readonly Mk1 = new SwedishEnvironmentalClass({
    value: "MK1",
    englishName: "Environmental class 1",
    localizedName: "Miljöklass 1",
    isElectrified: false,
    englishDescription: "Earliest Swedish environmental class, from the 1993 model year.",
    localizedDescription: "Äldre miljöklassning, från 1993 års modell.",
  });

  static readonly Mk2 = new SwedishEnvironmentalClass({
    value: "MK2",
    englishName: "Environmental class 2",
    localizedName: "Miljöklass 2",
    isElectrified: false,
    englishDescription: "Older Swedish environmental class, from the 1993 model year.",
    localizedDescription: "Äldre miljöklassning, från 1993 års modell.",
  });

  static readonly Mk3 = new SwedishEnvironmentalClass({
    value: "MK3",
    englishName: "Environmental class 3",
    localizedName: "Miljöklass 3",
    isElectrified: false,
    englishDescription: "Older Swedish environmental class, from the 1993 model year.",
    localizedDescription: "Äldre miljöklassning, från 1993 års modell.",
  });

  static readonly Electric2001 = new SwedishEnvironmentalClass({
    value: "1E",
    englishName: "Electric (until 2001)",
    localizedName: "Miljöklass el (t.o.m. 2001)",
    isElectrified: true,
    englishDescription: "Electric vehicles registered up to 2001.",
    localizedDescription: "Bilar som drivs med el (t.o.m. 2001).",
  });

  static readonly Hybrid2001 = new SwedishEnvironmentalClass({
    value: "1H",
    englishName: "Hybrid (until 2001)",
    localizedName: "Miljöklass hybrid (t.o.m. 2001)",
    isElectrified: true,
    englishDescription: "Vehicles with an electric and a combustion engine registered up to 2001.",
    localizedDescription:
      "Bilar som drivs med el och förbränningsmotor, s.k. hybrid (t.o.m. 2001).",
  });

  static readonly Class2000 = new SwedishEnvironmentalClass({
    value: "2000",
    englishName: "Environmental class 2000",
    localizedName: "Miljöklass 2000",
    isElectrified: false,
    englishDescription: "Older vehicles and a few end-of-series vehicles.",
    localizedDescription: "Äldre bilar samt ett fåtal bilar i slutserier.",
  });

  static readonly Class2005 = new SwedishEnvironmentalClass({
    value: "2005",
    englishName: "Environmental class 2005",
    localizedName: "Miljöklass 2005",
    isElectrified: false,
    englishDescription: "Vehicles meeting the requirements mandatory in the EU since 2006.",
    localizedDescription: "Bilar som uppfyller de krav som är obligatoriska i EU sedan 2006.",
  });

  static readonly Class2005Pm = new SwedishEnvironmentalClass({
    value: "2005PM",
    englishName: "Environmental class 2005 PM",
    localizedName: "Miljöklass 2005PM",
    isElectrified: false,
    englishDescription: "Diesel vehicles meeting class 2005 with a particulate filter.",
    localizedDescription:
      "Bilar med dieselmotor som klarar kraven i MK 2005 och har partikelfilter.",
  });

  static readonly Class2008 = new SwedishEnvironmentalClass({
    value: "2008",
    englishName: "Environmental class 2008",
    localizedName: "Miljöklass 2008",
    isElectrified: false,
    englishDescription: "Vehicles meeting the then decided upcoming requirements.",
    localizedDescription: "Bilar som uppfyller beslutade kommande krav.",
  });

  static readonly Eev = new SwedishEnvironmentalClass({
    value: "EEV",
    englishName: "Enhanced environmentally friendly vehicle",
    localizedName: "EEV",
    isElectrified: false,
    englishDescription:
      "Vehicles meeting the voluntary requirements for enhanced environmentally friendly vehicles.",
    localizedDescription: "Bilar som uppfyller krav för särskilt miljövänliga fordon (frivillig).",
  });

  static readonly Electric = new SwedishEnvironmentalClass({
    value: "El",
    englishName: "Electric",
    localizedName: "El",
    isElectrified: true,
    englishDescription: "Electric vehicles (from 2002).",
    localizedDescription: "Bilar som drivs med el (fr.o.m. 2002).",
  });

  static readonly Hybrid = new SwedishEnvironmentalClass({
    value: "Hybrid",
    englishName: "Hybrid",
    localizedName: "Hybrid",
    isElectrified: true,
    englishDescription: "Vehicles with an electric and a combustion engine (from 2002).",
    localizedDescription: "Bilar som drivs med el och förbränningsmotor (fr.o.m. 2002).",
  });

  static readonly ElectricHybrid = new SwedishEnvironmentalClass({
    value: "Elhybrid",
    englishName: "Hybrid electric",
    localizedName: "Elhybrid",
    isElectrified: true,
    englishDescription: "Hybrid electric vehicles that cannot be charged externally.",
    localizedDescription: "Hybridelfordon som inte är externt laddbara.",
  });

  static readonly PlugInHybrid = new SwedishEnvironmentalClass({
    value: "Laddhybrid",
    englishName: "Plug-in hybrid",
    localizedName: "Laddhybrid",
    isElectrified: true,
    englishDescription: "Hybrid electric vehicles that can be charged externally.",
    localizedDescription: "Hybridelfordon som är externt laddbara.",
  });

  /** All 14 values, in canonical order. */
  static get all(): readonly SwedishEnvironmentalClass[] {
    return ALL;
  }

  /** Display name in the language selected by {@link PrimitivesDefaults.uiCulture}, e.g. `Miljöklass 2005`. */
  get displayName(): string {
    return PrimitivesDefaults.useLocalizedDisplayNames ? this.localizedName : this.englishName;
  }

  /** Resolves a value from its register code, display name or any known alias. */
  static tryParse(input: string | null | undefined): SwedishEnvironmentalClass | null {
    if (input == null || input.trim().length === 0) return null;
    return LOOKUP.get(normalizeLookupKey(sanitizeInput(input))) ?? null;
  }

  static parse(input: string): SwedishEnvironmentalClass {
    const result = SwedishEnvironmentalClass.tryParse(input);
    if (result === null) throw new Error("Invalid Swedish environmental class.");
    return result;
  }

  static isValid(input: string | null | undefined): boolean {
    return SwedishEnvironmentalClass.tryParse(input) !== null;
  }

  /** Returns the display name in the current UI language, e.g. `Miljöklass 2005`. */
  static format(
    input: string | null | undefined,
    options?: SwedishEnvironmentalClassFormatOptions,
  ): string | null {
    const r = SwedishEnvironmentalClass.tryParse(input);
    if (r !== null) return r.toString();
    return fallback(input, options);
  }

  /** Returns the canonical register code, e.g. `2005PM`. */
  static normalize(
    input: string | null | undefined,
    options?: SwedishEnvironmentalClassFormatOptions,
  ): string | null {
    const r = SwedishEnvironmentalClass.tryParse(input);
    if (r !== null) return r.value;
    return fallback(input, options);
  }

  static isNormalized(input: string | null | undefined): boolean {
    return input != null && SwedishEnvironmentalClass.normalize(input) === input;
  }

  /**
   * Scans unstructured text for environmental classes written with the `Miljöklass` label, e.g.
   * `Miljöklass 2005`, `miljöklass EEV` or `Miljöklass El`. Bare register codes such as `2005`
   * are not scanned because they cannot be told apart from years. This is heuristic-based and
   * may produce false positives.
   */
  static findCandidatesInText(text: string): readonly TextCandidate<SwedishEnvironmentalClass>[] {
    if (!text) return [];
    const out: TextCandidate<SwedishEnvironmentalClass>[] = [];
    const pattern = new RegExp(SCAN_PATTERN.source, SCAN_PATTERN.flags);
    let m: RegExpExecArray | null;
    while ((m = pattern.exec(text)) !== null) {
      const value = SwedishEnvironmentalClass.tryParse(m[0]);
      if (value === null) continue;
      out.push(
        new TextCandidate<SwedishEnvironmentalClass>({
          startIndex: m.index,
          length: m[0].length,
          originalText: m[0],
          typeName: "SwedishEnvironmentalClass",
          category: TextCandidateCategory.Vehicle,
          normalizedForm: value.toNormalizedString(),
          formattedForm: value.toString(),
          maskedForm: maskSwedishEnvironmentalClass(value),
          confidence: TextMatchConfidence.Medium,
          value,
        }),
      );
    }
    return out;
  }

  /** Returns the canonical register code, e.g. `2005PM`. */
  toNormalizedString(): string {
    return this.value;
  }

  /** Returns the display name in the current UI language, e.g. `Environmental class 2005`. */
  toString(): string {
    return this.displayName;
  }

  equals(other: SwedishEnvironmentalClass | null | undefined): boolean {
    return other != null && this.value === other.value;
  }

  /** Orders by register order, from `MK1` to `Laddhybrid` as listed in {@link all}. */
  compareTo(other: SwedishEnvironmentalClass | null | undefined): number {
    if (other == null) return 1;
    const mine = ALL.indexOf(this);
    const theirs = ALL.indexOf(other);
    return mine < theirs ? -1 : mine > theirs ? 1 : 0;
  }
}

const ALL: readonly SwedishEnvironmentalClass[] = [
  SwedishEnvironmentalClass.Mk1,
  SwedishEnvironmentalClass.Mk2,
  SwedishEnvironmentalClass.Mk3,
  SwedishEnvironmentalClass.Electric2001,
  SwedishEnvironmentalClass.Hybrid2001,
  SwedishEnvironmentalClass.Class2000,
  SwedishEnvironmentalClass.Class2005,
  SwedishEnvironmentalClass.Class2005Pm,
  SwedishEnvironmentalClass.Class2008,
  SwedishEnvironmentalClass.Eev,
  SwedishEnvironmentalClass.Electric,
  SwedishEnvironmentalClass.Hybrid,
  SwedishEnvironmentalClass.ElectricHybrid,
  SwedishEnvironmentalClass.PlugInHybrid,
];

function fallback(
  input: string | null | undefined,
  options?: SwedishEnvironmentalClassFormatOptions,
): string | null {
  if (!options?.fallbackToTrimmedInputWhenInvalid || input == null) return null;
  const trimmed = input.trim();
  return trimmed.length > 0 ? trimmed : null;
}

const SEPARATOR_RUN = /[\s\-_.]+/gu;

const SCAN_PATTERN =
  /(?<![\p{L}\p{N}_])Miljöklass[\s\u0085]*(?:2005[\s\u0085]*PM|2000|2005|2008|EEV|Elhybrid|Laddhybrid|Hybrid|El|MK[\s\u0085]*[1-3]|1E|1H|III|II|I|[1-3])(?![\p{L}\p{N}])/giu;

function normalizeLookupKey(value: string): string {
  const folded = value
    .trim()
    .toLowerCase()
    .replaceAll("å", "a")
    .replaceAll("ä", "a")
    .replaceAll("ö", "o");
  return folded.replace(SEPARATOR_RUN, "");
}

const ALIASES: readonly (readonly [SwedishEnvironmentalClass, readonly string[]])[] = [
  [
    SwedishEnvironmentalClass.Mk1,
    ["environmentalclass1", "miljoklass1", "miljoklassi", "miljoklassmk1", "mk1", "mkmk1"],
  ],
  [
    SwedishEnvironmentalClass.Mk2,
    ["environmentalclass2", "miljoklass2", "miljoklassii", "miljoklassmk2", "mk2", "mkmk2"],
  ],
  [
    SwedishEnvironmentalClass.Mk3,
    ["environmentalclass3", "miljoklass3", "miljoklassiii", "miljoklassmk3", "mk3", "mkmk3"],
  ],
  [
    SwedishEnvironmentalClass.Electric2001,
    ["1e", "electric(until2001)", "miljoklass1e", "miljoklassel(tom2001)", "mk1e"],
  ],
  [
    SwedishEnvironmentalClass.Hybrid2001,
    ["1h", "hybrid(until2001)", "miljoklass1h", "miljoklasshybrid(tom2001)", "mk1h"],
  ],
  [
    SwedishEnvironmentalClass.Class2000,
    ["2000", "environmentalclass2000", "miljoklass2000", "mk2000"],
  ],
  [
    SwedishEnvironmentalClass.Class2005,
    ["2005", "environmentalclass2005", "miljoklass2005", "mk2005"],
  ],
  [
    SwedishEnvironmentalClass.Class2005Pm,
    ["2005pm", "environmentalclass2005pm", "miljoklass2005pm", "mk2005pm"],
  ],
  [
    SwedishEnvironmentalClass.Class2008,
    ["2008", "environmentalclass2008", "miljoklass2008", "mk2008"],
  ],
  [
    SwedishEnvironmentalClass.Eev,
    ["eev", "enhancedenvironmentallyfriendlyvehicle", "miljoklasseev", "mkeev"],
  ],
  [
    SwedishEnvironmentalClass.Electric,
    ["el", "elbil", "electric", "electricvehicle", "miljoklassel", "mkel"],
  ],
  [SwedishEnvironmentalClass.Hybrid, ["hybrid", "miljoklasshybrid", "mkhybrid"]],
  [
    SwedishEnvironmentalClass.ElectricHybrid,
    [
      "elhybrid",
      "hev",
      "hybridelectric",
      "hybridelectricvehicle",
      "miljoklasselhybrid",
      "mkelhybrid",
    ],
  ],
  [
    SwedishEnvironmentalClass.PlugInHybrid,
    [
      "laddbarhybrid",
      "laddhybrid",
      "miljoklassladdhybrid",
      "mkladdhybrid",
      "phev",
      "pluginhybrid",
      "pluginhybridelectricvehicle",
    ],
  ],
];

const LOOKUP = new Map<string, SwedishEnvironmentalClass>();
for (const [value, keys] of ALIASES) {
  for (const key of keys) if (!LOOKUP.has(key)) LOOKUP.set(key, value);
}
