import { foldOrdinalIgnoreCase } from "../internal/case-folding.js";
import { sanitizeInput } from "../internal/input-sanitization.js";
import type { PrimitiveTypeInfo } from "../primitive-type-info.js";
import { ValidationErrorReason } from "../validation/validation-error-reason.js";
import {
  invalidResult,
  validResult,
  type ValidationResult,
} from "../validation/validation-result.js";
import { VehicleIdentificationNumber } from "./vehicle-identification-number.js";

/** Options shared by the string-in, string-out helpers. */
export interface ChassisNumberFormatOptions {
  /** Return the trimmed original input instead of `null` when the input is invalid. */
  fallbackToTrimmedInputWhenInvalid?: boolean;
}

const MIN_LENGTH = 4;
const MAX_LENGTH = 20;
const MAX_INPUT_LENGTH = 60;
const SEPARATORS = /[\s\u0085-]+/g;
const ALLOWED_CHARACTERS = /^[A-Z0-9]+$/;
const DIGIT = /[0-9]/;

type CheckResult =
  | { readonly reason: null; readonly compact: string }
  | { readonly reason: ValidationErrorReason; readonly compact: null };

function check(input: string | null | undefined): CheckResult {
  const fail = (reason: ValidationErrorReason): CheckResult => ({ reason, compact: null });
  if (input == null || input.trim().length === 0) return fail(ValidationErrorReason.InputIsEmpty);
  if (input.length > MAX_INPUT_LENGTH) return fail(ValidationErrorReason.InputTooLong);
  const compact = foldOrdinalIgnoreCase(sanitizeInput(input).replace(SEPARATORS, ""));
  if (compact.length === 0) return fail(ValidationErrorReason.InputIsEmpty);
  if (!ALLOWED_CHARACTERS.test(compact)) return fail(ValidationErrorReason.InvalidCharacters);
  if (compact.length < MIN_LENGTH) return fail(ValidationErrorReason.InputTooShort);
  if (compact.length > MAX_LENGTH) return fail(ValidationErrorReason.InputTooLong);
  if (!DIGIT.test(compact)) return fail(ValidationErrorReason.InvalidFormat);
  return { reason: null, compact };
}

/**
 * A chassis or serial number (`chassinummer`, `tillverkningsnummer`) as registered for older
 * vehicles, trailers and machines that have no 17-character VIN, e.g. `AB12345`.
 *
 * This is a lenient type: spaces and hyphens are removed and letters upper-cased, so
 * `AB 12345` and `ab-12345` both become `AB12345`. The result must be 4 to 20 ASCII letters or
 * digits with at least one digit. No check digit is verified. A value that is also a valid
 * {@link VehicleIdentificationNumber} is accepted and flagged with {@link ChassisNumber.isVin};
 * use `VehicleIdentificationNumber` directly when only VINs are acceptable.
 *
 * Sources:
 * - https://www.transportstyrelsen.se/
 * - https://en.wikipedia.org/wiki/Vehicle_identification_number
 */
export class ChassisNumber {
  static readonly typeInfo: PrimitiveTypeInfo = Object.freeze({
    englishName: "Chassis Number",
    localizedName: "Chassinummer",
    emoji: "🔩",
    sources: Object.freeze([
      "https://www.transportstyrelsen.se/",
      "https://en.wikipedia.org/wiki/Vehicle_identification_number",
    ]),
  });

  /** Minimum length after removing spaces and hyphens. */
  static readonly minLength = MIN_LENGTH;

  /** Maximum length after removing spaces and hyphens. */
  static readonly maxLength = MAX_LENGTH;

  /** Normalized chassis number, upper case without spaces or hyphens, e.g. `AB12345`. */
  readonly value: string;

  /** Whether the value is also a valid 17-character {@link VehicleIdentificationNumber}. */
  readonly isVin: boolean;

  private constructor(value: string) {
    this.value = value;
    this.isVin = VehicleIdentificationNumber.isValid(value);
  }

  static tryParse(input: string | null | undefined): ChassisNumber | null {
    const result = check(input);
    return result.reason === null ? new ChassisNumber(result.compact) : null;
  }

  static parse(input: string): ChassisNumber {
    const result = ChassisNumber.tryParse(input);
    if (result === null) throw new Error("Invalid chassis number.");
    return result;
  }

  static isValid(input: string | null | undefined): boolean {
    return ChassisNumber.tryParse(input) !== null;
  }

  /** Returns the chassis number in upper case without spaces or hyphens, e.g. `AB12345`. */
  static format(
    input: string | null | undefined,
    options?: ChassisNumberFormatOptions,
  ): string | null {
    const r = ChassisNumber.tryParse(input);
    if (r !== null) return r.toString();
    return fallback(input, options);
  }

  /** Returns the chassis number in upper case without spaces or hyphens, e.g. `AB12345`. */
  static normalize(
    input: string | null | undefined,
    options?: ChassisNumberFormatOptions,
  ): string | null {
    const r = ChassisNumber.tryParse(input);
    if (r !== null) return r.value;
    return fallback(input, options);
  }

  static isNormalized(input: string | null | undefined): boolean {
    return input != null && ChassisNumber.normalize(input) === input;
  }

  /** Describes why the input is not a chassis number, or reports it as valid. */
  static validate(input: string | null | undefined): ValidationResult {
    switch (check(input).reason) {
      case null:
        return validResult(input);
      case ValidationErrorReason.InputIsEmpty:
        return invalidResult(
          input,
          ValidationErrorReason.InputIsEmpty,
          "Input is empty or whitespace.",
          "Värdet är tomt.",
        );
      case ValidationErrorReason.InvalidCharacters:
        return invalidResult(
          input,
          ValidationErrorReason.InvalidCharacters,
          "Chassis number may only contain the letters A–Z and digits.",
          "Chassinumret får bara innehålla bokstäverna A–Z och siffror.",
        );
      case ValidationErrorReason.InputTooShort:
        return invalidResult(
          input,
          ValidationErrorReason.InputTooShort,
          `Chassis number must have at least ${MIN_LENGTH} characters.`,
          `Chassinumret måste ha minst ${MIN_LENGTH} tecken.`,
        );
      case ValidationErrorReason.InputTooLong:
        return invalidResult(
          input,
          ValidationErrorReason.InputTooLong,
          `Chassis number can have at most ${MAX_LENGTH} characters.`,
          `Chassinumret får ha högst ${MAX_LENGTH} tecken.`,
        );
      default:
        return invalidResult(
          input,
          ValidationErrorReason.InvalidFormat,
          "Chassis number must contain at least one digit.",
          "Chassinumret måste innehålla minst en siffra.",
        );
    }
  }

  /** Returns the normalized chassis number, e.g. `AB12345`. */
  toNormalizedString(): string {
    return this.value;
  }

  /** Returns the normalized chassis number, e.g. `AB12345`. */
  toString(): string {
    return this.value;
  }

  equals(other: ChassisNumber | null | undefined): boolean {
    return other != null && this.value === other.value;
  }

  compareTo(other: ChassisNumber | null | undefined): number {
    if (other == null) return 1;
    return this.value < other.value ? -1 : this.value > other.value ? 1 : 0;
  }
}

function fallback(
  input: string | null | undefined,
  options?: ChassisNumberFormatOptions,
): string | null {
  if (!options?.fallbackToTrimmedInputWhenInvalid || input == null) return null;
  const trimmed = input.trim();
  return trimmed.length > 0 ? trimmed : null;
}
