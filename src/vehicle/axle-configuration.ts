import { sanitizeInput } from "../internal/input-sanitization.js";
import type { PrimitiveTypeInfo } from "../primitive-type-info.js";

/** Options shared by the string-in, string-out helpers. */
export interface AxleConfigurationFormatOptions {
  /** Return the trimmed original input instead of `null` when the input is invalid. */
  fallbackToTrimmedInputWhenInvalid?: boolean;
}

const MIN_WHEEL_POSITIONS = 4;
const MAX_WHEEL_POSITIONS = 20;

const INPUT_PATTERN =
  /^[\s\u0085]*(?<positions>[0-9]{1,2})[\s\u0085]*[xX×][\s\u0085]*(?<driven>[0-9]{1,2})(?:[\s\u0085]*(?<sep>[*/])[\s\u0085]*(?<steered>[0-9]{1,2}))?[\s\u0085]*$/;

/**
 * Truck and bus axle configuration (`axelkonfiguration`, `hjulformel`), e.g. `6x4`, `8x4` or
 * `6x2*4`: wheel positions × driven wheel positions, optionally followed by steered wheel
 * positions.
 *
 * Each axle has two wheel positions, whether it has single or twin wheels, so `6x4` is a
 * three-axle vehicle with two driven axles. The number after `*` or `/`, as in `6x2*4` and
 * `6x2/4`, is read as the number of steered wheel positions. Manufacturers use the two
 * separators slightly differently, so the separator is kept as written.
 *
 * All numbers must be even. Driven and steered positions cannot exceed the wheel positions.
 *
 * Sources:
 * - https://en.wikipedia.org/wiki/Axle_configuration
 */
export class AxleConfiguration {
  static readonly typeInfo: PrimitiveTypeInfo = Object.freeze({
    englishName: "Axle Configuration",
    localizedName: "Axelkonfiguration",
    emoji: "🚛",
    sources: Object.freeze(["https://en.wikipedia.org/wiki/Axle_configuration"]),
  });

  /** Number of wheel positions, two per axle, e.g. `6` in `6x4`. */
  readonly wheelPositions: number;

  /** Number of driven wheel positions, e.g. `4` in `6x4`. */
  readonly drivenPositions: number;

  /** Number of steered wheel positions, e.g. `4` in `6x2*4`, or `null` when not given. */
  readonly steeredPositions: number | null;

  /** Normalized form, e.g. `6x4`, `6x2*4` or `6x2/4`. */
  readonly value: string;

  private constructor(
    wheelPositions: number,
    drivenPositions: number,
    steeredPositions: number | null,
    separator: string | null,
  ) {
    this.wheelPositions = wheelPositions;
    this.drivenPositions = drivenPositions;
    this.steeredPositions = steeredPositions;
    this.value =
      steeredPositions === null
        ? `${wheelPositions}x${drivenPositions}`
        : `${wheelPositions}x${drivenPositions}${separator}${steeredPositions}`;
  }

  /** Number of axles, e.g. `3` for `6x4`. */
  get axleCount(): number {
    return this.wheelPositions / 2;
  }

  /** Number of driven axles, e.g. `2` for `6x4`. */
  get drivenAxleCount(): number {
    return this.drivenPositions / 2;
  }

  static tryParse(input: string | null | undefined): AxleConfiguration | null {
    if (input == null || input.trim().length === 0) return null;

    const match = INPUT_PATTERN.exec(sanitizeInput(input));
    if (match === null) return null;
    const groups = match.groups!;

    const positions = Number(groups["positions"]);
    const driven = Number(groups["driven"]);
    if (positions < MIN_WHEEL_POSITIONS || positions > MAX_WHEEL_POSITIONS || positions % 2 !== 0)
      return null;
    if (driven < 2 || driven > positions || driven % 2 !== 0) return null;

    let steered: number | null = null;
    let separator: string | null = null;
    if (groups["steered"] !== undefined) {
      steered = Number(groups["steered"]);
      if (steered < 2 || steered > positions || steered % 2 !== 0) return null;
      separator = groups["sep"]!;
    }

    return new AxleConfiguration(positions, driven, steered, separator);
  }

  static parse(input: string): AxleConfiguration {
    const result = AxleConfiguration.tryParse(input);
    if (result === null) throw new Error("Invalid axle configuration.");
    return result;
  }

  static isValid(input: string | null | undefined): boolean {
    return AxleConfiguration.tryParse(input) !== null;
  }

  /** Returns the display form, e.g. `6x4` or `6x2*4`. */
  static format(
    input: string | null | undefined,
    options?: AxleConfigurationFormatOptions,
  ): string | null {
    const r = AxleConfiguration.tryParse(input);
    if (r !== null) return r.toString();
    return fallback(input, options);
  }

  /** Returns the normalized form with a lower-case `x` and no spaces, e.g. `6x4` or `6x2*4`. */
  static normalize(
    input: string | null | undefined,
    options?: AxleConfigurationFormatOptions,
  ): string | null {
    const r = AxleConfiguration.tryParse(input);
    if (r !== null) return r.value;
    return fallback(input, options);
  }

  static isNormalized(input: string | null | undefined): boolean {
    return input != null && AxleConfiguration.normalize(input) === input;
  }

  /** Returns the normalized form, e.g. `6x4` or `6x2*4`. */
  toNormalizedString(): string {
    return this.value;
  }

  /** Returns the display form, e.g. `6x4` or `6x2*4`. */
  toString(): string {
    return this.value;
  }

  equals(other: AxleConfiguration | null | undefined): boolean {
    return other != null && this.value === other.value;
  }

  compareTo(other: AxleConfiguration | null | undefined): number {
    if (other == null) return 1;
    return (
      Math.sign(this.wheelPositions - other.wheelPositions) ||
      Math.sign(this.drivenPositions - other.drivenPositions) ||
      (this.value < other.value ? -1 : this.value > other.value ? 1 : 0)
    );
  }
}

function fallback(
  input: string | null | undefined,
  options?: AxleConfigurationFormatOptions,
): string | null {
  if (!options?.fallbackToTrimmedInputWhenInvalid || input == null) return null;
  const trimmed = input.trim();
  return trimmed.length > 0 ? trimmed : null;
}
