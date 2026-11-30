export {
  BoatCeDesignCategory,
  type BoatCeDesignCategoryFormatOptions,
} from "./boat-ce-design-category.js";
export { BoatHullMaterial, type BoatHullMaterialFormatOptions } from "./boat-hull-material.js";
export { BodyType, type BodyTypeFormatOptions } from "./body-type.js";
export { AxleConfiguration, type AxleConfigurationFormatOptions } from "./axle-configuration.js";
export { ChassisNumber, type ChassisNumberFormatOptions } from "./chassis-number.js";
export { DrivetrainType, type DrivetrainTypeFormatOptions } from "./drivetrain-type.js";
export {
  EuroEmissionClass,
  type EuroEmissionClassFormatOptions,
  type EuroEmissionClassParseOptions,
} from "./euro-emission-class.js";
export {
  FuelConsumptionNorm,
  type FuelConsumptionNormFormatOptions,
} from "./fuel-consumption-norm.js";
export { FuelType, type FuelTypeFormatOptions } from "./fuel-type.js";
export { FuelCombination, type FuelCombinationFormatOptions } from "./fuel-combination.js";
export { SuspensionType, type SuspensionTypeFormatOptions } from "./suspension-type.js";
export {
  SwedishDrivingLicenseCategory,
  type SwedishDrivingLicenseCategoryFormatOptions,
} from "./swedish-driving-license-category.js";
export { SwedishDrivingLicenseVehicleGroup } from "./swedish-driving-license-vehicle-group.js";
export {
  SwedishEcoVehicleClassification,
  type SwedishEcoVehicleClassificationFormatOptions,
} from "./swedish-eco-vehicle-classification.js";
export {
  SwedishEnvironmentalClass,
  type SwedishEnvironmentalClassFormatOptions,
} from "./swedish-environmental-class.js";
export {
  SwedishInspectionOutcome,
  type SwedishInspectionOutcomeFormatOptions,
} from "./swedish-inspection-outcome.js";
export {
  SwedishVehicleStatus,
  type SwedishVehicleStatusFormatOptions,
} from "./swedish-vehicle-status.js";
export {
  SwedishVehicleType,
  type SwedishVehicleTypeFormatOptions,
} from "./swedish-vehicle-type.js";
export { TireType, type TireTypeFormatOptions } from "./tire-type.js";
export { TrackType, type TrackTypeFormatOptions } from "./track-type.js";
export { TransmissionType, type TransmissionTypeFormatOptions } from "./transmission-type.js";

export { EmissionRate, maskEmissionRate, type EmissionRateFormatOptions } from "./emission-rate.js";
export {
  EnergyConsumption,
  maskEnergyConsumption,
  type EnergyConsumptionFormatOptions,
} from "./energy-consumption.js";
export { EngineDisplacement, type EngineDisplacementFormatOptions } from "./engine-displacement.js";
export { EnginePower, maskEnginePower, type EnginePowerFormatOptions } from "./engine-power.js";
export {
  FuelConsumption,
  maskFuelConsumption,
  type FuelConsumptionFormatOptions,
} from "./fuel-consumption.js";
export { OdometerReading, type OdometerReadingFormatOptions } from "./odometer-reading.js";
export {
  OperatingHours,
  maskOperatingHours,
  type OperatingHoursFormatOptions,
} from "./operating-hours.js";

export { BoltPattern, maskBoltPattern, type BoltPatternFormatOptions } from "./bolt-pattern.js";
export {
  EuTypeApprovalNumber,
  TypeApprovalScheme,
  maskEuTypeApprovalNumber,
  type EuTypeApprovalNumberFormatOptions,
} from "./eu-type-approval-number.js";
export { EuVehicleCategory, type EuVehicleCategoryFormatOptions } from "./eu-vehicle-category.js";
export {
  SwedishVehicleRegistrationNumber,
  maskSwedishVehicleRegistrationNumber,
  type SwedishVehicleRegistrationNumberFormatOptions,
} from "./swedish-vehicle-registration-number.js";
export {
  TireDimension,
  maskTireDimension,
  TireSizeNotation,
  TireServiceType,
  type TireDimensionFormatOptions,
} from "./tire-dimension.js";
export { VehicleMake, type VehicleMakeFormatOptions } from "./vehicle-make.js";
export {
  VehicleIdentificationNumber,
  maskVehicleIdentificationNumber,
  type VehicleIdentificationNumberFormatOptions,
} from "./vehicle-identification-number.js";
export {
  WatercraftIdentificationNumber,
  WatercraftIdentificationNumberScheme,
  maskWatercraftIdentificationNumber,
  type WatercraftIdentificationNumberFormatOptions,
} from "./watercraft-identification-number.js";
export {
  WheelRimDimension,
  maskWheelRimDimension,
  type WheelRimDimensionFormatOptions,
} from "./wheel-rim-dimension.js";

export { getBiluppgifterUrl, getCarInfoUrl, toBiluppgifterUrl } from "./vehicle-extensions.js";

export {
  maskAxleConfiguration,
  maskBoatCeDesignCategory,
  maskBoatHullMaterial,
  maskBodyType,
  maskChassisNumber,
  maskDrivetrainType,
  maskFuelCombination,
  maskFuelConsumptionNorm,
  maskSuspensionType,
  maskSwedishEcoVehicleClassification,
  maskSwedishEnvironmentalClass,
  maskSwedishInspectionOutcome,
  maskTireType,
  maskTrackType,
  maskVehicleMake,
} from "./vehicle-masking.js";
