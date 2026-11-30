import { Decimal } from "../internal/decimal.js";
import { sanitizeInput } from "../internal/input-sanitization.js";
import type { PrimitiveTypeInfo } from "../primitive-type-info.js";
import { TextCandidate } from "../text-scanning/text-candidate.js";
import { TextCandidateCategory } from "../text-scanning/text-candidate-category.js";
import { TextMatchConfidence } from "../text-scanning/text-match-confidence.js";

/** Options for {@link WheelRimDimension.format} and {@link WheelRimDimension.normalize}. */
export interface WheelRimDimensionFormatOptions {
  fallbackToTrimmedInputWhenInvalid?: boolean;
}

const MIN_DIAMETER = Decimal.parse("10")!;
const MAX_DIAMETER = Decimal.parse("26")!;
const MIN_WIDTH = Decimal.parse("3")!;
const MAX_WIDTH = Decimal.parse("16")!;
const MIN_OFFSET_MM = -99;
const MAX_OFFSET_MM = 199;

const FLANGE = "(?<flange>JJ|JK|J|B|K|P|D)";
const HUMP = String.raw`(?:\s*(?<hump>EH2\+|EH2|EH1|FH|CH|H2|H|SL))?`;
const ET_OFFSET = String.raw`(?:\s*ET\s*(?<et>-?[0-9]{1,3}))?`;
const OFFSET = String.raw`(?:\s*ET\s*(?<et>-?[0-9]{1,3})|\s+-\s*(?<dash>[0-9]{1,3}))?`;
const TRUCK_RIM_DIAMETERS: readonly string[] = ["17.5", "19.5", "22.5", "24.5"];

