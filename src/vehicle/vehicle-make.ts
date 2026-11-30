import { foldOrdinalIgnoreCase } from "../internal/case-folding.js";
import { sanitizeInput } from "../internal/input-sanitization.js";
import type { PrimitiveTypeInfo } from "../primitive-type-info.js";

/** Options shared by the string-in, string-out helpers. */
export interface VehicleMakeFormatOptions {
  /** Return the trimmed original input instead of `null` when the input is invalid. */
  fallbackToTrimmedInputWhenInvalid?: boolean;
}

const MAX_LENGTH = 50;
const ALLOWED_PATTERN = /^[\p{L}0-9][\p{L}0-9 &.'-]*$/u;
const SURROGATE = /[\uD800-\uDFFF]/;
const LETTER = /\p{L}/u;
const UPPER = /\p{Lu}/u;
const LOWER = /\p{Ll}/u;
const EDGE_WHITESPACE = /^[\s\u0085]+|[\s\u0085]+$/g;
const WHITESPACE_RUN = /[\s\u0085]+/g;
const WORD_PATTERN = /[\p{L}0-9']+/gu;
const KEY_PATTERN = /[\s\u0085\-.']+/g;
const NON_SPACING_MARK = /\p{Mn}/gu;

const ACRONYMS: readonly string[] = [
  "BMW",
  "MAN",
  "DAF",
  "VW",
  "KTM",
  "MG",
  "JCB",
  "BYD",
  "DS",
  "GMC",
  "LDV",
  "BRP",
  "AGCO",
  "CFMOTO",
  "NIU",
  "MV",
  "TVS",
];
const ACRONYM_SET = new Set(ACRONYMS);

const KNOWN_MAKES: readonly string[] = [
  "Volvo",
  "Saab",
  "Scania",
  "Volkswagen",
  "Mercedes-Benz",
  "Audi",
  "Škoda",
  "Seat",
  "Cupra",
  "Porsche",
  "Toyota",
  "Lexus",
  "Ford",
  "Opel",
  "Peugeot",
  "Citroën",
  "Renault",
  "Dacia",
  "Fiat",
  "Alfa Romeo",
  "Kia",
  "Hyundai",
  "Nissan",
  "Mazda",
  "Honda",
  "Subaru",
  "Mitsubishi",
  "Suzuki",
  "Tesla",
  "Polestar",
  "Land Rover",
  "Jaguar",
  "Mini",
  "Smart",
  "Jeep",
  "Dodge",
  "Chevrolet",
  "Cadillac",
  "Lynk & Co",
  "Iveco",
  "Isuzu",
  "Hino",
  "Renault Trucks",
  "John Deere",
  "Valtra",
  "Massey Ferguson",
  "New Holland",
  "Case IH",
  "Fendt",
  "Claas",
  "Caterpillar",
  "Komatsu",
  "Hitachi",
  "Liebherr",
  "Kubota",
  "Doosan",
  "Volvo Penta",
  "Harley-Davidson",
  "Yamaha",
  "Kawasaki",
  "Ducati",
  "Husqvarna",
  "Triumph",
  "Can-Am",
  "Polaris",
  "Lynx",
  "Ski-Doo",
  "Hymer",
  "Kabe",
  "Adria",
  "Hobby",
  "Dethleffs",
  "Knaus",
  "Brenderup",
  "Schmitz Cargobull",
  "Kögel",
  "Krone",
  "Ifor Williams",
  "Zeekr",
  "Nio",
  "Xpeng",
  "Maxus",
  "Piaggio",
  "Vespa",
  "Aprilia",
];

const ALIASES: readonly (readonly [string, string])[] = [
  ["mercedes", "Mercedes-Benz"],
  ["mb", "Mercedes-Benz"],
  ["skoda", "Škoda"],
  ["citroen", "Citroën"],
  ["kogel", "Kögel"],
  ["cat", "Caterpillar"],
  ["deere", "John Deere"],
  ["harley", "Harley-Davidson"],
  ["landrover", "Land Rover"],
  ["lynkandco", "Lynk & Co"],
  ["vag", "Volkswagen"],
];

/**
 * A vehicle or machine make (`fabrikat`, `märke`), e.g. `Volvo`, `Mercedes-Benz` or `BMW`, with
 * the all-caps spelling of registers turned into the usual brand spelling.
 *
 * Known makes get their canonical spelling, so `MERCEDES-BENZ`, `MERCEDES BENZ` and `mercedes`
 * all become `Mercedes-Benz`, and `VOLKSWAGEN` becomes `Volkswagen`. Acronym makes stay upper
 * case (`BMW`, `MAN`, `DAF`, `VW`, `KTM`, `MG`, `JCB`). An unknown make written in all caps or
 * all lower case is title-cased word by word (`NORDIC TRAILER` becomes `Nordic Trailer`). An
 * unknown make in mixed case is kept as written. No list of makes can be complete, so any make
 * of letters, digits, spaces, hyphens, `&`, `.` and `'` with at least one letter is accepted.
 *
 * Sources:
 * - https://www.transportstyrelsen.se/ — vägtrafikregistret (fabrikat)
 * - https://en.wikipedia.org/wiki/List_of_car_brands — List of car brands
 */
export class VehicleMake {
  static readonly typeInfo: PrimitiveTypeInfo = Object.freeze({
    englishName: "Vehicle Make",
    localizedName: "Fabrikat",
    emoji: "🏭",
    sources: Object.freeze([
      "https://www.transportstyrelsen.se/",
      "https://en.wikipedia.org/wiki/List_of_car_brands",
    ]),
  });

  private constructor(
    /** The make in its canonical spelling, e.g. `Mercedes-Benz`, `BMW` or `Volvo`. */
    readonly value: string,
    /** Whether the make is one of the known makes with a canonical spelling. */
    readonly isKnown: boolean,
  ) {}

  static tryParse(input: string | null | undefined): VehicleMake | null {
    if (input == null || input.trim().length === 0) return null;

    const trimmed = sanitizeInput(input).replace(EDGE_WHITESPACE, "").replace(WHITESPACE_RUN, " ");
    if (trimmed.length === 0 || trimmed.length > MAX_LENGTH) return null;
    if (SURROGATE.test(trimmed) || !ALLOWED_PATTERN.test(trimmed) || !LETTER.test(trimmed)) {
      return null;
    }

    const canonical = LOOKUP.get(toKey(trimmed));
    if (canonical !== undefined) return new VehicleMake(canonical, true);
    return new VehicleMake(applyCasing(trimmed), false);
  }

  static parse(input: string): VehicleMake {
    const result = VehicleMake.tryParse(input);
    if (result === null) throw new Error("Invalid vehicle make.");
    return result;
  }

  static isValid(input: string | null | undefined): boolean {
    return VehicleMake.tryParse(input) !== null;
  }

  /** Returns the make in its canonical spelling, e.g. `Mercedes-Benz` for `MERCEDES BENZ`. */
  static format(
    input: string | null | undefined,
    options?: VehicleMakeFormatOptions,
  ): string | null {
    const r = VehicleMake.tryParse(input);
    if (r !== null) return r.value;
    return fallback(input, options);
  }

  /** Returns the make in its canonical spelling, e.g. `Volkswagen` for `VOLKSWAGEN`. */
  static normalize(
    input: string | null | undefined,
    options?: VehicleMakeFormatOptions,
  ): string | null {
    const r = VehicleMake.tryParse(input);
    if (r !== null) return r.value;
    return fallback(input, options);
  }

  /** Returns `true` if the input is valid and already in its canonical spelling. */
  static isNormalized(input: string | null | undefined): boolean {
    return input != null && VehicleMake.normalize(input) === input;
  }

  /** Returns the make in its canonical spelling, e.g. `Mercedes-Benz`. */
  toNormalizedString(): string {
    return this.value;
  }

  /** Returns the make in its canonical spelling, e.g. `Mercedes-Benz`. */
  toString(): string {
    return this.value;
  }

  /** Compares case-insensitively, so `Volvo` equals `VOLVO`. */
  equals(other: VehicleMake | null | undefined): boolean {
    return (
      other != null && foldOrdinalIgnoreCase(this.value) === foldOrdinalIgnoreCase(other.value)
    );
  }

  compareTo(other: VehicleMake | null | undefined): number {
    if (other == null) return 1;
    const a = foldOrdinalIgnoreCase(this.value);
    const b = foldOrdinalIgnoreCase(other.value);
    return a < b ? -1 : a > b ? 1 : 0;
  }
}

/** Lower-cases one character at a time, as .NET does; `İ` becomes `i` rather than `i̇`. */
function simpleLower(value: string): string {
  let result = "";
  for (const character of value) {
    const lower = character.toLowerCase();
    result += lower.length === 1 ? lower : character === "İ" ? "i" : character;
  }
  return result;
}

function toKey(value: string): string {
  return simpleLower(value)
    .replaceAll("&", "and")
    .normalize("NFD")
    .replace(NON_SPACING_MARK, "")
    .replace(KEY_PATTERN, "");
}

function applyCasing(value: string): string {
  if (UPPER.test(value) && LOWER.test(value)) return value;
  return value.replace(WORD_PATTERN, (word) => {
    const upper = foldOrdinalIgnoreCase(word);
    if (ACRONYM_SET.has(upper)) return upper;
    return foldOrdinalIgnoreCase(word.charAt(0)) + simpleLower(word.slice(1));
  });
}

function fallback(
  input: string | null | undefined,
  options?: VehicleMakeFormatOptions,
): string | null {
  if (!options?.fallbackToTrimmedInputWhenInvalid || input == null) return null;
  const trimmed = input.trim();
  return trimmed.length > 0 ? trimmed : null;
}

const LOOKUP = new Map<string, string>();
for (const make of KNOWN_MAKES) LOOKUP.set(toKey(make), make);
for (const acronym of ACRONYMS) LOOKUP.set(toKey(acronym), acronym);
for (const [alias, make] of ALIASES) LOOKUP.set(alias, make);
