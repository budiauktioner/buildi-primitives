import { sanitizeInput } from "../internal/input-sanitization.js";
import type { PrimitiveTypeInfo } from "../primitive-type-info.js";

/** Options shared by the string-in, string-out helpers. */
export interface OperatingSystemVersionFormatOptions {
  /** Return the trimmed original input instead of `null` when the input is invalid. */
  fallbackToTrimmedInputWhenInvalid?: boolean;
}

interface Codename {
  readonly name: string;
  readonly major: number;
  readonly minor: number | null;
}

const CODENAMES: readonly Codename[] = [
  { name: "Tahoe", major: 26, minor: null },
  { name: "Sequoia", major: 15, minor: null },
  { name: "Sonoma", major: 14, minor: null },
  { name: "Ventura", major: 13, minor: null },
  { name: "Monterey", major: 12, minor: null },
  { name: "Big Sur", major: 11, minor: null },
  { name: "Catalina", major: 10, minor: 15 },
  { name: "Mojave", major: 10, minor: 14 },
  { name: "High Sierra", major: 10, minor: 13 },
  { name: "Sierra", major: 10, minor: 12 },
  { name: "El Capitan", major: 10, minor: 11 },
  { name: "Yosemite", major: 10, minor: 10 },
  { name: "Mavericks", major: 10, minor: 9 },
];

const EDITIONS: readonly string[] = [
  "Pro for Workstations",
  "Home Premium",
  "Home",
  "Professional",
  "Pro",
  "Enterprise",
  "Education",
  "Ultimate",
  "Starter",
  "Business",
  "LTSC",
  "IoT",
];

const alternationOf = (values: readonly string[], spacePattern: string): string =>
  values
    .map((v) => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replaceAll(" ", spacePattern))
    .join("|");

const EDITION_ALTERNATION = alternationOf(EDITIONS, "\\s+");

const VERSION_PATTERN = new RegExp(
  `^\\s*(?:(?<codename>${alternationOf(
    CODENAMES.map((c) => c.name),
    "\\s*",
  )})\\s+)?v?(?<ver>[0-9]+(?:\\.[0-9]+){0,3})` +
    `(?:\\s+(?<edition>(?:${EDITION_ALTERNATION})(?:\\s+(?:${EDITION_ALTERNATION}))?))?\\s*$`,
  "i",
);
const MAX_INT32 = 2_147_483_647;

/**
 * An operating system version, e.g. `11`, `14.5`, `10.15.7` or `22.04`, with up to four numeric
 * parts. A leading `v` is accepted on input and dropped from the value.
 *
 * A leading macOS release name (`Tahoe 26.3.1`, also written without spaces as `BigSur 11.7`) and
 * a trailing Windows edition of one or two words (`11 Home`, `10 Enterprise LTSC`) are accepted
 * and exposed as {@link codename} and {@link edition}; {@link value} stays the bare version
 * number. The release name must match the version, so `Sonoma 15` is rejected.
 */
export class OperatingSystemVersion {
  static readonly typeInfo: PrimitiveTypeInfo = Object.freeze({
    englishName: "Operating System Version",
    localizedName: "Operativsystemversion",
    emoji: "💻",
    sources: Object.freeze([]),
  });

  /** The version string, e.g. `14.5`. */
  readonly value: string;

  /** The first part, e.g. `14` in `14.5`. */
  readonly major: number;

  /** The second part when present, e.g. `5` in `14.5`. */
  readonly minor: number | null;

  /** The third part when present, e.g. `7` in `10.15.7`. */
  readonly patch: number | null;

  /** The fourth part when present. */
  readonly build: number | null;

  /** macOS release name given with the version, e.g. `Tahoe`, or `null`. */
  readonly codename: string | null;

  /** Windows edition given with the version, e.g. `Home`, or `null`. */
  readonly edition: string | null;

  private constructor(
    value: string,
    parts: readonly number[],
    codename: string | null,
    edition: string | null,
  ) {
    this.value = value;
    this.major = parts[0]!;
    this.minor = parts[1] ?? null;
    this.patch = parts[2] ?? null;
    this.build = parts[3] ?? null;
    this.codename = codename;
    this.edition = edition;
  }

