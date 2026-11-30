import { sanitizeInput } from "../internal/input-sanitization.js";
import type { PrimitiveTypeInfo } from "../primitive-type-info.js";
import { Color } from "./color.js";

/** Options shared by the string-in, string-out helpers. */
export interface ColorCombinationFormatOptions {
  /** Return the trimmed original input instead of `null` when the input is invalid. */
  fallbackToTrimmedInputWhenInvalid?: boolean;
}

const SEPARATOR = /[\s\u0085]*[/,&+][\s\u0085]*|[\s\u0085]+(?:och|and)[\s\u0085]+/i;

/**
 * One or more colors given together (`färgkombination`), e.g. `Svart/Vit`, `Svart och vit`,
 * `Svart-vit` or a single `Röd`, keeping every color instead of only the first.
 *
 * The parts are separated by `/`, `,`, `&`, `+`, `och` or `and`, or by a hyphen between two color
 * names (`Svart-vit`). A hyphen that belongs to a single color, such as `mörk-grå`, is kept. Every
 * part must be a valid {@link Color}, so `Svart/Okänd` is rejected.
 *
 * Sources:
 * - https://www.w3.org/TR/css-color-4/#named-colors
 */
export class ColorCombination {
  static readonly typeInfo: PrimitiveTypeInfo = Object.freeze({
    englishName: "Color Combination",
    localizedName: "Färgkombination",
    emoji: "🎨",
    sources: Object.freeze(["https://www.w3.org/TR/css-color-4/#named-colors"]),
  });

  /** The colors in the order given, e.g. black then white for `Svart/Vit`. */
  readonly colors: readonly Color[];

  private constructor(colors: readonly Color[]) {
    this.colors = Object.freeze([...colors]);
  }

  /** The first color, e.g. black for `Svart/Vit`. */
  get primary(): Color {
    return this.colors[0]!;
  }

  /** `true` when more than one color was given. */
  get isCombination(): boolean {
    return this.colors.length > 1;
  }

  static tryParse(input: string | null | undefined): ColorCombination | null {
    if (input == null || input.trim().length === 0) return null;

    const text = sanitizeInput(input).trim();
    const colors: Color[] = [];
    for (const part of text.split(SEPARATOR)) {
      if (part.length === 0) return null;
      const color = Color.tryParse(part);
      if (color !== null) {
        colors.push(color);
        continue;
      }
      for (const piece of part.split("-")) {
        const pieceColor = Color.tryParse(piece.trim());
        if (pieceColor === null) return null;
        colors.push(pieceColor);
      }
    }

    return colors.length === 0 ? null : new ColorCombination(colors);
  }

  static parse(input: string): ColorCombination {
    const result = ColorCombination.tryParse(input);
    if (result === null) throw new Error("Invalid color combination.");
    return result;
  }

  static isValid(input: string | null | undefined): boolean {
    return ColorCombination.tryParse(input) !== null;
  }

  /**
   * Returns the color names in the current UI language joined by `/`, e.g. `black/white` or
   * `svart/vit` under a Swedish `PrimitivesDefaults.uiCulture`.
   */
  static format(
    input: string | null | undefined,
    options?: ColorCombinationFormatOptions,
  ): string | null {
    const c = ColorCombination.tryParse(input);
    if (c !== null) return c.toString();
    return fallback(input, options);
  }

  /** Returns the colors as uppercase hex joined by `/`, e.g. `#000000/#FFFFFF`. */
  static normalize(
    input: string | null | undefined,
    options?: ColorCombinationFormatOptions,
  ): string | null {
    const c = ColorCombination.tryParse(input);
    if (c !== null) return c.toNormalizedString();
    return fallback(input, options);
  }

  static isNormalized(input: string | null | undefined): boolean {
    return input != null && ColorCombination.normalize(input) === input;
  }

  /** Returns the colors as uppercase hex joined by `/`, e.g. `#000000/#FFFFFF`. */
  toNormalizedString(): string {
    return this.colors.map((c) => c.hex).join("/");
  }

  /** Returns the color names in the current UI language joined by `/`, e.g. `black/white`. */
  toString(): string {
    return this.colors.map((c) => c.toString()).join("/");
  }

  equals(other: ColorCombination | null | undefined): boolean {
    return (
      other != null &&
      this.colors.length === other.colors.length &&
      this.colors.every((c, i) => c.equals(other.colors[i]))
    );
  }

  /** Orders by the normalized hex form, e.g. `#000000/#FFFFFF` before `#FF0000`. */
  compareTo(other: ColorCombination | null | undefined): number {
    if (other == null) return 1;
    const a = this.toNormalizedString();
    const b = other.toNormalizedString();
    return a < b ? -1 : a > b ? 1 : 0;
  }
}

function fallback(
  input: string | null | undefined,
  options?: ColorCombinationFormatOptions,
): string | null {
  if (!options?.fallbackToTrimmedInputWhenInvalid || input == null) return null;
  const trimmed = input.trim();
  return trimmed.length > 0 ? trimmed : null;
}
