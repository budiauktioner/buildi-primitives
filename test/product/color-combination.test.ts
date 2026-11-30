import { afterEach, describe, expect, it } from "vitest";
import {
  Color,
  ColorCombination,
  ColorFinish,
  maskColorCombination,
} from "../../src/product/index.js";
import { PrimitivesDefaults } from "../../src/primitives-defaults.js";

afterEach(() => {
  PrimitivesDefaults.reset();
});

describe("Color finish and culture", () => {
  it("keeps the finish and follows the display language", () => {
    const color = Color.parse("Svart metallic");
    expect(color.finish).toBe(ColorFinish.Metallic);
    PrimitivesDefaults.uiCulture = "sv-SE";
    expect(String(color)).toBe("svart metallic");
    PrimitivesDefaults.uiCulture = "en-US";
    expect(String(color)).toBe("black metallic");
  });

  it("rejects combinations", () => {
    expect(Color.isValid("svart/vit")).toBe(false);
  });
});

describe("ColorCombination", () => {
  it("splits on slashes, commas and words", () => {
    const combo = ColorCombination.parse("Svart och vit");
    expect(combo.isCombination).toBe(true);
    expect(combo.primary.equals(Color.parse("svart"))).toBe(true);
    expect(combo.equals(ColorCombination.parse("black/white"))).toBe(true);
    expect(combo.equals(ColorCombination.parse("white/black"))).toBe(false);
    expect(combo.compareTo(null)).toBe(1);
    expect(maskColorCombination(combo)).toMatch(/^#\*{6}\/#\*{6}$/u);
  });
});
