import { sanitizeInput } from "../internal/input-sanitization.js";
import type { PrimitiveTypeInfo } from "../primitive-type-info.js";
import { ValidationErrorReason } from "../validation/validation-error-reason.js";
import {
  invalidResult,
  validResult,
  type ValidationResult,
} from "../validation/validation-result.js";
import { YearMonth } from "./year-month.js";

/** Options shared by the string-in, string-out helpers. */
export interface CalendarDateFormatOptions {
  /** Return the trimmed original input instead of `null` when the input is invalid. */
  fallbackToTrimmedInputWhenInvalid?: boolean;
}

const MIN_YEAR = 1000;
const MAX_YEAR = 9999;

const SEPARATED_PATTERN =
  /^[\s\u0085]*(?<year>[0-9]{4})(?<sep>[-/])(?<month>[0-9]{1,2})\k<sep>(?<day>[0-9]{1,2})[\s\u0085]*$/;
const COMPACT_PATTERN =
  /^[\s\u0085]*(?<year>(?:19|20)[0-9]{2})(?<month>[0-9]{2})(?<day>[0-9]{2})[\s\u0085]*$/;

interface DateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

function match(input: string | null | undefined): RegExpExecArray | null {
  if (input == null || input.trim().length === 0) return null;
  const sanitized = sanitizeInput(input);
  return SEPARATED_PATTERN.exec(sanitized) ?? COMPACT_PATTERN.exec(sanitized);
}

function buildParts(m: RegExpExecArray): DateParts | null {
  const year = Number(m.groups!["year"]);
  const month = Number(m.groups!["month"]);
  const day = Number(m.groups!["day"]);
  if (year < MIN_YEAR || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    return null;
  }
  return { year, month, day };
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * A calendar date without time (`datum`), e.g. `2024-05-12`, as registries send it for first
 * registration, inspection and deregistration dates.
 *
 * Accepts ISO 8601 (`2024-05-12`), slashes (`2024/05/12`) and the compact register form
 * `20240512`, which is limited to the years 1900–2099 so other digit runs are not read as
 * dates. With a separator, month and day may have one digit (`2024-5-1`). The date must exist,
 * so `2023-02-29` is rejected. Day-first forms such as `12/05/2024` are not accepted because
 * they are read differently in different countries.
 *
 * Sources:
 * - https://www.iso.org/iso-8601-date-and-time-format.html — ISO 8601 date and time format
 */
export class CalendarDate {
  static readonly typeInfo: PrimitiveTypeInfo = Object.freeze({
    englishName: "Calendar Date",
    localizedName: "Datum",
    emoji: "📆",
    sources: Object.freeze(["https://www.iso.org/iso-8601-date-and-time-format.html"]),
  });

  /** Minimum supported year. */
  static readonly minYear = MIN_YEAR;

  /** Maximum supported year. */
  static readonly maxYear = MAX_YEAR;

  private constructor(
    /** Calendar year, e.g. `2024`. */
    readonly year: number,
    /** Calendar month (1–12). */
    readonly month: number,
    /** Day of month (1–31). */
    readonly day: number,
  ) {}

  /**
   * Creates a calendar date from the local year, month and day of a `Date`, discarding the
   * time. Throws when the year is outside {@link CalendarDate.minYear}–{@link CalendarDate.maxYear}.
   */
  static fromDate(date: Date): CalendarDate {
    const year = date.getFullYear();
    if (!Number.isInteger(year) || year < MIN_YEAR || year > MAX_YEAR) {
      throw new RangeError(`Year must be between ${MIN_YEAR} and ${MAX_YEAR}.`);
    }
    return new CalendarDate(year, date.getMonth() + 1, date.getDate());
  }

  static tryParse(input: string | null | undefined): CalendarDate | null {
    const m = match(input);
    if (m === null) return null;
    const parts = buildParts(m);
    return parts === null ? null : new CalendarDate(parts.year, parts.month, parts.day);
  }

  static parse(input: string): CalendarDate {
    const result = CalendarDate.tryParse(input);
    if (result === null) throw new Error("Invalid calendar date.");
    return result;
  }

  static isValid(input: string | null | undefined): boolean {
    return CalendarDate.tryParse(input) !== null;
  }

  /** Returns the ISO 8601 date, which is also the Swedish display form, e.g. `2024-05-12`. */
  static format(
    input: string | null | undefined,
    options?: CalendarDateFormatOptions,
  ): string | null {
    const parsed = CalendarDate.tryParse(input);
    if (parsed !== null) return parsed.toString();
    return fallback(input, options);
  }

  /** Returns the ISO 8601 date, e.g. `2024-05-12`. */
  static normalize(
    input: string | null | undefined,
    options?: CalendarDateFormatOptions,
  ): string | null {
    const parsed = CalendarDate.tryParse(input);
    if (parsed !== null) return parsed.toNormalizedString();
    return fallback(input, options);
  }

  static isNormalized(input: string | null | undefined): boolean {
    return input != null && CalendarDate.normalize(input) === input;
  }

  /** Describes why the input is not a calendar date, or reports it as valid. */
  static validate(input: string | null | undefined): ValidationResult {
    if (input == null || input.trim().length === 0) {
      return invalidResult(
        input,
        ValidationErrorReason.InputIsEmpty,
        "Input is empty or whitespace.",
        "Värdet är tomt.",
      );
    }
    const m = match(input);
    if (m === null) {
      return invalidResult(
        input,
        ValidationErrorReason.InvalidFormat,
        "Date must be written as YYYY-MM-DD, YYYY/MM/DD or YYYYMMDD.",
        "Datumet ska skrivas som ÅÅÅÅ-MM-DD, ÅÅÅÅ/MM/DD eller ÅÅÅÅMMDD.",
      );
    }
    if (buildParts(m) === null) {
      return invalidResult(
        input,
        ValidationErrorReason.InvalidDate,
        "The date does not exist.",
        "Datumet finns inte.",
      );
    }
    return validResult(input);
  }

  /** The date at midnight UTC. */
  toDate(): Date {
    return new Date(Date.UTC(this.year, this.month - 1, this.day));
  }

  /** Returns the year and month of the date, e.g. `2024-05`. */
  toYearMonth(): YearMonth {
    return YearMonth.create(this.year, this.month);
  }

  /** Returns the ISO 8601 date, e.g. `2024-05-12`. */
  toNormalizedString(): string {
    const mm = String(this.month).padStart(2, "0");
    const dd = String(this.day).padStart(2, "0");
    return `${String(this.year).padStart(4, "0")}-${mm}-${dd}`;
  }

  /** Returns the ISO 8601 date, e.g. `2024-05-12`. */
  toString(): string {
    return this.toNormalizedString();
  }

  equals(other: CalendarDate | null | undefined): boolean {
    return (
      other != null &&
      this.year === other.year &&
      this.month === other.month &&
      this.day === other.day
    );
  }

  compareTo(other: CalendarDate | null | undefined): number {
    if (other == null) return 1;
    return Math.sign(this.year - other.year || this.month - other.month || this.day - other.day);
  }
}

/** Masks a calendar date, e.g. `2024-05-12` → `****-**-**`. */
export function maskCalendarDate(date: CalendarDate): string {
  void date;
  return "****-**-**";
}

function fallback(
  input: string | null | undefined,
  options?: CalendarDateFormatOptions,
): string | null {
  if (options?.fallbackToTrimmedInputWhenInvalid !== true) return null;
  if (input == null) return null;
  const trimmed = input.trim();
  return trimmed.length > 0 ? trimmed : null;
}
