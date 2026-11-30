import { collapseWhitespace } from "../internal/input-sanitization.js";
import type { PrimitiveTypeInfo } from "../primitive-type-info.js";
import { TextCandidate } from "../text-scanning/text-candidate.js";
import { TextCandidateCategory } from "../text-scanning/text-candidate-category.js";
import { TextMatchConfidence } from "../text-scanning/text-match-confidence.js";

/** Options for {@link TireDimension.format} and {@link TireDimension.normalize}. */
export interface TireDimensionFormatOptions {
  fallbackToTrimmedInputWhenInvalid?: boolean;
}

/** The notation a {@link TireDimension} was written in. */
export const TireSizeNotation = {
  Unknown: 0,
  /** Metric width and aspect ratio, e.g. `205/55R16` or bias-ply `130/60-13`. */
  Metric: 1,
  /** Metric width without aspect ratio, e.g. `155R13` or `185R14C`. */
  MetricWithoutAspectRatio: 2,
  /** Width in inches, e.g. `12R22.5`, `11.00-28` or `8.5-14`. */
  Inch: 3,
  /** Overall diameter by width in inches, e.g. `25x8-12` or `31x10.50R15`. */
  Flotation: 4,
  /** Small-wheel size with two alternative widths in inches, e.g. `4.80/4.00-8` for trailers and garden machines. */
  SmallWheel: 5,
} as const;

export type TireSizeNotation = (typeof TireSizeNotation)[keyof typeof TireSizeNotation];

/** US service-type prefix of a {@link TireDimension}. */
export const TireServiceType = {
  /** No prefix, as on European ISO metric sizes. */
  Unknown: 0,
  /** `P`, P-metric passenger car tire, e.g. `P215/65R15`. */
  Passenger: 1,
  /** `LT`, light truck tire, e.g. `LT265/70R17`. */
  LightTruck: 2,
} as const;

export type TireServiceType = (typeof TireServiceType)[keyof typeof TireServiceType];

const MIN_WIDTH_MM = 100;
const MAX_WIDTH_MM = 400;
const MAX_RADIAL_WIDTH_MM = 999;
const MIN_HYPHEN_WIDTH_MM = 60;
const MIN_ASPECT_RATIO = 20;
const MAX_ASPECT_RATIO = 90;
const MIN_RIM_INCHES = 10;
const MAX_RIM_INCHES = 26.5;
const MIN_INCH_RIM_INCHES = 8;
const MAX_INCH_RIM_INCHES = 54;
const MIN_WHOLE_INCH_WIDTH_RIM_INCHES = 15;
const MIN_AGRICULTURAL_WIDE_RIM_INCHES = 20;
const MIN_AGRICULTURAL_ASPECT_RATIO = 60;
const MIN_WIDTH_INCHES = 3;
const MAX_WIDTH_INCHES = 30;
const MIN_OVERALL_DIAMETER_INCHES = 15;
const MAX_OVERALL_DIAMETER_INCHES = 60;
const MIN_SMALL_WHEEL_RIM_INCHES = 4;
const MAX_SMALL_WHEEL_RIM_INCHES = 12;
const MIN_LOAD_INDEX = 0;
const MAX_LOAD_INDEX = 279;

const RIM = String.raw`(?<rim>[0-9]{1,2}(?:[.,][0-9])?)`;
const SERVICE_PREFIX = String.raw`(?<svc>[Pp]|[Ll][Tt])?`;
const FLAGS = String.raw`(?<flags>(?:\s*(?:[Xx][Ll]|[Rr][Ff]|[Rr][Ee][Ii][Nn][Ff][Oo][Rr][Cc][Ee][Dd]|[Mm]\+[Ss]|[Mm]&[Ss]|[Mm]\/[Ss]|3[Pp][Mm][Ss][Ff]))*)`;
const SUFFIX =
  String.raw`\s?(?<c>C)?\s?(?:[(\s]?(?<load>[0-9]{2,3})(?:\/(?<dual>[0-9]{2,3}))?\s?\)?\s?(?<speed>[A-Za-z])?\s?\)?\s?)?` +
  FLAGS +
  String.raw`\s*`;

