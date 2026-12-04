import { describe, expect, test } from "bun:test";
import {
  contrastRatio,
  darken,
  hexToRgb,
  isDarkColor,
  isValidHex,
  lighten,
  luminance,
  mix,
  normalizeHex,
  readableInk,
  rgbToHex,
  rgba,
  rgbTriplet
} from "../src/engine/color.ts";

describe("normalizeHex", () => {
  test("expands shorthand and lowercases", () => {
    expect(normalizeHex("#ABC")).toBe("#aabbcc");
    expect(normalizeHex("abc")).toBe("#aabbcc");
  });

  test("drops the alpha channel", () => {
    expect(normalizeHex("#11223380")).toBe("#112233");
  });

  test("falls back for invalid input", () => {
    expect(normalizeHex("red")).toBe("#121212");
    expect(normalizeHex("red", "#000000")).toBe("#000000");
    expect(normalizeHex(null)).toBe("#121212");
    expect(normalizeHex("#12345")).toBe("#121212");
  });

  test("isValidHex accepts 3, 6 and 8 digit values only", () => {
    expect(isValidHex("#abc")).toBe(true);
    expect(isValidHex("abcdef")).toBe(true);
    expect(isValidHex("#abcdef12")).toBe(true);
    expect(isValidHex("#ab")).toBe(false);
    expect(isValidHex("not-a-color")).toBe(false);
    expect(isValidHex(42)).toBe(false);
  });
});

describe("conversions", () => {
  test("hexToRgb and rgbToHex round-trip", () => {
    expect(hexToRgb("#1ed760")).toEqual({ r: 30, g: 215, b: 96 });
    expect(rgbToHex({ r: 30, g: 215, b: 96 })).toBe("#1ed760");
    expect(rgbToHex({ r: -5, g: 300, b: 12.6 })).toBe("#00ff0d");
  });

  test("rgba and rgbTriplet", () => {
    expect(rgba("#ff0000", 0.5)).toBe("rgba(255, 0, 0, 0.5)");
    expect(rgba("#ff0000", 2)).toBe("rgba(255, 0, 0, 1)");
    expect(rgbTriplet("#1ed760")).toBe("30, 215, 96");
  });

  test("mix clamps the weight", () => {
    expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(mix("#000000", "#ffffff", -1)).toBe("#000000");
    expect(mix("#000000", "#ffffff", 4)).toBe("#ffffff");
  });

  test("lighten and darken move toward the extremes", () => {
    expect(luminance(lighten("#808080", 0.5))).toBeGreaterThan(luminance("#808080"));
    expect(luminance(darken("#808080", 0.5))).toBeLessThan(luminance("#808080"));
  });
});

describe("contrast", () => {
  test("black on white is the maximum ratio", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
  });

  test("readableInk picks the stronger foreground", () => {
    expect(readableInk("#000000")).toBe("#ffffff");
    expect(readableInk("#ffffff")).toBe("#000000");
    expect(readableInk("#f5f5f5")).toBe("#000000");
  });

  test("isDarkColor uses perceived luminance, not the hex value", () => {
    expect(isDarkColor("#000000")).toBe(true);
    expect(isDarkColor("#0b1220")).toBe(true);
    expect(isDarkColor("#ffffff")).toBe(false);
    expect(isDarkColor("#f4f6f9")).toBe(false);
    expect(isDarkColor("#00ff00")).toBe(false);
  });
});
