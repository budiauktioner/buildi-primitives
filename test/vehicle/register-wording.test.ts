import { afterEach, describe, expect, it } from "vitest";
import {
  AxleConfiguration,
  ChassisNumber,
  EuroEmissionClass,
  FuelCombination,
  SwedishInspectionOutcome,
  TireDimension,
  TireServiceType,
  VehicleMake,
  WheelRimDimension,
  maskAxleConfiguration,
  maskChassisNumber,
  maskFuelCombination,
  maskSwedishInspectionOutcome,
  maskVehicleMake,
} from "../../src/vehicle/index.js";
import { PrimitivesDefaults } from "../../src/primitives-defaults.js";
import { VehicleSampleData } from "../../src/sample-data/index.js";
import { ValidationErrorReason } from "../../src/validation/validation-error-reason.js";

/** Vehicle wording from Swedish registers and listings, mirroring the .NET tests. */

afterEach(() => {
  PrimitivesDefaults.reset();
});

describe("ChassisNumber", () => {
  it.each([
    [null, false, ValidationErrorReason.InputIsEmpty],
    ["", false, ValidationErrorReason.InputIsEmpty],
    [" - ", false, ValidationErrorReason.InputIsEmpty],
    ["AB/123", false, ValidationErrorReason.InvalidCharacters],
    ["A12", false, ValidationErrorReason.InputTooShort],
    ["123456789012345678901", false, ValidationErrorReason.InputTooLong],
    ["x".repeat(61), false, ValidationErrorReason.InputTooLong],
    ["ABCDEF", false, ValidationErrorReason.InvalidFormat],
    ["AB12345", true, null],
  ])("validates %j", (input, valid, reason) => {
    const result = ChassisNumber.validate(input);
    expect(result.isValid).toBe(valid);
    expect(result.isValid).toBe(ChassisNumber.isValid(input));
    expect(result.issues[0]?.reason ?? null).toBe(reason);
    for (const issue of result.issues) {
      expect(issue.englishDescription.length).toBeGreaterThan(0);
      expect(issue.localizedDescription.length).toBeGreaterThan(0);
    }
  });

  it("upper-cases one character at a time like .NET", () => {
    expect(ChassisNumber.isValid("ab12ß")).toBe(false);
    expect(ChassisNumber.normalize("ab-12 345")).toBe("AB12345");
  });

  it("flags values that are also VINs", () => {
    expect(ChassisNumber.parse("1M8GDM9AXKP042788").isVin).toBe(true);
    expect(ChassisNumber.parse("AB12345").isVin).toBe(false);
  });

  it("compares and masks", () => {
    const a = ChassisNumber.parse("AB12345");
    expect(a.equals(ChassisNumber.parse("ab 12345"))).toBe(true);
    expect(a.equals(null)).toBe(false);
    expect(a.compareTo(ChassisNumber.parse("AC12345"))).toBe(-1);
    expect(a.compareTo(null)).toBe(1);
    expect(maskChassisNumber(a)).toBe("AB*****");
    expect(() => ChassisNumber.parse("x")).toThrow();
  });
});

describe("EuroEmissionClass strict parsing", () => {
  it.each([
    ["Euro 6d", "Euro 6d"],
    ["EURO6D-TEMP", "Euro 6d-temp"],
    ["EU5", "Euro 5"],
    ["Euro VI", "Euro 6"],
    ["5b", "Euro 5b"],
  ])("accepts Euro notation %j", (input, expected) => {
    expect(EuroEmissionClass.tryParse(input, { strict: true })?.euroClass).toBe(expected);
    expect(EuroEmissionClass.isValid(input, { strict: true })).toBe(true);
  });

  it.each([
    "2005",
    "2005PM",
    "2008",
    "2008PM",
    "EEV",
    "El",
    "Elbil",
    "Miljöklass 2005",
    "Miljöklass El",
    "MK2005",
    null,
    " ",
  ])("rejects miljöklass wording %j", (input) => {
    expect(EuroEmissionClass.tryParse(input, { strict: true })).toBeNull();
    expect(EuroEmissionClass.isValid(input, { strict: true })).toBe(false);
  });

  it.each(["2008", "EEV", "El", "Miljöklass 2005"])("stays lenient by default for %j", (input) => {
    expect(EuroEmissionClass.isValid(input)).toBe(true);
    expect(EuroEmissionClass.isValid(input, { strict: false })).toBe(true);
  });
});