const METRIC_PATTERN = new RegExp(
  String.raw`^\s*` +
    SERVICE_PREFIX +
    String.raw`(?<width>[0-9]{3})\/(?<aspect>[0-9]{2})\s*(?<z>[Zz](?=[Rr]))?(?<cons>[RDBrdb])\s*[xX]?\s*` +
    RIM +
    SUFFIX +
    "$",
  "u",
);

const METRIC_HYPHEN_PATTERN = new RegExp(
  String.raw`^\s*(?<width>[1-9][0-9]{1,2})\/(?<aspect>[0-9]{2})\s*-\s*` + RIM + SUFFIX + "$",
  "u",
);

const METRIC_WITHOUT_ASPECT_PATTERN = new RegExp(
  String.raw`^\s*` +
    SERVICE_PREFIX +
    String.raw`(?<width>[0-9]{3})\s*(?<cons>[RDBrdb])\s*[xX]?\s*` +
    RIM +
    SUFFIX +
    "$",
  "u",
);

const INCH_PATTERN = new RegExp(
  String.raw`^\s*(?<width>[0-9]{1,2}(?:[.,][0-9]{1,2})?)\s*(?:(?<cons>[RDBrdb])|(?<hyphen>-))\s*` +
    RIM +
    SUFFIX +
    "$",
  "u",
);

const FLOTATION_PATTERN = new RegExp(
  String.raw`^\s*` +
    SERVICE_PREFIX +
    String.raw`(?<diameter>[0-9]{2}(?:[.,][0-9]{1,2})?)\s*[xX×]\s*(?<width>[0-9]{1,2}(?:[.,][0-9]{1,2})?)\s*(?:(?<cons>[RDBrdb])|(?<hyphen>-))\s*` +
    RIM +
    SUFFIX +
    "$",
  "u",
);

const SMALL_WHEEL_PATTERN = new RegExp(
  String.raw`^\s*(?<width>[0-9][.,][0-9]{2})\/(?<alt>[0-9][.,][0-9]{2})\s*-\s*` +
    RIM +
    SUFFIX +
    "$",
  "u",
);

const SCAN_PATTERN =
  /(?<![0-9.,:/])(?:(?<![A-Za-z])(?:P|LT))?(?:[0-9]{3}\/[0-9]{2}\s*Z?[RDBrdb]\s*[0-9]{2}(?:[.,][0-9])?|[0-9]{3}[Rr][0-9]{2}|[0-9]{2}[xX][0-9]{1,2}(?:[.,][0-9]{1,2})?[Rr][0-9]{2})C?(?:\s+([0-9]{2,3})(?:\/([0-9]{2,3}))?\s*([A-Za-z])?(?![A-Za-z]))?(?:\s+(?:XL|RF|M\+S|M&S|3PMSF)(?![A-Za-z0-9]))*(?![0-9])(?![.,:][0-9])/gu;

/**
 * Tire size notation (`däckdimension`), e.g. `205/55R16` or `315/70R22.5 154/150L` for
 * commercial truck tires, with optional load index, speed symbol, dual load index for
 * twin-mounted tires, and commercial `C` designation.
 *
 * Besides ISO metric sizes, the notations still found in the Swedish vehicle register and on
 * older, agricultural, ATV and motorcycle tires are accepted (see {@link TireSizeNotation}):
 * - `155R13`, `185R14C` — metric width without aspect ratio.
 * - `12R22.5`, `11.00-28`, `8.5-14` — width in inches.
 * - `25x8-12`, `31x10.50R15` — overall diameter × width in inches (flotation).
 * - `130/60-13` — metric bias-ply size with a hyphen instead of a construction letter.
 * - `4.80/4.00-8` — small-wheel size with two alternative widths in inches.
 *
 * Markings are also read: `ZR` inside the size (`205/55ZR16`, {@link TireDimension.hasZSpeedRating}),
 * the US service prefixes `P` and `LT` (`LT265/70R17`, {@link TireDimension.serviceType}), and
 * trailing `XL`/`RF`/`Reinforced`, `M+S`/`M&S`/`M/S` and `3PMSF` flags
 * ({@link TireDimension.isReinforced}, {@link TireDimension.isMudAndSnow},
 * {@link TireDimension.isSevereSnowRated}).
 *
 * A hyphen between width and rim means bias-ply construction, so `construction` is `D`,
 * while the normalized form keeps the hyphen. `Rx` (`155/80Rx13`) and a load index in
 * parentheses (`195/65 R15 (95)T`) are accepted too.
 *
 * Sources:
 * - https://www.iso.org/standard/4600.html
 * - https://en.wikipedia.org/wiki/Tire_code
 */
