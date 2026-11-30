# Breaking changes

Backwards-incompatible changes between versions of `@budiauktioner/buildi-primitives`.
Newest version on top. Non-breaking additions belong in [CHANGELOG.md](CHANGELOG.md),
not here.

## Conventions

- One `## Breaking changes <previous-version> - <new-version>` heading per release
  that contains breaking changes (e.g. `## Breaking changes 0.1.0 - 0.2.0`). The
  range makes it explicit which upgrade hop the entries apply to.
- One `### <short title>` heading per breaking change inside that version. Use as
  many sub-sections per change as you need: **What changed**, **Why**,
  **Migration**, **Examples**, etc.
- Order versions from newest to oldest.

## Breaking changes 0.6.0 - 0.7.0

What is new in this version is listed in [CHANGELOG.md](CHANGELOG.md#070---2026-11-30).

### `FuelType` reads `Gas` as natural gas

**Area:** `@budiauktioner/buildi-primitives/vehicle`

**What changed**

`FuelType.parse("Gas")` returns `FuelType.NaturalGas` (`CNG`). Before, it returned
`FuelType.Petrol`, which followed the US meaning of "gas" but not how Swedish sources
use the word.

**Migration**

Write `Bensin`, `Petrol` or `BE` for petrol. Data stored as `BE` after parsing `Gas`
should be checked and corrected to `CNG`.

### `Color` rejects colour combinations

**Area:** `@budiauktioner/buildi-primitives/product`

**What changed**

`Color.tryParse` returns `null` for combinations such as `Svart/Vit`, `Röd och vit` or
`#000000/#FFFFFF`. In 0.6.0 it returned the first colour. The new `ColorCombination`
type keeps every colour.

**Migration**

Use `ColorCombination` where values may hold more than one colour, and `primary` when
only the first colour is needed:

```ts
const combination = ColorCombination.tryParse(input);
const color = combination?.primary ?? Color.tryParse(input);
```

### `Color.format` and `toString` follow the UI culture, and more colours are named

**Area:** `@budiauktioner/buildi-primitives/product`

**What changed**

- `Color.toString()` and `Color.format()` return the Swedish name (`röd`, `mörkgrå`)
  when `PrimitivesDefaults.uiCulture` is Swedish, and the English name otherwise.
  Before, they always returned the English name. `normalize()` still returns the hex
  code.
- The new named colours `pearl white` (`#EAE6CA`), `anthracite` (`#293133`), `graphite`
  (`#474A51`), `champagne` (`#F7E7CE`) and `bronze` (`#CD7F32`) mean that these hex
  codes now format as names instead of as hex, and `nameEnglish` / `nameSwedish` are
  set for them.

**Migration**

Set `PrimitivesDefaults.uiCulture` to an English culture, or read `nameEnglish`, when an
English name is needed regardless of culture. Use `normalize()` or `hex` for a stable,
culture-independent value.

### `WheelRimDimension.widthInches` is nullable

**Area:** `@budiauktioner/buildi-primitives/vehicle`

**What changed**

A rim diameter written on its own (`R17`, `17"`, `17 tum`) parses, with `widthInches`
set to `null`. `widthInches` is now `number | null`. Such a value normalizes to `R17`,
displays as `17"`, masks as `R**` and sorts before sizes with a width.

**Migration**

Code that reads `widthInches` must handle `null`:

```ts
const width = rim.widthInches ?? 0;
```

### `MOPED` and `EU-moped` map to different vehicle types

**Area:** `@budiauktioner/buildi-primitives/vehicle`

**What changed**

- The register code `MOPED` (and `Moped`) maps to the new `SwedishVehicleType.Moped`,
  which does not claim a class. Before, it mapped to `MopedClassI`.
- `EU-moped` and `EU moped` map to `MopedClassI`, because an EU moped is a class I
  moped. Before, they mapped to `MopedClassII`.
- `MopedClassII.localizedName` is `Moped klass II` instead of `EU-moped`.
- `SwedishVehicleType.all` has two more members (`TerrainTrailer` and `Moped`).

**Migration**

Treat `SwedishVehicleType.Moped` as "moped, class unknown". Stored `MR` codes that came
from `MOPED` input are better re-parsed from the source value. `EU-M` is still
`MopedClassII`.

### `Twincharger` is no longer a drivetrain

**Area:** `@budiauktioner/buildi-primitives/vehicle`

**What changed**

`DrivetrainType.tryParse("Twincharger")` returns `null`. In 0.6.0 it returned
`AllWheelDrive`. Twincharger is a Volkswagen engine type, not a drivetrain.

**Migration**

None, unless input relied on this alias. Read the drivetrain from another field.

### `TireDimension` text scanning matches more of the text

**Area:** `@budiauktioner/buildi-primitives/vehicle`, `@budiauktioner/buildi-primitives/text-scanning`

**What changed**

`TireDimension` parses `ZR` sizes (`245/40ZR18`), the `P` and `LT` prefixes and
trailing markings (`XL`, `RF`, `M+S`, `3PMSF`). The normalized and formatted forms of
sizes that parsed in 0.6.0 are unchanged, but `findCandidatesInText` and `TextScanner`
now return:

- longer candidates that include the markings (`205/55R16 91V XL` instead of
  `205/55R16 91V`) and the prefix (`LT265/70R17` instead of `265/70R17`);
- new candidates for `ZR` sizes, which were not found before.

`maskAll`, `redactAll` and `replaceAll` therefore cover the markings and prefixes too.

**Migration**

Code that relies on candidate `startIndex`, `length` or `normalizedForm` should expect
the longer spans. Use `TireDimension.equals`, which ignores the markings, the `Z` in
`ZR` and the `P`/`LT` prefixes, to compare sizes.

## Breaking changes 0.5.0 - 0.6.0

What is new in this version is listed in [CHANGELOG.md](CHANGELOG.md#060---2026-11-30).

### `TireDimension.widthMm` and `aspectRatio` are nullable

**Area:** `@budiauktioner/buildi-primitives/vehicle`

**What changed**

`TireDimension` also parses the non-metric notations used in the Swedish vehicle
register, reported by the new `notation` property (`TireSizeNotation`):

- `widthMm` is now `number | null`. It is `null` for inch (`11.00-28`, `12R22.5`)
  and flotation (`25x8-12`) sizes, which expose `widthInches` instead.
- `aspectRatio` is now `number | null`. It is `null` for sizes without an aspect
  ratio (`155R13`) and for inch sizes.
- `equals` compares the normalized size without the load suffix and the
  commercial `C`, so two tires are equal exactly when their size is written the
  same way (`11.0-28` and `11.00-28` differ, as do `8.5-14` and `8.5D14`).
  Metric sizes compare as before, except that `205/55R16C` now equals `205/55R16`.
- `compareTo` orders by `notation` first, then `widthMm`, `widthInches` and
  `overallDiameterInches`.
- `maskTireDimension` masks every digit of the size, so the masked length follows
  the input (`11.00-28` masks to five stars, a hyphen and two stars).

**Why**

Mirrors `Buildi.Primitives` 0.25.0 (issue #13): register and catalogue data use
these notations for older, agricultural, ATV and motorcycle tires.

**Migration**

Code that reads `widthMm` or `aspectRatio` must handle `null`. Check `notation`
when only metric sizes are expected.

```ts
if (tire.notation === TireSizeNotation.Metric) {
  const width = tire.widthMm!;
  const aspect = tire.aspectRatio!;
}
```

### `EuTypeApprovalNumber.directive` and `extension` are nullable

**Area:** `@budiauktioner/buildi-primitives/vehicle`

**What changed**

`EuTypeApprovalNumber` also parses legacy EEC approvals (`e1-74/150-1234`) and
Swedish national approvals (`VV-LB-1234-56`), reported by the new `scheme`
property (`TypeApprovalScheme`):

- `directive` is now `string | null`. It is `null` for Swedish national approvals.
- `extension` is now `string | null`. It is `null` for legacy EEC approvals.
- `maskEuTypeApprovalNumber` returns `VV-LB-` followed by seven stars for Swedish
  national approvals.

**Why**

Mirrors `Buildi.Primitives` 0.25.0 (issue #13).

**Migration**

Code that reads `directive` or `extension` must handle `null`. Check `scheme`
when only EU whole-vehicle approvals (`TypeApprovalScheme.EuWholeVehicle`) are
expected.

### `EuTypeApprovalNumber` no longer case-folds the long s or Kelvin sign

**Area:** `@budiauktioner/buildi-primitives/vehicle`

**What changed**

The Swedish national category used to be matched with Unicode case folding, so
`VV-ſB-1234-56` (long s) parsed. Only ASCII letters are accepted now, matching
`Buildi.Primitives` 0.25.0, which also restricts approval digits to `0`–`9`.

**Migration**

None for real approval numbers.

### `EuEnergyEfficiencyClass` keeps the label scale in equality, ordering and normalized form

**Area:** `@budiauktioner/buildi-primitives/product`

**What changed**

- `equals` compares `scale` as well as `numericRank`. Before, the rescaled `NewA`
  was equal to the pre-2021 `APlusPlusPlus` because both have rank 0.
- `compareTo` orders the pre-2021 scale before the rescaled scale, then by rank.
- `toNormalizedString()` and `normalize` return `NEW:B` for rescaled values, so
  `parse(normalize(x))` gives the same scale back. `toString()`, `format` and
  `label` still return the bare label (`B`). Pre-2021 values are unchanged.

**Migration**

Compare `numericRank` directly if you relied on rank-only equality between the
two scales. Store `toNormalizedString()` rather than `label` when the scale
matters.

```ts
EuEnergyEfficiencyClass.NewA.equals(EuEnergyEfficiencyClass.APlusPlusPlus); // was true, now false
EuEnergyEfficiencyClass.NewB.toNormalizedString(); // was "B", now "NEW:B"
```

### `ClothingSize.format` with fallback formats valid child sizes

**Area:** `@budiauktioner/buildi-primitives/product`

**What changed**

`ClothingSize.format(input, { fallbackToTrimmedInputWhenInvalid: true })` returned
the trimmed input for every valid child size, e.g. `128` instead of `EU 128`,
because the adult formatter's fallback answered first. It now returns the same
value as without the fallback, and only falls back for invalid input.

**Migration**

None, unless you depended on getting the raw child size back; use the input
directly in that case.

### The default text scanner finds more in the same text

**Area:** `@budiauktioner/buildi-primitives/text-scanning`

**What changed**

`defaultTextScanner.scan` reports candidates it did not find in 0.5.0, so
`TextScanResult.all` and the mask, redact and replace helpers cover more of the
same text:

- Environmental classes written with the `Miljöklass` label, e.g.
  `Miljöklass 2005PM`, reported as `SwedishEnvironmentalClass`. The whole span,
  label included, is replaced by the masked code.
- Tire sizes without an aspect ratio and flotation sizes, e.g. `155R13` and
  `31x10.50R15`.
- Rim offsets, so `15x6J ET44` is one candidate instead of `15x6J` followed by
  plain text.

**Migration**

None if you scan to find or hide data. If you compare scan output against stored
results, regenerate them. Pass `excludeCategories` with
`TextCandidateCategory.Vehicle` to skip vehicle types entirely.

```ts
const result = defaultTextScanner.scan("Miljöklass 2005PM, däck 155R13");
// 0.5.0: no candidates
// 0.6.0: SwedishEnvironmentalClass "Miljöklass 2005PM", TireDimension "155R13"
```

## Breaking changes 0.4.0 - 0.5.0

### `WatercraftIdentificationNumber` rejects the user-assigned country code `XK`

**Area:** `@budiauktioner/buildi-primitives/vehicle`

**What changed**

The country code of an ISO 10087 number is checked against the 249 officially
assigned ISO 3166-1 alpha-2 codes rather than the `Country` catalog.

- `XK-HXAB7A33G506` is now invalid (`UnknownCountryCode`). `XK` is user-assigned,
  not an ISO code, even though the `Country` catalog lists it for Kosovo.
- Assigned codes missing from the catalog, such as `KY-HXAB7A33G506`, are now
  valid. For these, `country` is `null` even though `countryCode` is set.

**Why**

ISO 10087 requires an ISO 3166-1 alpha-2 code, and the `Country` catalog is
neither complete nor limited to assigned codes. Mirrors `Buildi.Primitives` 0.24.0.

**Migration**

Code that reads `win.country` for an ISO number should handle `null` and fall
back to `win.countryCode`. Stored `XK` numbers no longer parse.

## Breaking changes 0.3.0 - 0.4.0

### `Color` resolves shade names from RGB and spells grey as `grey`

**Area:** `@budiauktioner/buildi-primitives/product`

**What changed**

- `Color.tryParse` of a hex, `rgb()` or `hsl()` value that exactly matches a
  shade the parser itself produces (`ljus`/`mörk`/`blek` × a named color) now
  sets `nameEnglish` / `nameSwedish` to the shade name. Previously these were
  `null`. `format` and `toString` therefore return the name instead of the hex,
  e.g. `Color.format("#4D4D4D")` is now `"dark grey"` (was `"#4D4D4D"`).
- `#808080` (and its `rgb()` / `hsl()` equivalents) now resolves to
  `nameEnglish = "grey"` (was `"gray"`), matching what `grå` already produced.
  Input `gray` still gives `"gray"`.
- `normalize` / `toNormalizedString` (the hex) are unchanged.

**Why**

Consumers that store the canonical hex and format it later lost the name for
every shade, and the English name of grey depended on the input form. Mirrors
`Buildi.Primitives` 0.23.0. See
[issue #8](https://github.com/budiauktioner/buildi-primitives/issues/8).

**Migration**

- Code that relied on `format` / `toString` returning the hex for shade colors
  should use `normalize`, `toNormalizedString` or `hex` instead.
- Code comparing `nameEnglish` with `"gray"` for hex input should compare with
  `"grey"`, or compare `hex` instead.

**Examples**

```ts
Color.format("#4D4D4D"); // was "#4D4D4D", now "dark grey"
Color.parse("#4D4D4D").nameSwedish; // was null, now "mörkgrå"
Color.format("#808080"); // was "gray", now "grey"
Color.normalize("#4D4D4D"); // unchanged: "#4D4D4D"
```

## Breaking changes 0.1.1 - 0.2.0

### `Country` membership flags renamed to match the .NET port

**Area:** `@budiauktioner/buildi-primitives/geography`

**What changed**

Two `Country` getters were renamed so that all five regional membership flags
follow the same naming as `Buildi.Primitives`:

| Before            | After               |
| ----------------- | ------------------- |
| `isEuropeanUnion` | `isInEuropeanUnion` |
| `isNordic`        | `isInNordics`       |

`isInEea`, `isInSchengen`, and `isInSepa` are unchanged.

**Why**

The two renamed getters were the only members of the group that diverged from
the .NET names, which made the set inconsistent both with the behavioural spec
and internally.

**Migration**

Rename the call sites. The semantics are identical.

```ts
// Before
if (country.isEuropeanUnion && country.isNordic) { ... }

// After
if (country.isInEuropeanUnion && country.isInNordics) { ... }
```

### `ScreenResolution.totalPixels` now returns `bigint`

**Area:** `@budiauktioner/buildi-primitives/product`

**What changed**

`ScreenResolution.totalPixels` changed from `number` to `bigint`.

**Why**

The exact width-by-height product can exceed JavaScript's safe integer range.
Using `bigint` preserves the full .NET `Int64` value and keeps resolution
comparisons exact.

**Migration**

Use bigint literals and bigint arithmetic when comparing or calculating with
`totalPixels`. Convert explicitly only when a downstream API requires a
`number` and precision loss is acceptable.

```ts
// Before
const isLarge = resolution.totalPixels > 8_000_000;
const doubled = resolution.totalPixels * 2;

// After
const isLarge = resolution.totalPixels > 8_000_000n;
const doubled = resolution.totalPixels * 2n;
```
