import type { PrimitiveTypeInfo } from "../primitive-type-info.js";
import { TextCandidate } from "../text-scanning/text-candidate.js";
import { TextCandidateCategory } from "../text-scanning/text-candidate-category.js";
import { TextMatchConfidence } from "../text-scanning/text-match-confidence.js";

/** Options for {@link EuTypeApprovalNumber.format} and `normalize`. */
export interface EuTypeApprovalNumberFormatOptions {
  fallbackToTrimmedInputWhenInvalid?: boolean;
}

/** The approval scheme of an {@link EuTypeApprovalNumber}. */
export const TypeApprovalScheme = {
  Unknown: 0,
  /** EU whole-vehicle type approval, e.g. `e9*2007/46*6364*09`. */
  EuWholeVehicle: 1,
  /** EU (`KS`) or national (`NKS`) small-series approval, e.g. `e5*NKS*1234*00`. */
  EuSmallSeries: 2,
  /** Pre-2000 EEC directive approval without an extension, e.g. `e1-74/150-1234`. */
  EecLegacy: 3,
  /** Swedish national approval issued by Vägverket, e.g. `VV-LB-1234-56`. */
  SwedishNational: 4,
} as const;

export type TypeApprovalScheme = (typeof TypeApprovalScheme)[keyof typeof TypeApprovalScheme];

const MAX_COUNTRY_CODE = 58;
const SWEDEN_COUNTRY_CODE = 5;

const APPROVAL_PATTERN =
  /^[eE](?<country>\d{1,2})\*(?<directive>(?<ks>[Nn]?[Kk][Ss])[0-9/]*|[0-9/]+)\*(?<type>\d+)\*(?<ext>\d+)$/;
const EEC_LEGACY_PATTERN = /^[eE](?<country>\d{1,2})-(?<directive>\d{2,4}\/\d{2,4})-(?<type>\d+)$/;
const SWEDISH_NATIONAL_PATTERN = /^VV-(?<category>[A-Z]{1,4})-(?<type>\d+)-(?<ext>\d+)$/i;
const SCAN_PATTERN =
  /(?<![\p{L}\p{N}_])(?:[eE]\d{1,2}\*(?:N?KS[0-9/]*|[0-9/]+)\*\d+\*\d+|[eE]\d{1,2}-\d{2,4}\/\d{2,4}-\d+|VV-[A-Z]{1,4}-\d+-\d+)(?![\p{L}\p{N}_])/gu;

/** UNECE E-mark country codes. Gaps are codes that have never been assigned. */
const E_MARK_COUNTRIES: Readonly<Record<number, string>> = Object.freeze({
  1: "Germany",
  2: "France",
  3: "Italy",
  4: "Netherlands",
  5: "Sweden",
  6: "Belgium",
  7: "Hungary",
  8: "Czech Republic",
  9: "Spain",
  10: "Serbia",
  11: "United Kingdom",
  12: "Austria",
  13: "Luxembourg",
  14: "Switzerland",
  16: "Norway",
  17: "Finland",
  18: "Denmark",
  19: "Romania",
  20: "Poland",
  21: "Portugal",
  22: "Russia",
  23: "Greece",
  24: "Ireland",
  25: "Croatia",
  26: "Slovenia",
  27: "Slovakia",
  28: "Belarus",
  29: "Estonia",
  31: "Bosnia and Herzegovina",
  32: "Latvia",
  34: "Bulgaria",
  36: "Lithuania",
  37: "Turkey",
  39: "Azerbaijan",
  40: "North Macedonia",
  42: "EU",
  43: "Japan",
  45: "Australia",
  46: "Ukraine",
  47: "South Africa",
  48: "New Zealand",
  49: "Cyprus",
  50: "Malta",
  51: "South Korea",
  52: "Malaysia",
  53: "Thailand",
  54: "Indonesia",
  56: "Montenegro",
  57: "San Marino",
  58: "Tunisia",
});