export class TireDimension {
  static readonly typeInfo: PrimitiveTypeInfo = Object.freeze({
    englishName: "Tire Dimension",
    localizedName: "Däckdimension",
    emoji: "🛞",
    sources: Object.freeze([
      "https://www.iso.org/standard/4600.html",
      "https://en.wikipedia.org/wiki/Tire_code",
    ]),
  });

  /** Section width in millimetres, e.g. `205`, or `null` when the width is given in inches. */
  readonly widthMm: number | null;

  /** Section width in inches, e.g. `11` in `11.00-28` or `8` in `25x8-12`; `null` for metric sizes. */
  readonly widthInches: number | null;

  /** Second, alternative section width in inches for small-wheel sizes, e.g. `4` in `4.80/4.00-8`; otherwise `null`. */
  readonly alternateWidthInches: number | null;

  /** Aspect ratio, e.g. `55`, or `null` when the notation has none, e.g. `155R13`. */
  readonly aspectRatio: number | null;

  /** Overall tire diameter in inches for flotation sizes, e.g. `25` in `25x8-12`; otherwise `null`. */
  readonly overallDiameterInches: number | null;

  /** The size notation the value was written in, e.g. `TireSizeNotation.Metric`. */
  readonly notation: TireSizeNotation;

  /** Construction code: `R` radial, `D` diagonal (also for hyphenated bias-ply sizes), `B` bias belt. */
  readonly construction: string;

  /** Rim diameter in inches, e.g. `16` or `22.5` for half-inch commercial rims. */
  readonly rimDiameterInches: number;

  /** Whether the tire carries the commercial `C` designation. */
  readonly isCommercial: boolean;

  /** Optional load index, e.g. `91` in `205/55R16 91H`. */
  readonly loadIndex: number | null;

  /** Optional dual (twin-mounted) load index, e.g. `150` in `315/70R22.5 154/150L`. */
  readonly dualLoadIndex: number | null;

  /** Optional speed rating letter, e.g. `H` in `205/55R16 91H`. */
  readonly speedRating: string | null;

  /** Whether the size carries the `ZR` marking for tires rated above 240 km/h, e.g. `205/55ZR16`. */
  readonly hasZSpeedRating: boolean;

  /** US service-type prefix, e.g. `TireServiceType.LightTruck` for `LT265/70R17`. */
  readonly serviceType: TireServiceType;

  /** Whether the tire is marked reinforced (`XL`, `RF` or `Reinforced`). */
  readonly isReinforced: boolean;

  /** Whether the tire is marked mud and snow (`M+S`, `M&S` or `M/S`). */
  readonly isMudAndSnow: boolean;

  /** Whether the tire carries the three-peak mountain snowflake marking (`3PMSF`). */
  readonly isSevereSnowRated: boolean;

  /**
   * Normalized compact form, e.g. `205/55R16`, `205/55R16 91H`, `315/70R22.5 154/150L`,
   * `155R13`, `11.00-28`, `25x8-12`, `205/55ZR16`, `LT265/70R17` or `205/55R16 91V XL`.
   */
  readonly value: string;

  private readonly hyphen: boolean;
  private readonly widthText: string | null;
  private readonly diameterText: string | null;
  private readonly alternateText: string | null;

