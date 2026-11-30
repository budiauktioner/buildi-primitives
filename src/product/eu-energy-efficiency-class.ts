import type { PrimitiveTypeInfo } from "../primitive-type-info.js";
import { sanitizeInput } from "../internal/input-sanitization.js";
import { EnergyScale } from "./energy-scale.js";

/** Options shared by the string-in, string-out helpers. */
export interface EuEnergyEfficiencyClassFormatOptions {
  /** Return the trimmed original input instead of `null` when the input is invalid. */
  fallbackToTrimmedInputWhenInvalid?: boolean;
}

/**
 * EU energy efficiency class (`energimärkning`) for appliance labels, covering both the
 * pre-2021 `A+++` scale and the rescaled A–G (2021) scale.
 *
 * A bare label is read on the pre-2021 scale. An `OLD:` or `NEW:` prefix, as used in
 * catalogue exports (e.g. `OLD:A+`, `NEW:B`), selects the scale explicitly.
 */
export class EuEnergyEfficiencyClass {
  static readonly typeInfo: PrimitiveTypeInfo = Object.freeze({
    englishName: "Energy Efficiency Class",
    localizedName: "Energimärkning",
    emoji: "🏷️",
    sources: Object.freeze([
      "https://energy.ec.europa.eu/topics/energy-efficiency/energy-label-and-ecodesign/energy-label_en",
    ]),
  });

  /** Display label, e.g. `A+++`, `B`, `G`. */
  readonly label: string;

  /** Whether this value sits on the pre-2021 `A+++` scale or the rescaled A–G scale. */
  readonly scale: EnergyScale;

  /** Rank where lower is better: old scale `A+++`=0 … `G`=9, new scale `A`=0 … `G`=6. */
  readonly numericRank: number;

  private constructor(label: string, scale: EnergyScale, numericRank: number) {
    this.label = label;
    this.scale = scale;
    this.numericRank = numericRank;
  }

  static readonly APlusPlusPlus = new EuEnergyEfficiencyClass("A+++", EnergyScale.Old, 0);
  static readonly APlusPlus = new EuEnergyEfficiencyClass("A++", EnergyScale.Old, 1);
  static readonly APlus = new EuEnergyEfficiencyClass("A+", EnergyScale.Old, 2);
  static readonly A = new EuEnergyEfficiencyClass("A", EnergyScale.Old, 3);
  static readonly B = new EuEnergyEfficiencyClass("B", EnergyScale.Old, 4);
  static readonly C = new EuEnergyEfficiencyClass("C", EnergyScale.Old, 5);
  static readonly D = new EuEnergyEfficiencyClass("D", EnergyScale.Old, 6);
  static readonly E = new EuEnergyEfficiencyClass("E", EnergyScale.Old, 7);
  static readonly F = new EuEnergyEfficiencyClass("F", EnergyScale.Old, 8);
  static readonly G = new EuEnergyEfficiencyClass("G", EnergyScale.Old, 9);

  /** Rescaled EU label (2021): `A` is rank 0, `G` is rank 6. */
  static readonly NewA = new EuEnergyEfficiencyClass("A", EnergyScale.New, 0);
  static readonly NewB = new EuEnergyEfficiencyClass("B", EnergyScale.New, 1);
  static readonly NewC = new EuEnergyEfficiencyClass("C", EnergyScale.New, 2);
  static readonly NewD = new EuEnergyEfficiencyClass("D", EnergyScale.New, 3);
  static readonly NewE = new EuEnergyEfficiencyClass("E", EnergyScale.New, 4);
  static readonly NewF = new EuEnergyEfficiencyClass("F", EnergyScale.New, 5);
  static readonly NewG = new EuEnergyEfficiencyClass("G", EnergyScale.New, 6);

  /** The ten values of the pre-2021 scale, best first. */
  static get all(): readonly EuEnergyEfficiencyClass[] {
    return ALL;
  }

  /** Same as {@link label}. */
  get value(): string {
    return this.label;
  }

