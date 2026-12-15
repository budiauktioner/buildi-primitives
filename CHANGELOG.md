# Changelog — `@budiauktioner/buildi-primitives`

All notable changes to the TypeScript port of `Buildi.Primitives` will be
documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this package adheres to [Semantic Versioning](https://semver.org/).

## [0.8.0] - 2026-12-15

Tracks `Buildi.Primitives` 0.27.0. Accepts the Swedish name abbreviations `S:t` and
`S:a` reported in
[Buildi.Primitives issue #20](https://github.com/budiauktioner/Buildi.Primitives/issues/20).

### Fixed

- `PersonFamilyName` and `PersonGivenName` accept a colon directly between two
  letters, as in the Swedish abbreviations `S:t` (_Sankt_) and `S:a` (_Sankta_),
  e.g. `S:t Exempel` or `Anna S:t Maria`. All-caps input normalizes to
  `S:t Exempel`; mixed case such as `S:T Exempel` is kept. A colon at the start or
  end of a name part, next to whitespace, an apostrophe or a hyphen, or doubled is
  still rejected. Matches
  [Buildi.Primitives issue #20](https://github.com/budiauktioner/Buildi.Primitives/issues/20)
  ([issue #17](https://github.com/budiauktioner/buildi-primitives/issues/17)).

## [0.7.0] - 2026-11-30

Tracks `Buildi.Primitives` 0.26.0. Accepts the vehicle and colour wording reported in
[Buildi.Primitives issue #15](https://github.com/budiauktioner/Buildi.Primitives/issues/15).
Breaking changes are described in
[BREAKING_CHANGES.md](BREAKING_CHANGES.md#breaking-changes-060---070).

### Added

- `ColorCombination` (`färgkombination`), e.g. `Svart/Vit`, `Röd och vit` or
  `blue & white`, with `colors`, `primary`, `isCombination` and
  `maskColorCombination`. Normalized `#000000/#FFFFFF`, displayed `black/white` or
  `svart/vit` depending on the UI culture.
- `FuelCombination` (`bränslekombination`), e.g. `Bensin/Etanol`, `El + Bensin` or
  `BE/CNG`, with `fuels`, `primary`, `isCombination` and `maskFuelCombination`.
  Normalized as register codes (`BE/ET`), displayed per culture.
- `AxleConfiguration` (`axelkonfiguration`), e.g. `6x4`, `8x4`, `6x2*4` or `6x2/4`,
  with `wheelPositions`, `drivenPositions`, `steeredPositions`, `axleCount`,
  `drivenAxleCount` and `maskAxleConfiguration`.
- `CalendarDate` (`datum`), e.g. `2024-05-12`, `2024/05/12` or `20240512`, with
  `year`, `month`, `day`, `fromDate`, `toDate`, `toYearMonth`, `validate()` and
  `maskCalendarDate`.
- `ChassisNumber` (`chassinummer`), a lenient chassis or serial number for older
  vehicles, trailers and machines, with `isVin`, `validate()` and
  `maskChassisNumber`.
- `SwedishInspectionOutcome` (`besiktningsresultat`): `GODK`, `PÅPEK`, `UAG`, `UGK`,
  `KBES` and `AVBR`, with `isApproved`, `isDrivingBan`, `requiresReinspection` and
  `maskSwedishInspectionOutcome`.
- `VehicleMake` (`fabrikat`), which title-cases register makes (`VOLVO` → `Volvo`),
  keeps acronyms (`BMW`, `MAN`, `DAF`) and canonicalizes known spellings
  (`MERCEDES-BENZ` → `Mercedes-Benz`, `SKODA` → `Škoda`), with `isKnown`,
  `maskVehicleMake` and `VehicleSampleData.VehicleMake`.
- `ColorFinish` and `Color.finish`: `metallic`/`metallik`, `pärlemor`/`pearl` and
  `matt`/`matte` after a colour, e.g. `Mörkgrå metallic`. The colour stays the base
  colour.
- Colours `pärlvit`, `antracit`, `grafit`, `champagne` and `brons`, and the `lj`
  abbreviation (`Ljgrå`, `Ljblå`).
- `TireDimension`: `ZR` sizes (`hasZSpeedRating`), the US prefixes `P` and `LT`
  (`serviceType`, `TireServiceType`), trailing `XL`/`RF`/`Reinforced`,
  `M+S`/`M&S`/`M/S` and `3PMSF` (`isReinforced`, `isMudAndSnow`,
  `isSevereSnowRated`), and small-wheel sizes such as `4.80/4.00-8`
  (`TireSizeNotation.SmallWheel`, `alternateWidthInches`).
- `WheelRimDimension`: inch marks and `tum` (`17"x7"`, `17 tum x 7,5`) and a diameter
  on its own (`R17`, `17"`).
- `SwedishVehicleType.TerrainTrailer` (`TGSL`) and `SwedishVehicleType.Moped`
  (`MOPED`).
- `BodyType.Crane` (`Kran`, `Kranbil`, `Kranlastbil`) and
  `DrivetrainType.TwoWheelDrive` (`2WD`, `4x2`, `Tvåhjulsdrift`).
- `EuroEmissionClass.tryParse(input, { strict: true })` and
  `isValid(input, { strict: true })` (`EuroEmissionClassParseOptions`). Strict mode
  rejects miljöklass wording such as `2005`, `2008`, `EEV` and `El`.

### Changed

- New aliases: `BodyType` (`Tipp`), `SuspensionType` (`Bladfjädring`),
  `TransmissionType` (`Halvautomat`).
- `Count` accepts `plats`, `platser`, `sittplatser` and `seats`, so `5 platser` is 5.
- `YearMonth` accepts the compact forms `202405` and `20240512` (years 1900–2099); the
  day is validated, then dropped.
- `BodyType.compareTo` orders by the canonical value, as in .NET. The order of the
  existing members is unchanged.
- Breaking: `Color` rejects combinations (use `ColorCombination`), and
  `format`/`toString` follow the UI culture. See
  [BREAKING_CHANGES.md](BREAKING_CHANGES.md#color-rejects-colour-combinations).
- Breaking: `FuelType` reads `Gas` as natural gas.
- Breaking: `MOPED` maps to `SwedishVehicleType.Moped` and `EU-moped` to
  `MopedClassI`.
- Breaking: `WheelRimDimension.widthInches` is `number | null`.
- Breaking: `TextScanner` finds `ZR` tire sizes and includes tire prefixes and
  markings in the match.

### Fixed

- `DrivetrainType` read `Twincharger`, a Volkswagen engine type, as all-wheel drive.
- `MopedClassII.localizedName` was `EU-moped`; it is `Moped klass II`.

## [0.6.0] - 2026-11-30

Tracks `Buildi.Primitives` 0.25.0. Accepts the Swedish vehicle register and
catalogue wording reported in
[Buildi.Primitives issue #13](https://github.com/budiauktioner/Buildi.Primitives/issues/13).

### Added

- `SwedishEnvironmentalClass` (`miljöklass`), e.g. `2005`, `MK1`, `EEV` or
  `Miljöklass 2005`, with `maskSwedishEnvironmentalClass`. It orders by register
  order and is found in text when written with the `Miljöklass` label
  (`findCandidatesInText`, registered on the default scanner, and
  `TextScanResult.swedishEnvironmentalClasses`).
- `TireSizeNotation` and `TireDimension.notation`, `widthInches` and
  `overallDiameterInches`. `TireDimension` parses `155R13`, `185R14C`,
  `12R22.5`, `11.00-28`, `8.5-14`, `25x8-12`, `31x10.50R15`, `130/60-13`,
  `155/80Rx13` and `195/65 R15 (95)T`, plus agricultural radial sizes such as
  `480/70R38` and `650/65R42`. Whole-inch widths need an `R` and a rim of at
  least 15 inches (`12R22.5`), so `10D12` is rejected. Text scanning skips
  hyphenated sizes, which look like times, prices and ranges in prose.
- `WheelRimDimension.humpCode` and `offsetMm`. Parses `6Jx15H2`,
  `6.5Jx16 ET51`, the register form `6.00J15 - 44`, `6.50J15` and swapped truck
  sizes such as `11.75x22.5`. A ` - 44` offset needs a width-first size with a
  flange letter, and a size such as `10x20` is not swapped into a 20-inch rim.
- `TypeApprovalScheme` and `EuTypeApprovalNumber.scheme` and
  `nationalVehicleCategory`. Parses small series (`e5*NKS*1234*00`), legacy EEC
  (`E1-74/150-1234`) and Swedish national approvals (`VV-LB-1234-56`).
- `BodyType`: twelve new members (`Caravan`, `Motorcycle`, `RecoveryVehicle`,
  `Forwarder`, `WorkPlatform`, `TractorUnit`, `Flatbed`, `HookLift`,
  `ContainerChassis`, `Tank`, `Closed`, `Other`) and register wording such as
  `Stationsvagn kombivagn`, `Skåp - Kylaggregat` and `Täckt, Taklucka`.
- `SwedishVehicleType`: `Tractor` (`TR`) and `PowerVehicle` (`MRED`), plus the
  aliases `MOPED`, `TGHJUL`, `TGSK`, `TGSNÖ` and `TGV`.
- `OperatingSystemVersion.codename` and `edition`, so `Tahoe 26.3.1`,
  `BigSur 11.7`, `11 Pro` and `10 Enterprise LTSC` parse. The release name must
  match the version (`Sonoma 15` is rejected). The normalized form stays the
  bare version.

### Changed

- New aliases: `TransmissionType` (`/tillsats` forms), `DrivetrainType`
  (`Flerhjulsdrift`), `SuspensionType` (`Blad/Luft`), `FuelType` (`LNG`),
  `SwedishVehicleStatus` (`AVSTÄLD`), `EuroEmissionClass` (bare `1` to `7`),
  `SwedishEcoVehicleClassification` (`2007`, `2013`), `Refrigerant` (`R404`),
  `DisplayPanelType` (`LED`) and `ElectricalPhase` (`1N`, `3N`, `3+N`).
- `EmissionRate` accepts zero, e.g. `0 g/km` for electric vehicles, but not `-0`.
- `Count` accepts a trailing `+ förare`, so `1 st + förare` is 1.
- `Color` and `ClothingSize` parse the first part of a combination such as
  `Svart/Vit`, `Röd och vit` or `XS/34`. For `ClothingSize` the first part must
  be a letter size, so jeans sizes such as `32/34` stay invalid; `format` and
  `normalize` return the first size too.
- `EuEnergyEfficiencyClass` accepts an `OLD:` or `NEW:` scale prefix, and keeps
  the scale in `equals`, `compareTo` and the normalized form (`NEW:B`).
- `Refrigerant` ignores a trailing charge in parentheses, e.g. `R134a (20g)`.
- `ScreenResolution` recognizes `WQXGA+` (3200×1800) by name.
- The default text scanner finds environmental classes, the new tire notations
  and rim offsets, so the mask, redact and replace helpers cover more of the
  same text. See [BREAKING_CHANGES.md](BREAKING_CHANGES.md).
- `TireDimension.equals` compares the normalized size without the load suffix
  and `C`, and `compareTo` starts with `notation`.
- `TireDimension.widthMm` / `aspectRatio` and `EuTypeApprovalNumber.directive` /
  `extension` are nullable, and the masks follow the new notations. See
  [BREAKING_CHANGES.md](BREAKING_CHANGES.md).
- Regexes that used Unicode case folding no longer match the long s (`ſ`) or
  the Kelvin sign as `s` and `k` in `EuTypeApprovalNumber`,
  `OperatingSystemVersion`, `WheelRimDimension` and `Count`, matching .NET.

### Fixed

- `ClothingSize.format` with `fallbackToTrimmedInputWhenInvalid` returned the raw
  input for valid child sizes (`128` instead of `EU 128`).
- `EuTypeApprovalNumber` accepted a long s (`ſ`) in the Swedish national
  category, e.g. `VV-ſB-1234-56`.

## [0.5.0] - 2026-11-11

Tracks `Buildi.Primitives` 0.24.0.

### Changed

- `WatercraftIdentificationNumber` validates the ISO 10087 country code against
  the 249 officially assigned ISO 3166-1 alpha-2 codes instead of the `Country`
  catalog. Assigned codes the catalog lacks, such as `KY` and `VG`, are now
  accepted, with `country` set to `null`. The user-assigned `XK` is now rejected
  with `UnknownCountryCode`. See [BREAKING_CHANGES.md](BREAKING_CHANGES.md).

### Fixed

- `WatercraftIdentificationNumber.format` and `normalize` with
  `fallbackToTrimmedInputWhenInvalid` took quadratic time on long inner
  whitespace runs; trimming is now linear.

### Tests

- `test/person/personal-number-parity-cases.json` is shared with the .NET test
  project, so both ports accept the same personnummer, samordningsnummer and
  person-based organisationsnummer inputs, including `YYYYMMDD-NNNC`.

## [0.4.0] - 2026-11-09

Tracks `Buildi.Primitives` 0.23.0.

### Changed

- `Color` resolves `nameEnglish` / `nameSwedish` for every shade the parser
  produces from a name, so a stored hex formats back to the same name:
  `Color.parse("#4D4D4D").nameSwedish` is `mörkgrå` and `Color.format("#4D4D4D")`
  is `dark grey`. Matching is exact RGB; when a shade equals a base color the
  base name wins (`#FFFFFF` is `vit`, not `ljusvit`). See
  [issue #8](https://github.com/budiauktioner/buildi-primitives/issues/8).
- `#808080` now resolves to the English name `grey` (was `gray`), matching what
  `grå` already produced. Input `gray` still gives `gray`. See
  [BREAKING_CHANGES.md](BREAKING_CHANGES.md).

## [0.3.0] - 2026-10-28

Tracks `Buildi.Primitives` 0.22.0.

### Added

- `WatercraftIdentificationNumber` in the `Vehicle` namespace: the hull
  marking of a small craft (`skrovnummer`), in either the ISO 10087 format
  (CIN/WIN, e.g. `NL-HXAB7A33G506`) or the twelve-character US hull
  identification number (HIN, e.g. `ZZZ00001A020`). Input may be lower case,
  contain whitespace, and omit the hyphen after the ISO country code; any other
  hyphen or punctuation is rejected. `normalize()` returns the number without
  separators, `format()` returns it as marked on the hull. The parsed value
  exposes `scheme`, `countryCode`, `country`, `manufacturerCode`,
  `serialNumber`, `productionMonthCode`, `productionMonth`,
  `productionYearDigit` and `modelYearDigits`. Years stay as the encoded digits
  because the number does not carry the century.
- `WatercraftIdentificationNumber.validate()` reports one issue per invalid
  segment, using four new `ValidationErrorReason` values:
  `InvalidManufacturerCode`, `InvalidSerialNumber`, `InvalidMonthCode` and
  `InvalidYearDigits`.
- `maskWatercraftIdentificationNumber`, which keeps the country and
  manufacturer codes visible, e.g. `NL-HXA*********`.
- `defaultTextScanner` finds watercraft identification numbers, exposed as
  `TextScanResult.watercraftIdentificationNumbers`. A hyphenated ISO number is
  reported with `Medium` confidence; an unseparated one and a US HIN with
  `Low`.
- `VehicleSampleData.WatercraftIdentificationNumber` in `sample-data`, holding
  the ISO 10087 worked example and a US HIN constructed for this library.

### Fixed

- `PhoneNumber.formatted`, `toLocalString()` and `format()` put the hyphen
  after the area code based on the number's length instead of the numbering
  plan, so every mobile number and most landlines were split in the wrong
  place (`0701-74 06 35` instead of `070-174 06 35`, `0846-50 04 56` instead
  of `08-465 004 56`). The area code is now looked up in PTS's numbering plan
  and the subscriber number is grouped by its own length, as Svenska
  skrivregler recommends. Swedish numbers formatted internationally get the
  same split, e.g. `+46 8 465 004 56`. `maskPhoneNumberDetailed` follows the
  new area code, e.g. `070-*** ** 33`. The normalized form is unchanged.
- `ContactSampleData.PhoneNumber.swedishFixedTest` is now `+46846500400`, from the
  PTS-reserved Stockholm range, instead of a number outside it.

## [0.2.1] - 2026-08-07

### Fixed

- The 21 `Measurement` scanners matched on ASCII word boundaries, so a unit
  abbreviation followed by a non-ASCII letter ended the match and produced a
  false positive. In Swedish prose this was common enough to matter:
  `24 månader` scanned as `24 m`, `3 tågresor` as `3 t`, and `123 väger` as
  `123 V`. They now use Unicode-aware boundaries, matching .NET, where `\b`
  is Unicode-aware already. `Vehicle` and `Product` scanners were already
  correct; this closes the same gap in `Measurement`.

## [0.2.0] - 2026-08-07

### Added

- The `Measurement` namespace, available from the new
  `@budiauktioner/buildi-primitives/measurement` subpath: 19 dimensions, 133
  units, five standalone types, plus `TemperatureDelta`. The dimensions are
  `Area`, `DataSize`, `ElectricCharge`, `ElectricCurrent`, `Energy`,
  `FlowRate`, `Frequency`, `Length`, `Luminance`, `LuminousFlux`, `Power`,
  `Pressure`, `RotationalSpeed`, `Speed`, `Temperature`, `Torque`, `Voltage`,
  `Volume` and `Weight`. Each supports parsing from any of its units, exact
  conversion between them, `toNaturalString()` auto-scaling, arithmetic, a
  `mask*` helper, and text scanning through the matching `TextScanResult`
  accessor. The five types with no unit table are `Count`, `Percentage`,
  `SoundLevel`, `Year` and `YearMonth`.
- Internal foundation for the rest of the namespace: exact base-10 arithmetic
  matching .NET `System.Decimal`, the measurement string splitter, and the
  shared unit-index and quantity base classes.
- The `Vehicle` namespace, available from the new
  `@budiauktioner/buildi-primitives/vehicle` subpath. All 29 types: the lookup
  types `FuelType`, `BodyType`, `TransmissionType`, `DrivetrainType`,
  `SuspensionType`, `TireType`, `TrackType`, `EuroEmissionClass`,
  `FuelConsumptionNorm`, `BoatHullMaterial`, `BoatCeDesignCategory`,
  `SwedishVehicleType`, `SwedishVehicleStatus`, `SwedishEcoVehicleClassification`
  and `SwedishDrivingLicenseCategory`; the measurements `EngineDisplacement`,
  `EnginePower`, `OdometerReading`, `OperatingHours`, `FuelConsumption`,
  `EnergyConsumption` and `EmissionRate`; and the identifiers and dimensions
  `VehicleIdentificationNumber`, `SwedishVehicleRegistrationNumber`,
  `TireDimension`, `WheelRimDimension`, `BoltPattern`, `EuTypeApprovalNumber`
  and `EuVehicleCategory`.
- Thirteen new `TextScanResult` accessors for the vehicle types the .NET
  `TextScanner` runs, including `vehicleRegistrationNumbers`,
  `vehicleIdentificationNumbers`, `tireDimensions` and `enginePowers`.
- The `Product` namespace, available from the new
  `@budiauktioner/buildi-primitives/product` subpath, which completes the port
  of all thirteen .NET namespaces. All 36 types: the lookup types
  `AspectRatio`, `BatteryChemistry`, `ClothingFit`, `ClothingGender`,
  `ClothingSeason`, `DisplayPanelType`, `ElectricalPhase`,
  `EuEnergyEfficiencyClass`, `PowerSource`, `Refrigerant` and
  `StorageMediaType`; the capacities `StorageCapacity`, `RamCapacity`,
  `ProcessorSpeed` and `BatteryCapacity`; the GTIN family `Gtin`, `Gtin8`,
  `Gtin12`, `Gtin13` and `Gtin14`; the sizes `ClothingSize`,
  `AdultClothingSize`, `ChildClothingSize`, `ShoeSize`, `AdultShoeSize` and
  `ChildShoeSize`; and `Color`, `CameraResolution`, `ScreenResolution`,
  `ScreenSize`, `IpRating`, `HsCode`, `GoogleProductCategory`,
  `OperatingSystemInfo`, `OperatingSystemName` and `OperatingSystemVersion`.
- Ten new `TextScanResult` accessors for the product types the .NET
  `TextScanner` runs: `gtin8s`, `gtin12s`, `gtin13s`, `gtin14s`, `ipRatings`,
  `electricalPhases`, `refrigerants`, `colors`, `screenResolutions` and
  `screenSizes`.

### Changed

- Version 0.2.0 expands `defaultTextScanner` with the Measurement, Vehicle, and
  Product scanners. Existing callers that need the 0.1.x scan scope can migrate
  by passing `excludeCategories` for `TextCandidateCategory.Measurement`,
  `.Vehicle`, and `.Product`; callers that want an explicit allowlist can use
  `includeCategories` instead.

## [0.1.1] - 2026-08-07

First release published from CI through npm trusted publishing, so this is
also the first version carrying a provenance attestation. No API changes.

### Changed

- `publishConfig` no longer forces `provenance`. It applies to every publish
  including local ones, where npm has no CI provider to attest against and
  fails outright. The release workflow requests provenance explicitly.
- `repository.url`, `homepage` and `bugs.url` now spell the GitHub owner in
  lowercase. npm compares `repository.url` against the provenance statement
  case-sensitively and rejects the publish on a mismatch.

## [0.1.0] - 2026-08-07

First public release.

### Added

- Initial TypeScript port scaffolding.
- Public types for the Organization, Banking, Person, Geography, Finance,
  Contact, Web, Property, Validation, and TextScanning namespaces.
- Subpath exports per namespace for tree-shaking.
- Local SwedishPersonalIdentityNumber implementation (no ActiveLogin dependency).
- `TextScanResult` typed accessors for all 24 scannable types.
- `Country.usesEuro`, `currencyCode`, `currency`, `currencies`,
  `primaryLanguage`, `officialLanguages`, `latitude`, `longitude`, `value`, and
  `formatted`.
- `Address.asCountryAddress()`, `Address.toDomesticMultilineString()`,
  `Address.supportedCountryAddressTypes`, and `SwedishAddress.countryZipCode`.
- `Currency.nativeName` / `toNativeString()` and `Url.toUrl()` / `Url.fromUrl()`.
- `maskSwedishOrganizationName` and `maskPersonAge`.
- 28 further `PhoneCallingCode` named constants, for 35 in total.
- `PhoneNumberTestData` covering all 495 PTS-reserved test phone numbers.
- `TextDirection`, `WritingScript`, and `SwedishOrganizationTypeHintResult` are
  now exported from their namespace barrels.
- [PARITY.md](PARITY.md) and a parity guard test covering the .NET public surface.

### Changed

- `Country.isEuropeanUnion` and `Country.isNordic` renamed to
  `isInEuropeanUnion` and `isInNordics`. See [BREAKING_CHANGES.md](BREAKING_CHANGES.md).
- Scannable types now import the `text-scanning` leaf modules instead of its
  barrel, removing an import cycle between the two.
- `registerDefaultTextScanners` is now exported from the `text-scanning`
  namespace.
- `sideEffects` lists the four entries that register defaults at import time
  instead of claiming `false` for the whole package. Every other entry stays
  tree-shakeable, so subpath imports are unaffected.

### Fixed

- Importing `@budiauktioner/buildi-primitives/text-scanning` on its own left
  `defaultTextScanner` empty, so scans silently returned no candidates. The
  registration ran only from the package root. It now runs when the
  `text-scanning` entry itself is imported.
