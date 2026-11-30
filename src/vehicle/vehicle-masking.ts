import { BoatCeDesignCategory } from "./boat-ce-design-category.js";
import { BoatHullMaterial } from "./boat-hull-material.js";
import { BodyType } from "./body-type.js";
import { DrivetrainType } from "./drivetrain-type.js";
import { FuelConsumptionNorm } from "./fuel-consumption-norm.js";
import { SuspensionType } from "./suspension-type.js";
import { SwedishEcoVehicleClassification } from "./swedish-eco-vehicle-classification.js";
import { SwedishEnvironmentalClass } from "./swedish-environmental-class.js";
import { TireType } from "./tire-type.js";
import { TrackType } from "./track-type.js";
import type { AxleConfiguration } from "./axle-configuration.js";
import type { ChassisNumber } from "./chassis-number.js";
import type { FuelCombination } from "./fuel-combination.js";
import type { SwedishInspectionOutcome } from "./swedish-inspection-outcome.js";
import type { VehicleMake } from "./vehicle-make.js";

const MASK_CHAR = "*";

/** Mask a boat CE design category, e.g. `A` becomes `*`. */
export function maskBoatCeDesignCategory(category: BoatCeDesignCategory): string {
  return MASK_CHAR.repeat(category.value.length);
}

/** Mask a boat hull material, e.g. `Fiberglass` becomes `**********`. */
export function maskBoatHullMaterial(material: BoatHullMaterial): string {
  return MASK_CHAR.repeat(material.value.length);
}

/** Mask a body type, e.g. `Sedan` becomes `*****`. */
export function maskBodyType(bodyType: BodyType): string {
  return MASK_CHAR.repeat(bodyType.value.length);
}

/** Mask a drivetrain type, e.g. `AWD` becomes `***`. */
export function maskDrivetrainType(drivetrain: DrivetrainType): string {
  return MASK_CHAR.repeat(drivetrain.value.length);
}

/** Mask a fuel consumption norm, e.g. `WLTP` becomes `****`. */
export function maskFuelConsumptionNorm(norm: FuelConsumptionNorm): string {
  return MASK_CHAR.repeat(norm.value.length);
}

/**
 * Mask a suspension type, e.g. `Coil spring` becomes `**** ******`. Spaces and
 * slashes stay visible so the structure remains recognizable.
 */
export function maskSuspensionType(suspension: SuspensionType): string {
  return maskExcept(suspension.value, " /");
}

/**
 * Mask a Swedish eco-vehicle classification, keeping the leading word:
 * `Miljöbil 2013` becomes `Miljöbil ****`.
 */
export function maskSwedishEcoVehicleClassification(
  classification: SwedishEcoVehicleClassification,
): string {
  const value = classification.value;
  const space = value.indexOf(" ");
  if (space < 0) return MASK_CHAR.repeat(value.length);
  return `${value.slice(0, space)} ${MASK_CHAR.repeat(value.length - space - 1)}`;
}

/** Mask a Swedish environmental class, e.g. `2005PM` becomes `******`. */
export function maskSwedishEnvironmentalClass(
  environmentalClass: SwedishEnvironmentalClass,
): string {
  return MASK_CHAR.repeat(environmentalClass.value.length);
}

/**
 * Mask a tire type, e.g. `Winter (studded)` becomes `****** (*******)`. Spaces,
 * parentheses and hyphens stay visible.
 */
export function maskTireType(tireType: TireType): string {
  return maskExcept(tireType.value, " ()-");
}

/** Mask a track type, e.g. `Half-track` becomes `****-*****`. Hyphens stay visible. */
export function maskTrackType(track: TrackType): string {
  return maskExcept(track.value, " -");
}

function maskExcept(value: string, keep: string): string {
  let out = "";
  for (const char of value) out += keep.includes(char) ? char : MASK_CHAR;
  return out;
}

/**
 * Mask a fuel combination by fuel code, one star per character with the slashes kept, so
 * `B/EL` becomes one star, a slash and two stars.
 */
export function maskFuelCombination(fuels: FuelCombination): string {
  return fuels.fuels.map((f) => MASK_CHAR.repeat(f.code.length)).join("/");
}

/** Mask an axle configuration keeping the separators, e.g. `6x2*4` becomes `*x***`. */
export function maskAxleConfiguration(axles: AxleConfiguration): string {
  return axles.value.replace(/[0-9]/g, MASK_CHAR);
}

/** Mask a chassis number showing only the first two characters, e.g. `AB12345` becomes `AB*****`. */
export function maskChassisNumber(chassis: ChassisNumber): string {
  return chassis.value.slice(0, 2) + MASK_CHAR.repeat(chassis.value.length - 2);
}

/** Mask an inspection outcome by its register code, e.g. `GODK` becomes `****`. */
export function maskSwedishInspectionOutcome(outcome: SwedishInspectionOutcome): string {
  return MASK_CHAR.repeat(outcome.code.length);
}

/** Mask a vehicle make keeping spaces and hyphens, e.g. `Mercedes-Benz` becomes `********-****`. */
export function maskVehicleMake(make: VehicleMake): string {
  return make.value.replace(/[^ -]/g, MASK_CHAR);
}