/**
 * A vehicle type-approval number (`typgodkännandenummer`) such as the EU whole-vehicle
 * approval `e9*2007/46*6364*09`: the E-mark country code, the directive or regulation, the
 * type number and the extension.
 *
 * Besides EU whole-vehicle approvals, the formats still found on registered vehicles in
 * Sweden are accepted and identified by {@link EuTypeApprovalNumber.scheme}:
 * - `e5*KS07/46*0001*00`, `e5*NKS*1234*00` — EU and national small-series approvals.
 * - `e1-74/150-1234` — pre-2000 EEC directive approvals without an extension.
 * - `VV-LB-1234-56` — Swedish national approvals issued by Vägverket, with no directive.
 *
 * Sources:
 * - https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32018R0858
 * - https://unece.org/transport/vehicle-regulations
 * - https://www.transportstyrelsen.se/
 */
export class EuTypeApprovalNumber {
  static readonly typeInfo: PrimitiveTypeInfo = Object.freeze({
    englishName: "EU Type Approval Number",
    localizedName: "Typgodkännandenummer",
    emoji: "✅",
    sources: Object.freeze([
      "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32018R0858",
      "https://unece.org/transport/vehicle-regulations",
      "https://www.transportstyrelsen.se/",
    ]),
  });

  /**
   * Canonical form, e.g. `e9*2007/46*6364*09`, `e5*NKS*1234*00`, `e1-74/150-1234` or
   * `VV-LB-1234-56`.
   */
  readonly value: string;

  /** The approval scheme, e.g. {@link TypeApprovalScheme.EuWholeVehicle}. */
  readonly scheme: TypeApprovalScheme;

  /** E-mark country code, e.g. `9` for Spain and `5` for Sweden (also for Swedish national approvals). */
  readonly approvalCountryCode: number;

  /** Country name for the E-mark code, or `null` when the code is unassigned. */
  readonly approvalCountryName: string | null;

  /**
   * Directive or regulation reference, e.g. `2007/46`, `NKS` or `74/150`, or `null` for
   * Swedish national approvals.
   */
  readonly directive: string | null;

  /** Type approval number, e.g. `6364`. */
  readonly typeNumber: string;

  /** Extension or variant number, e.g. `09`, or `null` for pre-2000 EEC approvals. */
  readonly extension: string | null;

  /** Vehicle category of a Swedish national approval, e.g. `LB` in `VV-LB-1234-56`; otherwise `null`. */
  readonly nationalVehicleCategory: string | null;

  private constructor(
    value: string,
    scheme: TypeApprovalScheme,
    approvalCountryCode: number,
    directive: string | null,
    typeNumber: string,
    extension: string | null,
    nationalVehicleCategory: string | null,
  ) {
    this.value = value;
    this.scheme = scheme;
    this.approvalCountryCode = approvalCountryCode;
    this.approvalCountryName = E_MARK_COUNTRIES[approvalCountryCode] ?? null;
    this.directive = directive;
    this.typeNumber = typeNumber;
    this.extension = extension;
    this.nationalVehicleCategory = nationalVehicleCategory;
  }

  /**
   * Parses a type-approval number such as `e9*2007/46*6364*09`, `e5*NKS*1234*00`,
   * `E1-74/150-1234` or `VV-LB-1234-56`.
   */
  static tryParse(input: string | null | undefined): EuTypeApprovalNumber | null {
    if (input == null || input.trim().length === 0) return null;
    const trimmed = input.trim();

    let match = APPROVAL_PATTERN.exec(trimmed);
    if (match !== null) {
      const g = match.groups!;
      const countryCode = parseCountry(g.country!);
      if (countryCode === null) return null;
      const directive = g.directive!.toUpperCase();
      const scheme =
        g.ks !== undefined ? TypeApprovalScheme.EuSmallSeries : TypeApprovalScheme.EuWholeVehicle;
      return new EuTypeApprovalNumber(
        `e${countryCode}*${directive}*${g.type}*${g.ext}`,
        scheme,
        countryCode,
        directive,
        g.type!,
        g.ext!,
        null,
      );
    }

    match = EEC_LEGACY_PATTERN.exec(trimmed);
    if (match !== null) {
      const g = match.groups!;
      const countryCode = parseCountry(g.country!);
      if (countryCode === null) return null;
      return new EuTypeApprovalNumber(
        `e${countryCode}-${g.directive}-${g.type}`,
        TypeApprovalScheme.EecLegacy,
        countryCode,
        g.directive!,
        g.type!,
        null,
        null,
      );
    }

    match = SWEDISH_NATIONAL_PATTERN.exec(trimmed);
    if (match !== null) {
      const g = match.groups!;
      const category = g.category!.toUpperCase();
      return new EuTypeApprovalNumber(
        `VV-${category}-${g.type}-${g.ext}`,
        TypeApprovalScheme.SwedishNational,
        SWEDEN_COUNTRY_CODE,
        null,
        g.type!,
        g.ext!,
        category,
      );
    }

    return null;
  }

