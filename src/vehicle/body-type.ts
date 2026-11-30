import type { PrimitiveTypeInfo } from "../primitive-type-info.js";
import { PrimitivesDefaults } from "../primitives-defaults.js";
import { sanitizeInput } from "../internal/input-sanitization.js";

/** Options shared by the string-in, string-out helpers. */
export interface BodyTypeFormatOptions {
  /** Return the trimmed original input instead of `null` when the input is invalid. */
  fallbackToTrimmedInputWhenInvalid?: boolean;
}

interface BodyTypeDef {
  readonly value: string;
  readonly englishName: string;
  readonly localizedName: string;
  readonly rank: number;
}

/**
 * A passenger or commercial vehicle body type (`karosstyp`), e.g. `Sedan`, `Hatchback`,
 * `Stationwagon`, `SUV`, `Pickup`, `Truck`, `LightTruck`, `Trailer`, `Motorhome`, `Tractor`,
 * `Dumper`, `Tipper`, `OffRoad`, `Flatbed`, `Caravan`.
 *
 * Accepts the Transportstyrelsen vehicle register wording (`Stationsvagn kombivagn`, `Öppet`,
 * `Täckt`, `Husvagn`, `Rullflaksväxlare/Krokarm`, ...). A detail the register appends after
 * ` - ` or `,` is ignored, so `Skåp - Kylaggregat` parses as `Van` and `Täckt, Taklucka` as
 * `Closed`.
 */
export class BodyType {
  static readonly typeInfo: PrimitiveTypeInfo = Object.freeze({
    englishName: "Body Type",
    localizedName: "Karosstyp",
    emoji: "🚘",
    sources: Object.freeze([
      "https://www.transportstyrelsen.se/",
      "https://en.wikipedia.org/wiki/Car_body_style",
    ]),
  });

  readonly value: string;
  readonly englishName: string;
  readonly localizedName: string;

  /** @internal Position in the canonical .NET ordering, used by {@link compareTo}. */
  private readonly rank: number;

  private constructor(def: BodyTypeDef) {
    this.value = def.value;
    this.englishName = def.englishName;
    this.localizedName = def.localizedName;
    this.rank = def.rank;
  }

  static readonly Sedan = new BodyType({
    value: "Sedan",
    englishName: "Sedan",
    localizedName: "Sedan",
    rank: 25,
  });

  static readonly Hatchback = new BodyType({
    value: "Hatchback",
    englishName: "Hatchback",
    localizedName: "Halvkombi",
    rank: 10,
  });

  static readonly Stationwagon = new BodyType({
    value: "Stationwagon",
    englishName: "Station wagon",
    localizedName: "Kombi",
    rank: 26,
  });

  static readonly Suv = new BodyType({
    value: "SUV",
    englishName: "SUV",
    localizedName: "Suvkombi",
    rank: 24,
  });

  static readonly Crossover = new BodyType({
    value: "Crossover",
    englishName: "Crossover",
    localizedName: "Crossover",
    rank: 6,
  });

  static readonly Coupe = new BodyType({
    value: "Coupe",
    englishName: "Coupé",
    localizedName: "Coupé",
    rank: 5,
  });

  static readonly Convertible = new BodyType({
    value: "Convertible",
    englishName: "Convertible",
    localizedName: "Cabriolet",
    rank: 4,
  });

  static readonly Roadster = new BodyType({
    value: "Roadster",
    englishName: "Roadster",
    localizedName: "Roadster",
    rank: 23,
  });

  static readonly Mpv = new BodyType({
    value: "MPV",
    englishName: "MPV",
    localizedName: "Familjebuss",
    rank: 14,
  });

  static readonly Minivan = new BodyType({
    value: "Minivan",
    englishName: "Minivan",
    localizedName: "Minivan",
    rank: 16,
  });

  static readonly Van = new BodyType({
    value: "Van",
    englishName: "Van",
    localizedName: "Skåpbil",
    rank: 34,
  });

  static readonly Pickup = new BodyType({
    value: "Pickup",
    englishName: "Pickup",
    localizedName: "Pickup",
    rank: 21,
  });

  static readonly Truck = new BodyType({
    value: "Truck",
    englishName: "Truck",
    localizedName: "Lastbil",
    rank: 33,
  });

  static readonly LightTruck = new BodyType({
    value: "Light truck",
    englishName: "Light truck",
    localizedName: "Lätt lastbil",
    rank: 12,
  });

