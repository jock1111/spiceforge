import { describe, expect, test } from "bun:test";
import { resolveTheme } from "../src/engine/apply.ts";
import { createDefaultSettings } from "../src/engine/defaults.ts";
import { PRESETS, themeFromPreset } from "../src/engine/presets.ts";

describe("resolveTheme", () => {
  test("swaps a paired preset when the system theme changes", () => {
    const settings = createDefaultSettings();
    settings.autoSystemTheme = true;
    const preset = PRESETS[0]!;
    const dark = themeFromPreset(preset);
    settings.activeTheme = dark;

    const light = resolveTheme(settings, false);
    expect(preset.systemPair).toBeTruthy();
    expect(light.presetId).toBe(preset.systemPair!);
    expect(light.mood).toBe("light");
    expect(light.colors.main).not.toBe(dark.colors.main);
  });

  test("keeps an edited preset palette when following the system theme", () => {
    const settings = createDefaultSettings();
    settings.autoSystemTheme = true;
    const frost = PRESETS.find((preset) => preset.id === "frost")!;
    const edited = themeFromPreset(frost);
    edited.colors = { ...edited.colors, button: "#123456" };
    settings.activeTheme = edited;

    const resolved = resolveTheme(settings, true);
    expect(resolved.presetId).toBe("frost");
    expect(resolved.colors.button).toBe("#123456");
  });

  test("keeps a custom palette instead of substituting an unrelated preset", () => {
    const settings = createDefaultSettings();
    settings.autoSystemTheme = true;
    const custom = themeFromPreset(PRESETS[0]!);
    custom.presetId = "custom";
    custom.colors = { ...custom.colors, button: "#123456" };
    settings.activeTheme = custom;

    const resolved = resolveTheme(settings, false);
    expect(resolved.presetId).toBe("custom");
    expect(resolved.colors.button).toBe("#123456");
  });

  test("does nothing while follow-system is off", () => {
    const settings = createDefaultSettings();
    settings.autoSystemTheme = false;
    const theme = themeFromPreset(PRESETS[0]!);
    settings.activeTheme = theme;
    expect(resolveTheme(settings, false)).toBe(theme);
  });
});
