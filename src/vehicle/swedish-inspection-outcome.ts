import type { PrimitiveTypeInfo } from "../primitive-type-info.js";
import { PrimitivesDefaults } from "../primitives-defaults.js";
import { sanitizeInput } from "../internal/input-sanitization.js";

/** Options shared by the string-in, string-out helpers. */
export interface SwedishInspectionOutcomeFormatOptions {
  /** Return the trimmed original input instead of `null` when the input is invalid. */
  fallbackToTrimmedInputWhenInvalid?: boolean;
}

interface SwedishInspectionOutcomeDef {
  readonly code: string;
  readonly englishName: string;
  readonly localizedName: string;
  readonly isApproved: boolean;
  readonly isDrivingBan: boolean;
  readonly requiresReinspection: boolean;
}

/**
 * Outcome of a Swedish vehicle inspection (`besiktningsresultat`), e.g. `Godkänd`, `Underkänd`
 * or `Körförbud`, parsed from register codes such as `GODK` or from the Swedish and English
 * names.
 *
 * The outcomes follow Transportstyrelsen's rules for kontrollbesiktning (TSFS 2017:54):
 * - Approved: no defects.
 * - Approved with remarks: only minor defects (assessment 2x) that must be fixed, with no
 *   re-inspection.
 * - Rejected: defects with assessment 2, so a re-inspection (`efterkontroll`) is required.
 * - Rejected without re-inspection: the defects must be fixed but the vehicle need not come back.
 * - Driving ban: assessment 3 or S, so the vehicle may not be driven.
 * - Aborted: assessment K, so the inspection could not be completed and the vehicle is rejected.
 *
 * The short codes `GODK`, `PÅPEK`, `UAG`, `UGK`, `KBES` and `AVBR` appear in register exports
 * but are not published by Transportstyrelsen. Their mapping is an assumption based on the
 * outcome names. The weakest is `UGK`, read as rejected without re-inspection.
 *
 * Sources:
 * - https://transportstyrelsen.se/TSFS/TSFS%202017_54k.pdf — TSFS 2017:54 om kontrollbesiktning
 * - https://www.bilprovningen.se/arkiv/faq/besiktningsresultat--protokoll/vad-betyder-informationen-pa-besiktningsprotokollet
 */
export class SwedishInspectionOutcome {
  static readonly typeInfo: PrimitiveTypeInfo = Object.freeze({
    englishName: "Inspection Outcome",
    localizedName: "Besiktningsresultat",
    emoji: "🔧",
    sources: Object.freeze([
      "https://transportstyrelsen.se/TSFS/TSFS%202017_54k.pdf",
      "https://www.bilprovningen.se/arkiv/faq/besiktningsresultat--protokoll/vad-betyder-informationen-pa-besiktningsprotokollet",
    ]),
  });

  /** Register code, e.g. `GODK`. */
  readonly code: string;
  /** English display name, e.g. `Approved`. */
  readonly englishName: string;
  /** Localized (Swedish) display name, e.g. `Godkänd`. */
  readonly localizedName: string;
  /** Whether the vehicle passed, with or without remarks. */
  readonly isApproved: boolean;
  /** Whether the vehicle got a driving ban (`körförbud`). */
  readonly isDrivingBan: boolean;
  /** Whether a re-inspection (`efterkontroll`) or a new inspection is needed. */
  readonly requiresReinspection: boolean;

  private constructor(def: SwedishInspectionOutcomeDef) {
    this.code = def.code;
    this.englishName = def.englishName;
    this.localizedName = def.localizedName;
    this.isApproved = def.isApproved;
    this.isDrivingBan = def.isDrivingBan;
    this.requiresReinspection = def.requiresReinspection;
  }

  /** Canonical register code; same as {@link SwedishInspectionOutcome.code}. */
  get value(): string {
    return this.code;
  }

  static readonly Approved = new SwedishInspectionOutcome({
    code: "GODK",
    englishName: "Approved",
    localizedName: "Godkänd",
    isApproved: true,
    isDrivingBan: false,
    requiresReinspection: false,
  });

  static readonly ApprovedWithRemarks = new SwedishInspectionOutcome({
    code: "PÅPEK",
    englishName: "Approved with remarks",
    localizedName: "Godkänd med anmärkning",
    isApproved: true,
    isDrivingBan: false,
    requiresReinspection: false,
  });

  static readonly Rejected = new SwedishInspectionOutcome({
    code: "UAG",
    englishName: "Rejected, re-inspection required",
    localizedName: "Underkänd med krav på efterkontroll",
    isApproved: false,
    isDrivingBan: false,
    requiresReinspection: true,
  });

  static readonly RejectedWithoutReinspection = new SwedishInspectionOutcome({
    code: "UGK",
    englishName: "Rejected, no re-inspection required",
    localizedName: "Underkänd utan krav på efterkontroll",
    isApproved: false,
    isDrivingBan: false,
    requiresReinspection: false,
  });

  static readonly DrivingBan = new SwedishInspectionOutcome({
    code: "KBES",
    englishName: "Driving ban",
    localizedName: "Körförbud",
    isApproved: false,
    isDrivingBan: true,
    requiresReinspection: true,
  });

