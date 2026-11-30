import { sanitizeInput } from "../internal/input-sanitization.js";
import type { PrimitiveTypeInfo } from "../primitive-type-info.js";
import { PrimitivesDefaults } from "../primitives-defaults.js";
import { FuelType } from "./fuel-type.js";

/** Options shared by the string-in, string-out helpers. */
export interface FuelCombinationFormatOptions {
  /** Return the trimmed original input instead of `null` when the input is invalid. */
  fallbackToTrimmedInputWhenInvalid?: boolean;
}

const MAX_INPUT_LENGTH = 100;
const SEPARATOR = /[\s\u0085]*[/+,][\s\u0085]*|[\s\u0085]+(?:och|and)[\s\u0085]+/i;

/**
 * One or more fuels a vehicle can run on (`drivmedelskombination`), e.g. `Bensin/Etanol` for a
 * flexifuel car or `Bensin/Gas` for a bi-fuel car, made of {@link FuelType} parts.
 *
 * Parts are separated by `/`, `+`, `,`, `och` or `and`, and each part must be a `FuelType`. A
 * single fuel is accepted too. The same fuel twice is rejected. The parts are kept as written, so
 * `Bensin/El` is petrol and electric here, while `FuelType` reads it as `FuelType.Hybrid`.
 *
 * Sources:
 * - https://www.transportstyrelsen.se/
 */
export class FuelCombination {
  static readonly typeInfo: PrimitiveTypeInfo = Object.freeze({
    englishName: "Fuel Combination",
    localizedName: "Drivmedelskombination",
    emoji: "⛽",
    sources: Object.freeze(["https://www.transportstyrelsen.se/"]),
  });

  /** The fuels in the order they were written, e.g. `Petrol`, `Ethanol`. */
  readonly fuels: readonly FuelType[];

  /** Normalized Transportstyrelsen codes, e.g. `BE/ET`. */
  readonly value: string;

  private constructor(fuels: readonly FuelType[]) {
    this.fuels = Object.freeze([...fuels]);
    this.value = fuels.map((f) => f.code).join("/");
  }

  /** The first fuel, e.g. `Petrol` in `Bensin/Etanol`. */
  get primary(): FuelType {
    return this.fuels[0]!;
  }

  /** Whether more than one fuel is given. */
  get isCombination(): boolean {
    return this.fuels.length > 1;
  }

  static tryParse(input: string | null | undefined): FuelCombination | null {
    if (input == null || input.trim().length === 0) return null;

    const trimmed = sanitizeInput(input).trim();
    if (trimmed.length === 0 || trimmed.length > MAX_INPUT_LENGTH) return null;

    const fuels: FuelType[] = [];
    for (const part of trimmed.split(SEPARATOR)) {
      const fuel = FuelType.tryParse(part);
      if (fuel === null || fuels.includes(fuel)) return null;
      fuels.push(fuel);
    }
    return new FuelCombination(fuels);
  }

  static parse(input: string): FuelCombination {
    const result = FuelCombination.tryParse(input);
    if (result === null) throw new Error("Invalid fuel combination.");
    return result;
  }

  static isValid(input: string | null | undefined): boolean {
    return FuelCombination.tryParse(input) !== null;
  }

  /**
   * Returns the fuel names joined by `/`, in Swedish (e.g. `Bensin/Etanol`) when
   * `PrimitivesDefaults.uiCulture` is Swedish, otherwise in English (e.g. `Petrol/Ethanol`).
   */
  static format(
    input: string | null | undefined,
    options?: FuelCombinationFormatOptions,
  ): string | null {
    const r = FuelCombination.tryParse(input);
    if (r !== null) return r.toString();
    return fallback(input, options);
  }

  /** Returns the Transportstyrelsen codes joined by `/`, e.g. `BE/ET`. */
  static normalize(
    input: string | null | undefined,
    options?: FuelCombinationFormatOptions,
  ): string | null {
    const r = FuelCombination.tryParse(input);
    if (r !== null) return r.value;
    return fallback(input, options);
  }

  static isNormalized(input: string | null | undefined): boolean {
    return input != null && FuelCombination.normalize(input) === input;
  }

  /** Returns the Transportstyrelsen codes joined by `/`, e.g. `BE/ET`. */
  toNormalizedString(): string {
    return this.value;
  }

  /** Returns the locale-dependent fuel names joined by `/`, e.g. `Bensin/Etanol` or `Petrol/Ethanol`. */
  toString(): string {
    const swedish = PrimitivesDefaults.useLocalizedDisplayNames;
    return this.fuels.map((f) => (swedish ? f.localizedName : f.englishName)).join("/");
  }

  equals(other: FuelCombination | null | undefined): boolean {
    return (
      other != null &&
      this.fuels.length === other.fuels.length &&
      this.fuels.every((f, i) => f.equals(other.fuels[i]))
    );
  }

  compareTo(other: FuelCombination | null | undefined): number {
    if (other == null) return 1;
    const shared = Math.min(this.fuels.length, other.fuels.length);
    for (let i = 0; i < shared; i++) {
      const c = this.fuels[i]!.compareTo(other.fuels[i]);
      if (c !== 0) return c;
    }
    return Math.sign(this.fuels.length - other.fuels.length);
  }
}

function fallback(
  input: string | null | undefined,
  options?: FuelCombinationFormatOptions,
): string | null {
  if (!options?.fallbackToTrimmedInputWhenInvalid || input == null) return null;
  const trimmed = input.trim();
  return trimmed.length > 0 ? trimmed : null;
}