  /**
   * Resolves a label. A bare label is read on the pre-2021 scale; a `NEW:` prefix selects the
   * rescaled 2021 scale.
   */
  static tryParse(input: string | null | undefined): EuEnergyEfficiencyClass | null {
    if (input == null) return null;

    let label = sanitizeInput(input).trim();
    let newScale = false;
    const prefixed = SCALE_PREFIX_PATTERN.exec(label);
    if (prefixed) {
      newScale = prefixed.groups!.scale!.toLowerCase() === "new";
      label = prefixed.groups!.label!.trim();
    }
    if (label.length < 1 || label.length > 4) return null;

    const upper = label.toUpperCase();
    if (newScale) return NEW_BY_LABEL.get(upper) ?? null;
    return BY_LABEL.get(upper) ?? null;
  }

  static parse(input: string): EuEnergyEfficiencyClass {
    const result = EuEnergyEfficiencyClass.tryParse(input);
    if (result === null) throw new Error("Invalid energy efficiency class.");
    return result;
  }

  static isValid(input: string | null | undefined): boolean {
    return EuEnergyEfficiencyClass.tryParse(input) !== null;
  }

  /** Returns the canonical label, e.g. `A+++` or `B`. */
  static format(
    input: string | null | undefined,
    options?: EuEnergyEfficiencyClassFormatOptions,
  ): string | null {
    const r = EuEnergyEfficiencyClass.tryParse(input);
    if (r !== null) return r.label;
    return fallback(input, options);
  }

  /**
   * Returns the canonical label, e.g. `A+++` or `B` on the pre-2021 scale and `NEW:B` on the
   * rescaled 2021 scale, so the scale survives a round-trip.
   */
  static normalize(
    input: string | null | undefined,
    options?: EuEnergyEfficiencyClassFormatOptions,
  ): string | null {
    const r = EuEnergyEfficiencyClass.tryParse(input);
    if (r !== null) return r.toNormalizedString();
    return fallback(input, options);
  }

  static isNormalized(input: string | null | undefined): boolean {
    return input != null && EuEnergyEfficiencyClass.normalize(input) === input;
  }

  /** Returns the canonical label, e.g. `A+++`, or `NEW:B` for the rescaled 2021 scale. */
  toNormalizedString(): string {
    return this.scale === EnergyScale.New ? `NEW:${this.label}` : this.label;
  }

  /** Returns the label as printed, e.g. `B`. */
  toString(): string {
    return this.label;
  }

  equals(other: EuEnergyEfficiencyClass | null | undefined): boolean {
    return other != null && this.scale === other.scale && this.numericRank === other.numericRank;
  }

  /** Orders by scale (pre-2021 before rescaled), then by rank where lower is better. */
  compareTo(other: EuEnergyEfficiencyClass | null | undefined): number {
    if (other == null) return 1;
    return compare(this.scale, other.scale) || compare(this.numericRank, other.numericRank);
  }
}

const ALL: readonly EuEnergyEfficiencyClass[] = [
  EuEnergyEfficiencyClass.APlusPlusPlus,
  EuEnergyEfficiencyClass.APlusPlus,
  EuEnergyEfficiencyClass.APlus,
  EuEnergyEfficiencyClass.A,
  EuEnergyEfficiencyClass.B,
  EuEnergyEfficiencyClass.C,
  EuEnergyEfficiencyClass.D,
  EuEnergyEfficiencyClass.E,
  EuEnergyEfficiencyClass.F,
  EuEnergyEfficiencyClass.G,
];

const BY_LABEL = new Map<string, EuEnergyEfficiencyClass>(ALL.map((c) => [c.label, c]));
const NEW_BY_LABEL = new Map<string, EuEnergyEfficiencyClass>([
  ["A", EuEnergyEfficiencyClass.NewA],
  ["B", EuEnergyEfficiencyClass.NewB],
  ["C", EuEnergyEfficiencyClass.NewC],
  ["D", EuEnergyEfficiencyClass.NewD],
  ["E", EuEnergyEfficiencyClass.NewE],
  ["F", EuEnergyEfficiencyClass.NewF],
  ["G", EuEnergyEfficiencyClass.NewG],
]);
const SCALE_PREFIX_PATTERN = /^(?<scale>old|new)\s*[:-]?\s*(?<label>.+)$/i;

function fallback(
  input: string | null | undefined,
  options?: EuEnergyEfficiencyClassFormatOptions,
): string | null {
  if (!options?.fallbackToTrimmedInputWhenInvalid || input == null) return null;
  const trimmed = input.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function compare(a: number, b: number): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