  private constructor(parts: TireParts) {
    this.notation = parts.notation;
    this.widthMm = parts.widthMm;
    this.widthInches = parts.widthText === null ? null : Number(parts.widthText);
    this.alternateWidthInches = parts.alternateText === null ? null : Number(parts.alternateText);
    this.aspectRatio = parts.aspectRatio;
    this.overallDiameterInches = parts.diameterText === null ? null : Number(parts.diameterText);
    this.construction = parts.construction;
    this.rimDiameterInches = parts.rimDiameterInches;
    this.isCommercial = parts.isCommercial;
    this.loadIndex = parts.loadIndex;
    this.dualLoadIndex = parts.dualLoadIndex;
    this.speedRating = parts.speedRating;
    this.hyphen = parts.hyphen;
    this.widthText = parts.widthText;
    this.diameterText = parts.diameterText;
    this.alternateText = parts.alternateText;
    this.hasZSpeedRating = parts.hasZSpeedRating;
    this.serviceType = parts.serviceType;
    this.isReinforced = parts.isReinforced;
    this.isMudAndSnow = parts.isMudAndSnow;
    this.isSevereSnowRated = parts.isSevereSnowRated;
    this.value = this.buildCore(true) + this.buildLoadSuffix() + this.buildFlagSuffix();
  }

  static tryParse(input: string | null | undefined): TireDimension | null {
    if (input == null || input.trim().length === 0) return null;

    const trimmed = collapseWhitespace(input);
    let match: RegExpExecArray | null;

    if ((match = METRIC_PATTERN.exec(trimmed)) !== null) {
      const width = Number(group(match, "width"));
      const aspect = Number(group(match, "aspect"));
      if (aspect < MIN_ASPECT_RATIO || aspect > MAX_ASPECT_RATIO) return null;
      if (width >= MIN_WIDTH_MM && width <= MAX_WIDTH_MM) {
        const standard = TireDimension.create(
          match,
          TireSizeNotation.Metric,
          width,
          null,
          null,
          aspect,
          null,
          MIN_RIM_INCHES,
          MAX_RIM_INCHES,
        );
        if (standard !== null) return standard;
      }
      if (width < MIN_WIDTH_MM || width > MAX_RADIAL_WIDTH_MM) return null;
      if (group(match, "cons")!.toUpperCase() !== "R") return null;
      if (width <= MAX_WIDTH_MM && aspect < MIN_AGRICULTURAL_ASPECT_RATIO) return null;
      return TireDimension.create(
        match,
        TireSizeNotation.Metric,
        width,
        null,
        null,
        aspect,
        null,
        width > MAX_WIDTH_MM ? MIN_AGRICULTURAL_WIDE_RIM_INCHES : MAX_RIM_INCHES,
        MAX_INCH_RIM_INCHES,
      );
    }

    if ((match = METRIC_HYPHEN_PATTERN.exec(trimmed)) !== null) {
      const width = Number(group(match, "width"));
      const aspect = Number(group(match, "aspect"));
      if (width < MIN_HYPHEN_WIDTH_MM || width > MAX_WIDTH_MM) return null;
      if (aspect < MIN_ASPECT_RATIO || aspect > MAX_ASPECT_RATIO) return null;
      return TireDimension.create(
        match,
        TireSizeNotation.Metric,
        width,
        null,
        null,
        aspect,
        null,
        MIN_RIM_INCHES,
        MAX_RIM_INCHES,
      );
    }

    if ((match = METRIC_WITHOUT_ASPECT_PATTERN.exec(trimmed)) !== null) {
      const width = Number(group(match, "width"));
      if (width < MIN_WIDTH_MM || width > MAX_WIDTH_MM) return null;
      return TireDimension.create(
        match,
        TireSizeNotation.MetricWithoutAspectRatio,
        width,
        null,
        null,
        null,
        null,
        MIN_RIM_INCHES,
        MAX_RIM_INCHES,
      );
    }

    if ((match = FLOTATION_PATTERN.exec(trimmed)) !== null) {
      const diameterText = decimalText(group(match, "diameter")!);
      const widthText = decimalText(group(match, "width")!);
      const diameter = Number(diameterText);
      const width = Number(widthText);
      if (diameter < MIN_OVERALL_DIAMETER_INCHES || diameter > MAX_OVERALL_DIAMETER_INCHES)
        return null;
      if (width < MIN_WIDTH_INCHES || width > MAX_WIDTH_INCHES || width >= diameter) return null;
      return TireDimension.create(
        match,
        TireSizeNotation.Flotation,
        null,
        widthText,
        null,
        null,
        diameterText,
        MIN_INCH_RIM_INCHES,
        MAX_INCH_RIM_INCHES,
      );
    }

    if ((match = INCH_PATTERN.exec(trimmed)) !== null) {
      const rawWidth = group(match, "width")!;
      const widthText = decimalText(rawWidth);
      const width = Number(widthText);
      if (width < MIN_WIDTH_INCHES || width > MAX_WIDTH_INCHES) return null;
      const wholeInches = !/[.,]/.test(rawWidth);
      if (wholeInches && group(match, "cons")?.toUpperCase() !== "R") return null;
      return TireDimension.create(
        match,
        TireSizeNotation.Inch,
        null,
        widthText,
        null,
        null,
        null,
        wholeInches ? MIN_WHOLE_INCH_WIDTH_RIM_INCHES : MIN_INCH_RIM_INCHES,
        MAX_INCH_RIM_INCHES,
      );
    }

    if ((match = SMALL_WHEEL_PATTERN.exec(trimmed)) !== null) {
      const widthText = decimalText(group(match, "width")!);
      const alternateText = decimalText(group(match, "alt")!);
      const width = Number(widthText);
      const alternate = Number(alternateText);
      if (width < MIN_WIDTH_INCHES || width > MAX_WIDTH_INCHES) return null;
      if (alternate < MIN_WIDTH_INCHES || alternate > width) return null;
      return TireDimension.create(
        match,
        TireSizeNotation.SmallWheel,
        null,
        widthText,
        alternateText,
        null,
        null,
        MIN_SMALL_WHEEL_RIM_INCHES,
        MAX_SMALL_WHEEL_RIM_INCHES,
      );
    }

    return null;
  }