  static readonly Bus = new BodyType({
    value: "Bus",
    englishName: "Bus",
    localizedName: "Buss",
    rank: 0,
  });

  static readonly Microcar = new BodyType({
    value: "Microcar",
    englishName: "Microcar",
    localizedName: "Mikrobil",
    rank: 15,
  });

  static readonly Limousine = new BodyType({
    value: "Limousine",
    englishName: "Limousine",
    localizedName: "Limousin",
    rank: 13,
  });

  static readonly Targa = new BodyType({
    value: "Targa",
    englishName: "Targa",
    localizedName: "Targa",
    rank: 28,
  });

  static readonly Trailer = new BodyType({
    value: "Trailer",
    englishName: "Trailer",
    localizedName: "Släp",
    rank: 32,
  });

  static readonly Motorhome = new BodyType({
    value: "Motorhome",
    englishName: "Motorhome",
    localizedName: "Husbil",
    rank: 18,
  });

  static readonly Tractor = new BodyType({
    value: "Tractor",
    englishName: "Tractor",
    localizedName: "Traktor",
    rank: 30,
  });

  static readonly Tipper = new BodyType({
    value: "Tipper",
    englishName: "Tipper",
    localizedName: "Tippbil",
    rank: 29,
  });

  static readonly Dumper = new BodyType({
    value: "Dumper",
    englishName: "Dumper",
    localizedName: "Dumper",
    rank: 7,
  });

  static readonly OffRoad = new BodyType({
    value: "Off-road",
    englishName: "Off-road vehicle",
    localizedName: "Terrängbil",
    rank: 19,
  });

  static readonly Caravan = new BodyType({
    value: "Caravan",
    englishName: "Caravan",
    localizedName: "Husvagn",
    rank: 1,
  });

  static readonly Motorcycle = new BodyType({
    value: "Motorcycle",
    englishName: "Motorcycle",
    localizedName: "Motorcykel",
    rank: 17,
  });

  static readonly RecoveryVehicle = new BodyType({
    value: "Recovery vehicle",
    englishName: "Recovery vehicle",
    localizedName: "Bärgningsfordon",
    rank: 22,
  });

  static readonly Forwarder = new BodyType({
    value: "Forwarder",
    englishName: "Forwarder",
    localizedName: "Skotare",
    rank: 9,
  });

  static readonly WorkPlatform = new BodyType({
    value: "Work platform",
    englishName: "Work platform",
    localizedName: "Arbetsplattform",
    rank: 35,
  });

  static readonly TractorUnit = new BodyType({
    value: "Tractor unit",
    englishName: "Tractor unit",
    localizedName: "Dragbil",
    rank: 31,
  });

  static readonly Flatbed = new BodyType({
    value: "Flatbed",
    englishName: "Flatbed",
    localizedName: "Flak",
    rank: 8,
  });

  static readonly HookLift = new BodyType({
    value: "Hook lift",
    englishName: "Hook lift",
    localizedName: "Lastväxlare",
    rank: 11,
  });

  static readonly ContainerChassis = new BodyType({
    value: "Container chassis",
    englishName: "Container chassis",
    localizedName: "Containerchassi",
    rank: 3,
  });

  static readonly Tank = new BodyType({
    value: "Tank",
    englishName: "Tank",
    localizedName: "Tank",
    rank: 27,
  });

  static readonly Closed = new BodyType({
    value: "Closed",
    englishName: "Closed body",
    localizedName: "Täckt",
    rank: 2,
  });

  static readonly Other = new BodyType({
    value: "Other",
    englishName: "Other",
    localizedName: "Övrigt",
    rank: 20,
  });

  /** All 36 values, in canonical order. */
  static get all(): readonly BodyType[] {
    return ALL;
  }

  /** Name in the language selected by {@link PrimitivesDefaults.uiCulture}. */
  get displayName(): string {
    return PrimitivesDefaults.useLocalizedDisplayNames ? this.localizedName : this.englishName;
  }

  /** Resolves a value from its canonical name, localized name, code or any known alias. */
  static tryParse(input: string | null | undefined): BodyType | null {
    if (input == null) return null;
    const trimmed = sanitizeInput(input).trim();
    if (trimmed.length === 0) return null;
    const direct = find(trimmed);
    if (direct !== null) return direct;
    const detail = DETAIL_SUFFIX_PATTERN.exec(trimmed);
    return detail ? find(detail.groups!.base!) : null;
  }