describe("FuelCombination", () => {
  it("lists the fuels in order and follows the display language", () => {
    const fuels = FuelCombination.parse("Bensin/El");
    expect(fuels.primary.code).toBe("BE");
    expect(fuels.isCombination).toBe(true);
    PrimitivesDefaults.uiCulture = "sv-SE";
    expect(String(fuels)).toBe("Bensin/El");
    PrimitivesDefaults.uiCulture = "en-US";
    expect(String(fuels)).toBe("Petrol/Electric");
  });

  it("compares element by element, then by length", () => {
    const petrol = FuelCombination.parse("Bensin");
    const petrolElectric = FuelCombination.parse("Bensin + El");
    expect(petrolElectric.equals(FuelCombination.parse("bensin och el"))).toBe(true);
    expect(petrol.equals(petrolElectric)).toBe(false);
    expect(petrol.compareTo(petrolElectric)).toBe(-1);
    expect(petrolElectric.compareTo(petrol)).toBe(1);
    expect(petrol.compareTo(null)).toBe(1);
    expect(maskFuelCombination(petrolElectric)).toBe("**/**");
  });
});

describe("AxleConfiguration", () => {
  it("derives axle counts", () => {
    const axles = AxleConfiguration.parse("6x4");
    expect(axles.axleCount).toBe(3);
    expect(axles.drivenAxleCount).toBe(2);
    expect(maskAxleConfiguration(axles)).toBe("*x*");
    expect(axles.equals(AxleConfiguration.parse("6X4"))).toBe(true);
    expect(axles.compareTo(null)).toBe(1);
  });
});

describe("SwedishInspectionOutcome", () => {
  it("reads register codes and names", () => {
    expect(SwedishInspectionOutcome.parse("GODK")).toBe(SwedishInspectionOutcome.Approved);
    expect(SwedishInspectionOutcome.parse("körförbud")).toBe(SwedishInspectionOutcome.DrivingBan);
    expect(SwedishInspectionOutcome.parse("Underkänd")).toBe(SwedishInspectionOutcome.Rejected);
    expect(SwedishInspectionOutcome.DrivingBan.isDrivingBan).toBe(true);
    expect(SwedishInspectionOutcome.Approved.value).toBe("GODK");
    expect(maskSwedishInspectionOutcome(SwedishInspectionOutcome.ApprovedWithRemarks)).toBe(
      "*****",
    );
    expect(() => SwedishInspectionOutcome.parse("maybe")).toThrow();
  });
});

describe("VehicleMake", () => {
  it.each([
    ["MERCEDES BENZ", "Mercedes-Benz", true],
    ["bmw", "BMW", true],
    ["SKODA", "Škoda", true],
    ["NORDIC TRAILER", "Nordic Trailer", false],
    ["nordic MAN trailer", "nordic MAN trailer", false],
    ["NORDIC MAN", "Nordic MAN", false],
  ])("spells %j as %j", (input, expected, known) => {
    const make = VehicleMake.parse(input);
    expect(make.value).toBe(expected);
    expect(make.isKnown).toBe(known);
  });

  it.each(["", "123", "-Volvo", "Volvo!", "x".repeat(51), "𝐕olvo"])("rejects %j", (input) => {
    expect(VehicleMake.isValid(input)).toBe(false);
  });

  it("compares case-insensitively and masks", () => {
    const volvo = VehicleMake.parse("VOLVO");
    expect(volvo.equals(VehicleMake.parse("volvo"))).toBe(true);
    expect(volvo.compareTo(VehicleMake.parse("Audi"))).toBe(1);
    expect(volvo.compareTo(null)).toBe(1);
    expect(maskVehicleMake(VehicleMake.parse("Mercedes-Benz"))).toBe("********-****");
  });

  it("exposes public sample makes", () => {
    expect(VehicleSampleData.VehicleMake.all.map(String)).toEqual([
      "Volvo",
      "Scania",
      "Mercedes-Benz",
      "BMW",
    ]);
  });
});

describe("TireDimension markings", () => {
  it("reads service prefixes, Z ratings and sidewall flags", () => {
    const lt = TireDimension.parse("LT265/70R17");
    expect(lt.serviceType).toBe(TireServiceType.LightTruck);
    const z = TireDimension.parse("205/55ZR16");
    expect(z.hasZSpeedRating).toBe(true);
    expect(z.equals(TireDimension.parse("205/55R16"))).toBe(true);
  });
});

describe("WheelRimDimension diameter only", () => {
  it("has no width", () => {
    const rim = WheelRimDimension.parse("R17");
    expect(rim.widthInches).toBeNull();
    expect(rim.toNormalizedString()).toBe("R17");
    expect(String(rim)).toBe('17"');
  });
});