  private static create(
    match: RegExpExecArray,
    notation: TireSizeNotation,
    widthMm: number | null,
    widthText: string | null,
    alternateText: string | null,
    aspectRatio: number | null,
    diameterText: string | null,
    minRim: number,
    maxRim: number,
  ): TireDimension | null {
    const rim = Number(group(match, "rim")!.replace(",", "."));
    if (rim < minRim || rim > maxRim) return null;

    const cons = group(match, "cons");
    const hyphen = cons === undefined;

    let loadIndex: number | null = null;
    let dualLoadIndex: number | null = null;
    let speedRating: string | null = null;
    const load = group(match, "load");
    const speed = group(match, "speed");
    if (load !== undefined) {
      loadIndex = Number(load);
      if (loadIndex < MIN_LOAD_INDEX || loadIndex > MAX_LOAD_INDEX) return null;

      const dual = group(match, "dual");
      if (dual !== undefined) {
        dualLoadIndex = Number(dual);
        if (dualLoadIndex < MIN_LOAD_INDEX || dualLoadIndex > MAX_LOAD_INDEX) return null;
      }

      if (speed !== undefined) speedRating = speed.toUpperCase();
    } else if (speed !== undefined) {
      return null;
    }

    const prefix = group(match, "svc")?.toUpperCase();
    const serviceType =
      prefix === "P"
        ? TireServiceType.Passenger
        : prefix === "LT"
          ? TireServiceType.LightTruck
          : TireServiceType.Unknown;
    if (serviceType === TireServiceType.Passenger && notation !== TireSizeNotation.Metric) {
      return null;
    }
    const flags = (group(match, "flags") ?? "").toUpperCase();

    return new TireDimension({
      notation,
      widthMm,
      widthText,
      alternateText,
      aspectRatio,
      diameterText,
      construction: hyphen ? "D" : cons.toUpperCase(),
      hyphen,
      rimDiameterInches: rim,
      isCommercial: group(match, "c") !== undefined,
      loadIndex,
      dualLoadIndex,
      speedRating,
      hasZSpeedRating: group(match, "z") !== undefined,
      serviceType,
      isReinforced: flags.includes("XL") || flags.includes("RF") || flags.includes("REINFORCED"),
      isMudAndSnow: flags.includes("M+S") || flags.includes("M&S") || flags.includes("M/S"),
      isSevereSnowRated: flags.includes("3PMSF"),
    });
  }

  static parse(input: string): TireDimension {
    const result = TireDimension.tryParse(input);
    if (result === null) throw new Error("Invalid tire dimension.");
    return result;
  }

  static isValid(input: string | null | undefined): boolean {
    return TireDimension.tryParse(input) !== null;
  }