  static parse(input: string): EuTypeApprovalNumber {
    const result = EuTypeApprovalNumber.tryParse(input);
    if (result === null) throw new Error("Invalid EU type-approval number.");
    return result;
  }

  static isValid(input: string | null | undefined): boolean {
    return EuTypeApprovalNumber.tryParse(input) !== null;
  }

  /** Returns the canonical number, e.g. `e9*2007/46*6364*09`. */
  static format(
    input: string | null | undefined,
    options?: EuTypeApprovalNumberFormatOptions,
  ): string | null {
    const parsed = EuTypeApprovalNumber.tryParse(input);
    if (parsed !== null) return parsed.value;
    return fallback(input, options);
  }

  /** Returns the canonical number, e.g. `e9*2007/46*6364*09`. */
  static normalize(
    input: string | null | undefined,
    options?: EuTypeApprovalNumberFormatOptions,
  ): string | null {
    const parsed = EuTypeApprovalNumber.tryParse(input);
    if (parsed !== null) return parsed.value;
    return fallback(input, options);
  }

  static isNormalized(input: string | null | undefined): boolean {
    return input != null && EuTypeApprovalNumber.normalize(input) === input;
  }

  /**
   * Finds type-approval numbers in unstructured text, e.g. `e9*2007/46*6364*09`,
   * `e1-74/150-1234` or `VV-LB-1234-56`. The formats are distinctive, but scanning is
   * heuristic and may produce false positives.
   */
  static findCandidatesInText(text: string): readonly TextCandidate<EuTypeApprovalNumber>[] {
    if (!text) return [];

    const out: TextCandidate<EuTypeApprovalNumber>[] = [];
    const pattern = new RegExp(SCAN_PATTERN.source, SCAN_PATTERN.flags);
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(text)) !== null) {
      const value = EuTypeApprovalNumber.tryParse(match[0]);
      if (value === null) continue;
      out.push(
        new TextCandidate<EuTypeApprovalNumber>({
          startIndex: match.index,
          length: match[0].length,
          originalText: match[0],
          typeName: "EuTypeApprovalNumber",
          category: TextCandidateCategory.Vehicle,
          normalizedForm: value.toNormalizedString(),
          formattedForm: value.toString(),
          maskedForm: maskEuTypeApprovalNumber(value),
          confidence: TextMatchConfidence.High,
          value,
        }),
      );
    }

    return out;
  }

  /** Returns the canonical number, e.g. `e9*2007/46*6364*09`. */
  toNormalizedString(): string {
    return this.value;
  }

  /** Returns the canonical number, e.g. `e9*2007/46*6364*09`. */
  toString(): string {
    return this.value;
  }

  equals(other: EuTypeApprovalNumber | null | undefined): boolean {
    return other != null && this.value === other.value;
  }

  compareTo(other: EuTypeApprovalNumber | null | undefined): number {
    if (other == null) return 1;
    return this.value < other.value ? -1 : this.value > other.value ? 1 : 0;
  }
}

/**
 * Returns a masked approval number keeping the e-mark, or the vehicle category of a Swedish
 * national approval, e.g. `e9*2007/46*6364*09` becomes `e9****************` and
 * `VV-LB-1234-56` becomes `VV-LB-*******`.
 */
export function maskEuTypeApprovalNumber(approval: EuTypeApprovalNumber): string {
  const visible =
    approval.scheme === TypeApprovalScheme.SwedishNational
      ? `VV-${approval.nationalVehicleCategory}-`
      : `e${approval.approvalCountryCode}`;
  return visible + "*".repeat(approval.value.length - visible.length);
}

function parseCountry(digits: string): number | null {
  const code = Number(digits);
  return code >= 1 && code <= MAX_COUNTRY_CODE ? code : null;
}

function fallback(
  input: string | null | undefined,
  options?: EuTypeApprovalNumberFormatOptions,
): string | null {
  if (options?.fallbackToTrimmedInputWhenInvalid !== true || input == null) return null;
  const trimmed = input.trim();
  return trimmed.length > 0 ? trimmed : null;
}