  static parse(input: string): BodyType {
    const result = BodyType.tryParse(input);
    if (result === null) throw new Error(`Invalid body type.`);
    return result;
  }

  static isValid(input: string | null | undefined): boolean {
    return BodyType.tryParse(input) !== null;
  }

  static format(input: string | null | undefined, options?: BodyTypeFormatOptions): string | null {
    const r = BodyType.tryParse(input);
    if (r !== null)
      return PrimitivesDefaults.useLocalizedDisplayNames ? r.localizedName : r.englishName;
    return fallback(input, options);
  }

  static normalize(
    input: string | null | undefined,
    options?: BodyTypeFormatOptions,
  ): string | null {
    const r = BodyType.tryParse(input);
    if (r !== null) return r.value;
    return fallback(input, options);
  }

  static isNormalized(input: string | null | undefined): boolean {
    return input != null && BodyType.normalize(input) === input;
  }

  toNormalizedString(): string {
    return this.value;
  }

  toString(): string {
    return PrimitivesDefaults.useLocalizedDisplayNames ? this.localizedName : this.englishName;
  }

  toDisplayString(): string {
    return this.displayName;
  }

  toEnglishString(): string {
    return this.englishName;
  }

  toLocalString(): string {
    return this.localizedName;
  }

  equals(other: BodyType | null | undefined): boolean {
    return other != null && this.value === other.value;
  }

  compareTo(other: BodyType | null | undefined): number {
    if (other == null) return 1;
    return this.rank < other.rank ? -1 : this.rank > other.rank ? 1 : 0;
  }
}

const ALL: readonly BodyType[] = [
  BodyType.Sedan,
  BodyType.Hatchback,
  BodyType.Stationwagon,
  BodyType.Suv,
  BodyType.Crossover,
  BodyType.Coupe,
  BodyType.Convertible,
  BodyType.Roadster,
  BodyType.Mpv,
  BodyType.Minivan,
  BodyType.Van,
  BodyType.Pickup,
  BodyType.Truck,
  BodyType.LightTruck,
  BodyType.Bus,
  BodyType.Microcar,
  BodyType.Limousine,
  BodyType.Targa,
  BodyType.Trailer,
  BodyType.Motorhome,
  BodyType.Tractor,
  BodyType.Tipper,
  BodyType.Dumper,
  BodyType.OffRoad,
  BodyType.Caravan,
  BodyType.Motorcycle,
  BodyType.RecoveryVehicle,
  BodyType.Forwarder,
  BodyType.WorkPlatform,
  BodyType.TractorUnit,
  BodyType.Flatbed,
  BodyType.HookLift,
  BodyType.ContainerChassis,
  BodyType.Tank,
  BodyType.Closed,
  BodyType.Other,
];

function fallback(
  input: string | null | undefined,
  options?: BodyTypeFormatOptions,
): string | null {
  if (!options?.fallbackToTrimmedInputWhenInvalid || input == null) return null;
  const trimmed = input.trim();
  return trimmed.length > 0 ? trimmed : null;
}

const KEY_PATTERN = /[\s\-_/()]+/g;
const DETAIL_SUFFIX_PATTERN = /^(?<base>[^,]+?)(?:\s+-\s+|\s*,)/u;
const TRANSPORT_PREFIX_KEY = "fortransportav";

function find(text: string): BodyType | null {
  const key = normalizeLookupKey(text);
  const found = LOOKUP.get(key);
  if (found !== undefined) return found;
  return key.startsWith(TRANSPORT_PREFIX_KEY) ? BodyType.Other : null;
}

function normalizeLookupKey(value: string): string {
  let folded = value.trim().toLowerCase();
  folded = folded
    .replaceAll("å", "a")
    .replaceAll("ä", "a")
    .replaceAll("ö", "o")
    .replaceAll("é", "e");
  folded = folded.replace(KEY_PATTERN, "");
  return folded;
}