  /**
   * Returns the display form with spaces around the construction letter, e.g. `205/55 R 16`,
   * `315/70 R 22.5 154/150L`, `155 R 13`, or `11.00-28` for hyphenated bias-ply sizes.
   */
  static format(
    input: string | null | undefined,
    options?: TireDimensionFormatOptions,
  ): string | null {
    const parsed = TireDimension.tryParse(input);
    if (parsed !== null) return parsed.toString();
    return fallback(input, options);
  }

  /**
   * Returns the compact form, e.g. `205/55R16 91H`, `315/70R22.5 154/150L`, `155R13`,
   * `12R22.5`, `11.00-28` or `25x8-12`.
   */
  static normalize(
    input: string | null | undefined,
    options?: TireDimensionFormatOptions,
  ): string | null {
    const parsed = TireDimension.tryParse(input);
    if (parsed !== null) return parsed.value;
    return fallback(input, options);
  }

  static isNormalized(input: string | null | undefined): boolean {
    if (input == null) return false;
    const trimmed = input.trim();
    return TireDimension.normalize(trimmed) === trimmed;
  }

  /**
   * Finds tire dimensions in unstructured text, e.g. `205/55R16`, `155R13` or `31x10.50R15`.
   * Metric sizes with an aspect ratio get `High` confidence; the other notations get `Medium`.
   * Hyphenated sizes such as `11.00-28`, `130/60-13` or `25x8-12` are not scanned because they
   * cannot be told apart from time ranges, prices and dates in prose; use {@link tryParse} for
   * those. Scanning is heuristic and may produce false positives.
   */
  static findCandidatesInText(text: string): readonly TextCandidate<TireDimension>[] {
    if (!text) return [];

    const out: TextCandidate<TireDimension>[] = [];
    const pattern = new RegExp(SCAN_PATTERN.source, SCAN_PATTERN.flags);
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(text)) !== null) {
      const value = TireDimension.tryParse(match[0]);
      if (value === null) continue;
      out.push(
        new TextCandidate<TireDimension>({
          startIndex: match.index,
          length: match[0].length,
          originalText: match[0],
          typeName: "TireDimension",
          category: TextCandidateCategory.Vehicle,
          normalizedForm: value.toNormalizedString(),
          formattedForm: value.toString(),
          maskedForm: maskTireDimension(value),
          confidence:
            value.notation === TireSizeNotation.Metric
              ? TextMatchConfidence.High
              : TextMatchConfidence.Medium,
          value,
        }),
      );
    }

    return out;
  }

  /** Returns the compact form, e.g. `205/55R16 91H`. */
  toNormalizedString(): string {
    return this.value;
  }

  /** Returns the display form with spaces, e.g. `205/55 R 16 91H`, `205/55 ZR 16 91W XL` or `11.00-28`. */
  toString(): string {
    return this.buildCore(false) + this.buildLoadSuffix() + this.buildFlagSuffix();
  }

  /**
   * Two tires are equal when their normalized size matches, ignoring the load suffix, the
   * commercial `C`, the markings, the `Z` in `ZR` and the `P`/`LT` prefixes, e.g. `205/55R16` equals `205/55 R 16 91H` but `11.0-28` differs from `11.00-28`.
   */
  equals(other: TireDimension | null | undefined): boolean {
    return other != null && this.buildCore(true, false) === other.buildCore(true, false);
  }

  compareTo(other: TireDimension | null | undefined): number {
    if (other == null) return 1;
    return (
      compare(this.notation, other.notation) ||
      compareNullable(this.widthMm, other.widthMm) ||
      compareNullable(this.widthInches, other.widthInches) ||
      compareNullable(this.alternateWidthInches, other.alternateWidthInches) ||
      compareNullable(this.overallDiameterInches, other.overallDiameterInches) ||
      compareNullable(this.aspectRatio, other.aspectRatio) ||
      compare(this.rimDiameterInches, other.rimDiameterInches) ||
      compare(this.construction, other.construction) ||
      compare(Number(this.isCommercial), Number(other.isCommercial)) ||
      compare(this.loadIndex ?? -1, other.loadIndex ?? -1) ||
      compare(this.dualLoadIndex ?? -1, other.dualLoadIndex ?? -1) ||
      compare(this.speedRating ?? "\0", other.speedRating ?? "\0")
    );
  }

  private buildCore(compact: boolean, includeCommercial = true): string {
    const rim = Number.isInteger(this.rimDiameterInches)
      ? String(this.rimDiameterInches)
      : this.rimDiameterInches.toFixed(1);
    const construction =
      this.hasZSpeedRating && includeCommercial ? `Z${this.construction}` : this.construction;
    const separator = this.hyphen ? "-" : compact ? construction : ` ${construction} `;
    const prefix = !includeCommercial
      ? ""
      : this.serviceType === TireServiceType.Passenger
        ? "P"
        : this.serviceType === TireServiceType.LightTruck
          ? "LT"
          : "";
    const commercial = this.isCommercial && includeCommercial ? (compact ? "C" : " C") : "";
    let width: string;
    switch (this.notation) {
      case TireSizeNotation.Metric:
        width = `${this.widthMm}/${this.aspectRatio}`;
        break;
      case TireSizeNotation.MetricWithoutAspectRatio:
        width = `${this.widthMm}`;
        break;
      case TireSizeNotation.Flotation:
        width = `${this.diameterText}x${this.widthText}`;
        break;
      case TireSizeNotation.SmallWheel:
        width = `${this.widthText}/${this.alternateText}`;
        break;
      default:
        width = this.widthText!;
    }
    return `${prefix}${width}${separator}${rim}${commercial}`;
  }

  private buildFlagSuffix(): string {
    return (
      (this.isReinforced ? " XL" : "") +
      (this.isMudAndSnow ? " M+S" : "") +
      (this.isSevereSnowRated ? " 3PMSF" : "")
    );
  }

  private buildLoadSuffix(): string {
    if (this.loadIndex === null) return "";
    const load =
      this.dualLoadIndex !== null ? `${this.loadIndex}/${this.dualLoadIndex}` : `${this.loadIndex}`;
    return this.speedRating !== null ? ` ${load}${this.speedRating}` : ` ${load}`;
  }
}