const INCH_MARKER = /["”″]|(?<!\p{L})[Tt][Uu][Mm][Ss]?(?!\p{L})/gu;

const DIAMETER_ONLY_PATTERN =
  /^\s*(?:[Rr]\s*(?<r>[0-9]{2}(?:[.,][0-9])?)|(?<marked>[0-9]{2}(?:[.,][0-9])?)\s*(?:["”″]|[Tt][Uu][Mm][Ss]?))\s*$/u;

const NORMAL_PATTERN = new RegExp(
  String.raw`^\s*(?<diameter>[0-9]{2}(?:[.,][0-9]{1,2})?)\s*[x×]\s*(?<width>[0-9]{1,2}(?:[.,][0-9]{1,2})?)\s*` +
    FLANGE +
    "?" +
    HUMP +
    ET_OFFSET +
    String.raw`\s*$`,
  "i",
);

const REVERSED_PATTERN = new RegExp(
  String.raw`^\s*(?<width>[0-9]{1,2}(?:[.,][0-9]{1,2})?)\s*(?:` +
    FLANGE +
    String.raw`\s*[x×]?|[x×])\s*(?<diameter>[0-9]{2}(?:[.,][0-9]{1,2})?)` +
    HUMP +
    OFFSET +
    String.raw`\s*$`,
  "i",
);

const SCAN_PATTERN =
  /(?<![\p{L}\p{N}_])\d{1,2}(?:[.,]\d{1,2})?[\s\u0085]*(?:JJ|JK|J|B|K|P|D)?[\s\u0085]*[x×][\s\u0085]*\d{1,2}(?:[.,]\d{1,2})?[\s\u0085]*(?:JJ|JK|J|B|K|P|D)?(?:H2|H)?(?:[\s\u0085]*ET[\s\u0085]*-?\d{1,3})?(?![\p{L}\p{N}_])/giu;

/**
 * Wheel rim size notation (`fälgdimension`) such as `18x7J`: rim diameter in inches,
 * width in inches and optional flange type, hump code and offset.
 *
 * Accepts both diameter-first (`16x6.5J`) and width-first (`6.5Jx16`, `6.50J15`) notation,
 * truck rims without a flange letter in either order (`22.5x11.75`, `11.75x22.5`), a hump
 * code (`6Jx15H2`) and an offset written as `ET51` or, as in the Swedish vehicle register,
 * a trailing `- 44` after a width-first size with a flange letter (`6.00J15 - 44`). Without a
 * flange letter, a width-first reading is only used for truck rims (`11.75x22.5`), so `6x15`
 * swaps to `15x6` while `10x20` stays a 10-inch rim that is 20 inches wide and is rejected.
 *
 * Inch marks and the Swedish word `tum` are ignored (`17"x7"`, `17 tum x 7,5`, `17x7,5 tum`).
 * A diameter on its own parses when it is marked as such, `R17`, `17"` or `17 tum`, and is a
 * whole inch or a truck size such as `22.5`; then {@link WheelRimDimension.widthInches} is `null`.
 *
 * Sources:
 * - https://en.wikipedia.org/wiki/Wheel_sizing
 * - https://www.etrto.org/
 */
export class WheelRimDimension {
  static readonly typeInfo: PrimitiveTypeInfo = Object.freeze({
    englishName: "Wheel Rim Dimension",
    localizedName: "Fälgdimension",
    emoji: "⭕",
    sources: Object.freeze([
      "https://en.wikipedia.org/wiki/Wheel_sizing",
      "https://www.etrto.org/",
    ]),
  });

  /** Normalized compact form, e.g. `18x7J`, or `R17` when only the diameter is known. */
  readonly value: string;

  /** Flange type code, e.g. `J` or `JJ`, or an empty string when unspecified. */
  readonly flangeType: string;

  /** Hump (bead seat) code, e.g. `H2` in `6Jx15H2`, or `null` when unspecified. */
  readonly humpCode: string | null;

  /** Offset (`inpressningsdjup`, ET) in millimetres, e.g. `51` in `6.5Jx16 ET51`, or `null`. */
  readonly offsetMm: number | null;

  private readonly exactDiameter: Decimal;
  private readonly exactWidth: Decimal | null;

  private constructor(
    diameter: Decimal,
    width: Decimal | null,
    flangeType: string,
    humpCode: string | null,
    offsetMm: number | null,
  ) {
    this.exactDiameter = diameter;
    this.exactWidth = width;
    this.flangeType = flangeType;
    this.humpCode = humpCode;
    this.offsetMm = offsetMm;
    this.value = this.build(false);
  }

  /** Rim diameter in inches, e.g. `18`. */
  get diameterInches(): number {
    return this.exactDiameter.toNumber();
  }

  /** Rim width in inches, e.g. `7`, or `null` when only the diameter is given, e.g. `R17`. */
  get widthInches(): number | null {
    return this.exactWidth?.toNumber() ?? null;
  }

  static tryParse(input: string | null | undefined): WheelRimDimension | null {
    if (input == null || input.trim().length === 0) return null;
    const sanitized = sanitizeInput(input).trim();

    const diameterOnly = DIAMETER_ONLY_PATTERN.exec(sanitized);
    if (diameterOnly !== null) {
      const d = decimalOf(diameterOnly.groups!["r"] ?? diameterOnly.groups!["marked"]!);
      if (d === null || d.compareTo(MIN_DIAMETER) < 0 || d.compareTo(MAX_DIAMETER) > 0) return null;
      const whole = d.compareTo(d.round(0)) === 0;
      if (!whole && !TRUCK_RIM_DIAMETERS.some((v) => d.compareTo(Decimal.parse(v)!) === 0)) {
        return null;
      }
      return new WheelRimDimension(d, null, "", null, null);
    }

    const trimmed = sanitized.replace(INCH_MARKER, " ").trim();

    const normal = NORMAL_PATTERN.exec(trimmed);
    const fromNormal = normal === null ? null : WheelRimDimension.create(normal);
    if (fromNormal !== null) return fromNormal;

    const reversed = REVERSED_PATTERN.exec(trimmed);
    if (reversed === null) return null;
    const groups = reversed.groups!;
    if (normal !== null && groups["flange"] === undefined && !looksLikeTruckRim(reversed))
      return null;
    if (groups["dash"] !== undefined && groups["flange"] === undefined) return null;
    return WheelRimDimension.create(reversed);
  }

  private static create(match: RegExpExecArray): WheelRimDimension | null {
    const groups = match.groups!;
    const diameter = decimalOf(groups["diameter"]!);
    const width = decimalOf(groups["width"]!);
    if (diameter === null || width === null) return null;
    if (diameter.compareTo(MIN_DIAMETER) < 0 || diameter.compareTo(MAX_DIAMETER) > 0) return null;
    if (width.compareTo(MIN_WIDTH) < 0 || width.compareTo(MAX_WIDTH) > 0) return null;

    let offset: number | null = null;
    const et = groups["et"] ?? groups["dash"];
    if (et !== undefined) {
      offset = Number(et);
      if (offset < MIN_OFFSET_MM || offset > MAX_OFFSET_MM) return null;
    }

    return new WheelRimDimension(
      diameter,
      width,
      groups["flange"]?.toUpperCase() ?? "",
      groups["hump"]?.toUpperCase() ?? null,
      offset,
    );
  }

  static parse(input: string): WheelRimDimension {
    const result = WheelRimDimension.tryParse(input);
    if (result === null) throw new Error("Invalid wheel rim dimension.");
    return result;
  }

  static isValid(input: string | null | undefined): boolean {
    return WheelRimDimension.tryParse(input) !== null;
  }

  /** Returns the spaced display form, e.g. `18 x 7 J`, `15 x 6 J H2`, `16 x 6.5 J ET51` or `17"`. */
  static format(
    input: string | null | undefined,
    options?: WheelRimDimensionFormatOptions,
  ): string | null {
    const parsed = WheelRimDimension.tryParse(input);
    if (parsed !== null) return parsed.toString();
    return fallback(input, options);
  }

  /** Returns the compact form, e.g. `18x7J`, `15x6JH2`, `16x6.5J ET51` or `R17`. */
  static normalize(
    input: string | null | undefined,
    options?: WheelRimDimensionFormatOptions,
  ): string | null {
    const parsed = WheelRimDimension.tryParse(input);
    if (parsed !== null) return parsed.value;
    return fallback(input, options);
  }

  static isNormalized(input: string | null | undefined): boolean {
    return input != null && WheelRimDimension.normalize(input) === input;
  }

  /** Finds wheel rim dimensions in unstructured text, e.g. `18x7J` or `7.5Jx17`. */
  static findCandidatesInText(text: string): readonly TextCandidate<WheelRimDimension>[] {
    if (!text) return [];

    const out: TextCandidate<WheelRimDimension>[] = [];
    const pattern = new RegExp(SCAN_PATTERN.source, SCAN_PATTERN.flags);
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(text)) !== null) {
      const value = WheelRimDimension.tryParse(match[0]);
      if (value === null) continue;
      out.push(
        new TextCandidate<WheelRimDimension>({
          startIndex: match.index,
          length: match[0].length,
          originalText: match[0],
          typeName: "WheelRimDimension",
          category: TextCandidateCategory.Vehicle,
          normalizedForm: value.toNormalizedString(),
          formattedForm: value.toString(),
          maskedForm: maskWheelRimDimension(value),
          confidence: TextMatchConfidence.Medium,
          value,
        }),
      );
    }

    return out;
  }

  /** Returns the compact form, e.g. `18x7J` or `R17`. */
  toNormalizedString(): string {
    return this.value;
  }

  /** Returns the spaced display form, e.g. `18 x 7 J`, `16 x 6.5 J ET51` or `17"`. */
  toString(): string {
    return this.build(true);
  }

  equals(other: WheelRimDimension | null | undefined): boolean {
    return (
      other != null &&
      this.exactDiameter.equals(other.exactDiameter) &&
      (this.exactWidth === null
        ? other.exactWidth === null
        : other.exactWidth !== null && this.exactWidth.equals(other.exactWidth)) &&
      this.flangeType === other.flangeType &&
      this.humpCode === other.humpCode &&
      this.offsetMm === other.offsetMm
    );
  }

  compareTo(other: WheelRimDimension | null | undefined): number {
    if (other == null) return 1;
    const byDiameter = this.exactDiameter.compareTo(other.exactDiameter);
    if (byDiameter !== 0) return byDiameter;
    const byWidth =
      this.exactWidth === null
        ? other.exactWidth === null
          ? 0
          : -1
        : other.exactWidth === null
          ? 1
          : this.exactWidth.compareTo(other.exactWidth);
    if (byWidth !== 0) return byWidth;
    return (
      compareOrdinal(this.flangeType, other.flangeType) ||
      compareOrdinal(this.humpCode, other.humpCode) ||
      compareNullable(this.offsetMm, other.offsetMm)
    );
  }

  private build(spaced: boolean): string {
    const d = this.exactDiameter.toTrimmedString();
    if (this.exactWidth === null) return spaced ? `${d}"` : `R${d}`;
    const w = this.exactWidth.toTrimmedString();
    const offset = this.offsetMm === null ? null : `ET${this.offsetMm}`;
    if (spaced) {
      return [d, "x", w, this.flangeType || null, this.humpCode, offset]
        .filter((part) => part !== null)
        .join(" ");
    }
    const core = `${d}x${w}${this.flangeType}${this.humpCode ?? ""}`;
    return offset === null ? core : `${core} ${offset}`;
  }

  /** @internal Exposes the parsed scale, which masking mirrors star for star. */
  get _exactParts(): { diameter: Decimal; width: Decimal | null } {
    return { diameter: this.exactDiameter, width: this.exactWidth };
  }
}

/**
 * Returns a masked rim dimension keeping the flange and hump codes, e.g. `18x7J` becomes
 * `** x * J`, `16x6.5J ET51` becomes `** x *** J ET**` and `R17` becomes `R**`.
 */
export function maskWheelRimDimension(dimension: WheelRimDimension): string {
  const { diameter, width } = dimension._exactParts;
  const d = "*".repeat(diameter.toString().length);
  if (width === null) return `R${d}`;
  const w = "*".repeat(width.toString().length);
  let masked =
    dimension.flangeType.length > 0 ? `${d} x ${w} ${dimension.flangeType}` : `${d} x ${w}`;
  if (dimension.humpCode !== null) masked += ` ${dimension.humpCode}`;
  if (dimension.offsetMm !== null) masked += ` ET${"*".repeat(String(dimension.offsetMm).length)}`;
  return masked;
}

function compareOrdinal(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return -1;
  if (b === null) return 1;
  return a < b ? -1 : 1;
}

function compareNullable(a: number | null, b: number | null): number {
  if (a === null) return b === null ? 0 : -1;
  if (b === null) return 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

function decimalOf(text: string): Decimal | null {
  return Decimal.parse(text.replace(",", "."));
}

function fallback(
  input: string | null | undefined,
  options?: WheelRimDimensionFormatOptions,
): string | null {
  if (options?.fallbackToTrimmedInputWhenInvalid !== true || input == null) return null;
  const trimmed = input.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function looksLikeTruckRim(match: RegExpExecArray): boolean {
  const groups = match.groups!;
  if (/[.,]/.test(groups["width"]!)) return true;
  const diameter = decimalOf(groups["diameter"]!);
  return (
    diameter !== null &&
    TRUCK_RIM_DIAMETERS.some((value) => diameter.compareTo(Decimal.parse(value)!) === 0)
  );
}