  static tryParse(input: string | null | undefined): OperatingSystemVersion | null {
    if (input == null || input.trim().length === 0) return null;

    const match = VERSION_PATTERN.exec(sanitizeInput(input));
    if (match === null) return null;

    const version = match.groups!.ver!;
    const parts = version.split(".").map((part) => Number(part));
    if (!parts.every((part) => Number.isInteger(part) && part >= 0 && part <= MAX_INT32)) {
      return null;
    }
    const codename = canonicalCodename(match.groups!.codename, parts);
    if (codename === undefined) return null;
    const edition = canonicalEdition(match.groups!.edition);
    if (edition === undefined) return null;
    return new OperatingSystemVersion(version, parts, codename, edition);
  }

  static parse(input: string): OperatingSystemVersion {
    const result = OperatingSystemVersion.tryParse(input);
    if (result === null) throw new Error("Invalid OS version.");
    return result;
  }

  static isValid(input: string | null | undefined): boolean {
    return OperatingSystemVersion.tryParse(input) !== null;
  }

  /** Returns the canonical version string, e.g. `14.5`. */
  static format(
    input: string | null | undefined,
    options?: OperatingSystemVersionFormatOptions,
  ): string | null {
    const r = OperatingSystemVersion.tryParse(input);
    if (r !== null) return r.value;
    return fallback(input, options);
  }

  /** Returns the canonical version string, e.g. `14.5`. */
  static normalize(
    input: string | null | undefined,
    options?: OperatingSystemVersionFormatOptions,
  ): string | null {
    const r = OperatingSystemVersion.tryParse(input);
    if (r !== null) return r.value;
    return fallback(input, options);
  }

  static isNormalized(input: string | null | undefined): boolean {
    return input != null && OperatingSystemVersion.normalize(input) === input;
  }

  toNormalizedString(): string {
    return this.value;
  }

  toString(): string {
    return this.value;
  }

  equals(other: OperatingSystemVersion | null | undefined): boolean {
    return other != null && this.value === other.value;
  }

  /** Orders numerically part by part, treating a missing part as zero. */
  compareTo(other: OperatingSystemVersion | null | undefined): number {
    if (other == null) return 1;

    const mine = [this.major, this.minor ?? 0, this.patch ?? 0, this.build ?? 0];
    const theirs = [other.major, other.minor ?? 0, other.patch ?? 0, other.build ?? 0];

    for (let i = 0; i < mine.length; i++) {
      if (mine[i]! !== theirs[i]!) return mine[i]! < theirs[i]! ? -1 : 1;
    }
    return 0;
  }
}

/** Returns the canonical release name, `null` when absent, or `undefined` when it does not fit. */
function canonicalCodename(
  matched: string | undefined,
  parts: readonly number[],
): string | null | undefined {
  if (matched === undefined) return null;
  const key = withoutWhitespace(matched).toLowerCase();
  const codename = CODENAMES.find((c) => withoutWhitespace(c.name).toLowerCase() === key);
  if (codename === undefined) return undefined;
  if (codename.major !== parts[0]) return undefined;
  if (codename.minor !== null && codename.minor !== (parts[1] ?? null)) return undefined;
  return codename.name;
}

/** Returns the canonical edition, `null` when absent, or `undefined` when a word is unknown. */
function canonicalEdition(matched: string | undefined): string | null | undefined {
  if (matched === undefined) return null;
  const words: string[] = [];
  let rest = matched.trim().split(/\s+/).join(" ");
  while (rest.length > 0) {
    const lower = rest.toLowerCase();
    const edition = EDITIONS.find(
      (e) =>
        lower.startsWith(e.toLowerCase()) && (rest.length === e.length || rest[e.length] === " "),
    );
    if (edition === undefined) return undefined;
    words.push(edition);
    rest = rest.slice(edition.length).trimStart();
  }
  return words.join(" ");
}

function withoutWhitespace(text: string): string {
  return text.replace(/\s+/g, "");
}

function fallback(
  input: string | null | undefined,
  options?: OperatingSystemVersionFormatOptions,
): string | null {
  if (options?.fallbackToTrimmedInputWhenInvalid !== true || input == null) return null;
  const trimmed = input.trim();
  return trimmed.length > 0 ? trimmed : null;
}