interface TireParts {
  notation: TireSizeNotation;
  widthMm: number | null;
  widthText: string | null;
  alternateText: string | null;
  aspectRatio: number | null;
  diameterText: string | null;
  construction: string;
  hyphen: boolean;
  rimDiameterInches: number;
  isCommercial: boolean;
  loadIndex: number | null;
  dualLoadIndex: number | null;
  speedRating: string | null;
  hasZSpeedRating: boolean;
  serviceType: TireServiceType;
  isReinforced: boolean;
  isMudAndSnow: boolean;
  isSevereSnowRated: boolean;
}

/**
 * Returns a masked tire dimension with separators, construction letter and commercial `C`
 * visible: digits and decimal points become stars, so `11.00-28` masks to five stars, a
 * hyphen and two stars, and `25x8-12` keeps its `x` and hyphen. Load-related suffixes are
 * masked in full.
 */
export function maskTireDimension(dimension: TireDimension): string {
  const value = dimension.value;
  const space = value.indexOf(" ");
  const coreLength = space >= 0 ? space : value.length;
  let out = "";
  for (let i = 0; i < value.length; i++) {
    const ch = value[i]!;
    out += i >= coreLength || (ch >= "0" && ch <= "9") || ch === "." ? "*" : ch;
  }
  return out;
}

function group(match: RegExpExecArray, name: string): string | undefined {
  return match.groups?.[name];
}

/** Mirrors .NET `decimal` text: comma becomes a dot, the scale is kept, leading zeros are dropped. */
function decimalText(raw: string): string {
  const [intPart, frac] = raw.replace(",", ".").split(".");
  const whole = String(Number(intPart));
  return frac === undefined ? whole : `${whole}.${frac}`;
}

function compare(a: number | string, b: number | string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function compareNullable(a: number | null, b: number | null): number {
  if (a === null) return b === null ? 0 : -1;
  if (b === null) return 1;
  return compare(a, b);
}

function fallback(
  input: string | null | undefined,
  options?: TireDimensionFormatOptions,
): string | null {
  if (options?.fallbackToTrimmedInputWhenInvalid !== true || input == null) return null;
  const trimmed = input.trim();
  return trimmed.length > 0 ? trimmed : null;
}
