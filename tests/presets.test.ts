import { describe, expect, test } from "bun:test";
import { contrastRatio, isDarkColor, isValidHex } from "../src/engine/color.ts";
import {
  cloneTheme,
  DEFAULT_THEME_ID,
  getPreset,
  PRESETS,
  themeFromPreset
} from "../src/engine/presets.ts";
import type { ThemeColors } from "../src/engine/types.ts";

describe("presets", () => {
  test("ships ten complete presets", () => {
    expect(PRESETS.length).toBe(10);
    expect(new Set(PRESETS.map((preset) => preset.id)).size).toBe(10);
    expect(new Set(PRESETS.map((preset) => preset.name)).size).toBe(10);
  });

  test("the default id exists", () => {
    expect(PRESETS.some((preset) => preset.id === DEFAULT_THEME_ID)).toBe(true);
    expect(getPreset(DEFAULT_THEME_ID).id).toBe(DEFAULT_THEME_ID);
  });

  test("unknown ids fall back to the first preset", () => {
    expect(getPreset("does-not-exist").id).toBe(PRESETS[0]!.id);
  });

  test("light and dark moods are paired both ways", () => {
    for (const preset of PRESETS) {
      expect(preset.systemPair).toBeTruthy();
      const pair = PRESETS.find((candidate) => candidate.id === preset.systemPair);
      expect(pair).toBeDefined();
      expect(pair!.systemPair).toBe(preset.id);
      expect(pair!.mood).not.toBe(preset.mood);
    }
  });

  test("declared mood matches the background luminance", () => {
    for (const preset of PRESETS) {
      const actual = isDarkColor(preset.colors.main) ? "dark" : "light";
      expect(`${preset.id}:${actual}`).toBe(`${preset.id}:${preset.mood}`);
    }
  });

  test("every colour is a valid six-digit hex", () => {
    for (const preset of PRESETS) {
      for (const [key, value] of Object.entries(preset.colors)) {
        expect(`${preset.id}.${key}:${isValidHex(value)}`).toBe(`${preset.id}.${key}:true`);
      }
      for (const key of ["color", "from", "to"] as const) {
        expect(isValidHex(preset.style.background[key])).toBe(true);
      }
    }
  });

  test("body text meets WCAG AA on every background", () => {
    for (const preset of PRESETS) {
      const ratio = contrastRatio(preset.colors.text, preset.colors.main);
      expect(`${preset.id}:${ratio >= 4.5}`).toBe(`${preset.id}:true`);
      const muted = contrastRatio(preset.colors.subtext, preset.colors.main);
      expect(`${preset.id}:muted:${muted >= 3}`).toBe(`${preset.id}:muted:true`);
    }
  });

  test("accent remains visible against the background", () => {
    for (const preset of PRESETS) {
      const ratio = contrastRatio(preset.colors.button, preset.colors.main);
      expect(`${preset.id}:${ratio >= 3}`).toBe(`${preset.id}:true`);
    }
  });

  test("style values stay inside the sanitiser's ranges", () => {
    for (const preset of PRESETS) {
      expect(preset.style.radius).toBeGreaterThanOrEqual(0);
      expect(preset.style.radius).toBeLessThanOrEqual(30);
      expect(preset.style.transparency).toBeGreaterThanOrEqual(0);
      expect(preset.style.transparency).toBeLessThanOrEqual(90);
      expect(preset.style.blur).toBeGreaterThanOrEqual(0);
      expect(preset.style.blur).toBeLessThanOrEqual(40);
      expect(preset.style.background.angle).toBeGreaterThanOrEqual(0);
      expect(preset.style.background.angle).toBeLessThanOrEqual(360);
    }
  });
});

describe("theme cloning", () => {
  test("themeFromPreset deep-copies nested objects", () => {
    const preset = PRESETS[0]!;
    const theme = themeFromPreset(preset);
    theme.colors.main = "#ff0000";
    theme.style.background.from = "#ff0000";
    theme.style.sidebar.width = 999;
    expect(preset.colors.main).not.toBe("#ff0000");
    expect(preset.style.background.from).not.toBe("#ff0000");
    expect(preset.style.sidebar.width).not.toBe(999);
  });

  test("cloneTheme keeps values and detaches references", () => {
    const theme = themeFromPreset(PRESETS[2]!);
    const clone = cloneTheme(theme);
    expect(clone.colors).toEqual(theme.colors);
    clone.colors.text = "#ff0000";
    clone.style.background.to = "#ff0000";
    expect(theme.colors.text).not.toBe("#ff0000");
    expect(theme.style.background.to).not.toBe("#ff0000");
  });

  test("presets cover every colour token", () => {
    const keys = Object.keys(PRESETS[0]!.colors) as (keyof ThemeColors)[];
    expect(keys.length).toBe(18);
    for (const preset of PRESETS) {
      expect(Object.keys(preset.colors).sort()).toEqual([...keys].sort());
    }
  });
});