const ALIASES: readonly (readonly [BodyType, readonly string[]])[] = [
  [BodyType.Sedan, ["saloon", "sedan"]],
  [BodyType.Hatchback, ["3dorrars", "5dorrars", "halvkombi", "hatch", "hatchback"]],
  [
    BodyType.Stationwagon,
    [
      "kombivagn",
      "stationsvagnkombivagn",
      "stationsvagn",
      "estate",
      "herrgardsvagn",
      "kombi",
      "stationwagon",
      "wagon",
    ],
  ],
  [BodyType.Suv, ["sportutilityvehicle", "stadsjeep", "suv", "suvkombi"]],
  [BodyType.Crossover, ["crossover", "crossoversuv", "cuv"]],
  [BodyType.Coupe, ["kupe", "2doorcoupe", "coupe"]],
  [
    BodyType.Convertible,
    ["oppen", "oppet", "cabrio", "cabriolet", "convertible", "drophead", "softtop"],
  ],
  [BodyType.Roadster, ["roadster", "spider", "spyder"]],
  [
    BodyType.Mpv,
    [
      "fordonavsettforfleraandamal",
      "fordonavsettforflerandamal",
      "familjebuss",
      "mpv",
      "multipurposevehicle",
      "peoplecarrier",
    ],
  ],
  [BodyType.Minivan, ["minivan", "mpvminivan"]],
  [BodyType.Van, ["skap", "cargovan", "skapbil", "transportbil", "van"]],
  [BodyType.Pickup, ["flatbedpickup", "pickup", "pickupbil"]],
  [BodyType.Truck, ["heavytruck", "hgv", "lastbil", "lorry", "truck", "tunglastbil"]],
  [BodyType.LightTruck, ["lattlastbil", "lcv", "lightcommercialvehicle", "lighttruck", "n1"]],
  [BodyType.Bus, ["envaningslaggolvsbuss", "bus", "buss", "coach", "minibus", "minibuss"]],
  [BodyType.Microcar, ["microcar", "mikrobil", "mopedbil", "quadricycle"]],
  [BodyType.Limousine, ["limo", "limousin", "limousine", "stretch"]],
  [BodyType.Targa, ["targa", "targatop"]],
  [
    BodyType.Trailer,
    [
      "slapvagnmeddragstang",
      "pahangsvagn",
      "semitrailer",
      "slap",
      "slapkarra",
      "slapvagn",
      "trailer",
    ],
  ],
  [
    BodyType.Motorhome,
    [
      "bostadsinredning",
      "campingbil",
      "camper",
      "campervan",
      "husbil",
      "motorhome",
      "recreationalvehicle",
      "rv",
    ],
  ],
  [BodyType.Tractor, ["farmtractor", "jordbrukstraktor", "lantbrukstraktor", "tractor", "traktor"]],
  [
    BodyType.Tipper,
    ["bergsdumpertippbil", "dumptruck", "tippbil", "tipper", "tippertruck", "tipplastbil"],
  ],
  [
    BodyType.Dumper,
    ["adt", "articulateddumper", "articulateddumptruck", "bergsdumper", "dumper", "ramstyrddumper"],
  ],
  [
    BodyType.OffRoad,
    ["offroad", "offroader", "offroadvehicle", "orv", "terrangbil", "terrangfordon"],
  ],
  [BodyType.Caravan, ["caravan", "husvagn"]],
  [BodyType.Motorcycle, ["mc", "motorcycle", "motorcykel"]],
  [BodyType.RecoveryVehicle, ["bargningsbil", "bargningsfordon", "recoveryvehicle", "towtruck"]],
  [BodyType.Forwarder, ["forwarder", "skogsskotare", "skotare"]],
  [BodyType.WorkPlatform, ["aerialworkplatform", "arbetsplattform", "skylift", "workplatform"]],
  [BodyType.TractorUnit, ["dragbil", "dragfordonforpahangsvagn", "semitractor", "tractorunit"]],
  [BodyType.Flatbed, ["flak", "flakbil", "flatbed"]],
  [
    BodyType.HookLift,
    [
      "hooklift",
      "krokarm",
      "lastvaxlare",
      "rullflaksfasten",
      "rullflaksvaxlare",
      "rullflaksvaxlarekrokarm",
    ],
  ],
  [
    BodyType.ContainerChassis,
    ["containerchassi", "containerchassis", "containerunderrede", "underredeforisocontainer"],
  ],
  [BodyType.Tank, ["tank", "tankbil"]],
  [BodyType.Closed, ["closed", "closedbody", "tackt"]],
  [BodyType.Other, ["other", "ovriga", "ovrigt"]],
];

const LOOKUP = new Map<string, BodyType>();
for (const [value, keys] of ALIASES) {
  for (const key of keys) if (!LOOKUP.has(key)) LOOKUP.set(key, value);
}