  static readonly Aborted = new SwedishInspectionOutcome({
    code: "AVBR",
    englishName: "Inspection aborted",
    localizedName: "Avbruten besiktning",
    isApproved: false,
    isDrivingBan: false,
    requiresReinspection: true,
  });

  /** All 6 predefined inspection outcomes. */
  static get all(): readonly SwedishInspectionOutcome[] {
    return ALL;
  }

  /**
   * Resolves a register code (`GODK`, `PÅPEK`, `UAG`, `UGK`, `KBES`, `AVBR`) or a Swedish or
   * English outcome name (case-insensitive).
   */
  static tryParse(input: string | null | undefined): SwedishInspectionOutcome | null {
    if (input == null || input.trim().length === 0) return null;
    const key = normalizeLookupKey(sanitizeInput(input));
    if (key.length === 0) return null;
    return LOOKUP.get(key) ?? null;
  }

  static parse(input: string): SwedishInspectionOutcome {
    const result = SwedishInspectionOutcome.tryParse(input);
    if (result === null) throw new Error("Invalid Swedish inspection outcome.");
    return result;
  }

  static isValid(input: string | null | undefined): boolean {
    return SwedishInspectionOutcome.tryParse(input) !== null;
  }

  /** Returns the locale-dependent display name, e.g. `Godkänd` or `Approved`. */
  static format(
    input: string | null | undefined,
    options?: SwedishInspectionOutcomeFormatOptions,
  ): string | null {
    const r = SwedishInspectionOutcome.tryParse(input);
    if (r !== null) return r.toString();
    return fallback(input, options);
  }

  /** Returns the register code, e.g. `GODK` or `PÅPEK`. */
  static normalize(
    input: string | null | undefined,
    options?: SwedishInspectionOutcomeFormatOptions,
  ): string | null {
    const r = SwedishInspectionOutcome.tryParse(input);
    if (r !== null) return r.code;
    return fallback(input, options);
  }

  /** Returns `true` if the input is valid and already equals its register code. */
  static isNormalized(input: string | null | undefined): boolean {
    return input != null && SwedishInspectionOutcome.normalize(input) === input;
  }

  /** Returns the register code, e.g. `GODK`. */
  toNormalizedString(): string {
    return this.code;
  }

  /** Returns the locale-dependent display name, e.g. `Godkänd` or `Approved`. */
  toString(): string {
    return PrimitivesDefaults.useLocalizedDisplayNames ? this.localizedName : this.englishName;
  }

  equals(other: SwedishInspectionOutcome | null | undefined): boolean {
    return other != null && this.code === other.code;
  }
}

const ALL: readonly SwedishInspectionOutcome[] = [
  SwedishInspectionOutcome.Approved,
  SwedishInspectionOutcome.ApprovedWithRemarks,
  SwedishInspectionOutcome.Rejected,
  SwedishInspectionOutcome.RejectedWithoutReinspection,
  SwedishInspectionOutcome.DrivingBan,
  SwedishInspectionOutcome.Aborted,
];

function fallback(
  input: string | null | undefined,
  options?: SwedishInspectionOutcomeFormatOptions,
): string | null {
  if (!options?.fallbackToTrimmedInputWhenInvalid || input == null) return null;
  const trimmed = input.trim();
  return trimmed.length > 0 ? trimmed : null;
}

const KEY_PATTERN = /[\s\u0085\-_,.]+/g;

function normalizeLookupKey(value: string): string {
  const folded = value
    .trim()
    .toLowerCase()
    .replaceAll("å", "a")
    .replaceAll("ä", "a")
    .replaceAll("ö", "o");
  return folded.replace(KEY_PATTERN, "");
}

const LOOKUP = new Map<string, SwedishInspectionOutcome>();

function addKey(value: SwedishInspectionOutcome, key: string): void {
  LOOKUP.set(normalizeLookupKey(key), value);
}

for (const o of ALL) {
  addKey(o, o.code);
  addKey(o, o.englishName);
  addKey(o, o.localizedName);
}
addKey(SwedishInspectionOutcome.Approved, "Godkänt");
addKey(SwedishInspectionOutcome.Approved, "Passed");
addKey(SwedishInspectionOutcome.ApprovedWithRemarks, "Godkänd med brister");
addKey(SwedishInspectionOutcome.ApprovedWithRemarks, "Godkänd med påpekande");
addKey(SwedishInspectionOutcome.ApprovedWithRemarks, "Påpekande");
addKey(SwedishInspectionOutcome.Rejected, "Underkänd");
addKey(SwedishInspectionOutcome.Rejected, "Underkänt");
addKey(SwedishInspectionOutcome.Rejected, "Underkänd med efterkontroll");
addKey(SwedishInspectionOutcome.Rejected, "Failed");
addKey(SwedishInspectionOutcome.Rejected, "Rejected");
addKey(SwedishInspectionOutcome.RejectedWithoutReinspection, "Underkänd utan efterkontroll");
addKey(SwedishInspectionOutcome.DrivingBan, "Körförbud vid besiktning");
addKey(SwedishInspectionOutcome.Aborted, "Avbruten");
addKey(SwedishInspectionOutcome.Aborted, "Aborted");
