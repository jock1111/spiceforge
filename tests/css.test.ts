import { describe, expect, test } from "bun:test";
import { DEFAULT_MODS } from "../src/engine/mods.ts";
import { PRESETS, themeFromPreset } from "../src/engine/presets.ts";
import {
  buildStandaloneThemeCss,
  buildThemeCss,
  describeCoverage,
  previewVars,
  summarizeTheme
} from "../src/engine/css.ts";

const theme = themeFromPreset(PRESETS[0]!);

describe("buildThemeCss", () => {
  test("emits Spicetify and Encore tokens on the root selectors", () => {
    const css = buildThemeCss(theme, DEFAULT_MODS, { version: "9.9.9" });
    expect(css).toContain("SpiceForge 9.9.9");
    expect(css).toContain(":root,");
    expect(css).toContain(".Root__top-container");
    expect(css).toContain(`--spice-main: ${theme.colors.main}`);
    expect(css).toContain(`--spice-rgb-main: ${theme.colors.main.slice(1)}` === "" ? "" : "--spice-rgb-main:");
    expect(css).toContain(`--background-base: ${theme.colors.main}`);
    expect(css).toContain(`--text-base: ${theme.colors.text}`);
    expect(css).toContain("color-scheme: dark");
  });

  test("sets the configured font, radius, blur and density", () => {
    const custom = themeFromPreset(PRESETS[4]!);
    const css = buildThemeCss(custom, DEFAULT_MODS);
    expect(css).toContain("--sf-font:");
    expect(css).toContain("--sf-radius: 20px");
    expect(css).toContain("--sf-blur: 34px");
    expect(css).toContain("--sf-density: 1");
  });

  test("neutralises a comment terminator in the theme name", () => {
    const nasty = themeFromPreset(PRESETS[0]!);
    nasty.name = "evil */ body { display: none }";
    const css = buildThemeCss(nasty, DEFAULT_MODS);
    expect(css).not.toContain("evil */");
    expect(css).toContain("evil * /");
    // The banner still closes exactly once at its end.
    expect(css.indexOf("*/")).toBeGreaterThan(css.indexOf("evil"));
  });

  test("adds mod rules only when mods are enabled", () => {
    const base = buildThemeCss(theme, DEFAULT_MODS);
    const mods = { ...DEFAULT_MODS, miniPlayer: true, progressBar: true, motion: true };
    const withMods = buildThemeCss(theme, mods);
    expect(withMods.length).toBeGreaterThan(base.length);
    expect(withMods).toContain("enabled mods");
    expect(withMods).toContain(".Root__now-playing-bar");
  });

  test("refined sidebar changes the sidebar, not just a switch", () => {
    const base = buildThemeCss(theme, DEFAULT_MODS);
    const css = buildThemeCss(theme, { ...DEFAULT_MODS, sidebar: true });
    expect(css.length).toBeGreaterThan(base.length);
    expect(css).toContain("/* refined sidebar */");
    expect(css).toContain("width: var(--sf-sidebar-width) !important;");
    expect(css).toContain(".main-yourLibraryX-navLinkActive");
  });

  test("image backgrounds paint a blurred layer behind the content", () => {
    const custom = themeFromPreset(PRESETS[0]!);
    custom.style.background.kind = "image";
    custom.style.background.imageUrl = "https://example.com/bg.png";
    custom.style.background.blur = 24;
    const css = buildThemeCss(custom, DEFAULT_MODS);
    expect(css).toContain(".Root__main-view::before");
    expect(css).toContain("filter: blur(24px)");
    expect(css).toContain("https://example.com/bg.png");
    expect(css).toContain("background-image: none !important;");
  });

  test("marks the colour scheme from the background, not the mood field", () => {
    const light = themeFromPreset(PRESETS[1]!);
    light.mood = "dark"; // deliberately wrong
    expect(buildThemeCss(light, DEFAULT_MODS)).toContain("color-scheme: light");
  });
});

describe("buildStandaloneThemeCss", () => {
  test("starts with a human banner and no runtime banner", () => {
    const css = buildStandaloneThemeCss(theme, DEFAULT_MODS);
    expect(css.startsWith("/* SpiceForge theme:")).toBe(true);
    expect(css).not.toContain("Generated at runtime");
    expect(css).toContain("spicetify config current_theme");
    expect(css).toContain(`--spice-main: ${theme.colors.main}`);
  });
});

describe("previewVars", () => {
  test("provides the mini-preview variables", () => {
    const vars = previewVars(theme);
    expect(vars["--sfp-main"]).toBe(theme.colors.main);
    expect(vars["--sfp-accent"]).toBe(theme.colors.button);
    expect(vars["--sfp-radius"]).toBe(`${theme.style.radius}px`);
    expect(vars["--sfp-canvas"]).toBeTruthy();
  });

  test("renders solid, gradient and safe image backgrounds", () => {
    const solid = themeFromPreset(PRESETS[0]!);
    expect(previewVars(solid)["--sfp-canvas"]).toBe(solid.style.background.color);

    const gradient = themeFromPreset(PRESETS[4]!);
    expect(previewVars(gradient)["--sfp-canvas"]).toContain("linear-gradient(145deg");

    const image = themeFromPreset(PRESETS[0]!);
    image.style.background.kind = "image";
    image.style.background.imageUrl = "javascript:alert(1)";
    const vars = previewVars(image);
    expect(vars["--sfp-canvas"]).not.toContain("javascript");
    expect(vars["--sfp-canvas"]).toBe(image.style.background.color);

    image.style.background.imageUrl = "https://example.com/bg.png";
    expect(previewVars(image)["--sfp-canvas"]).toContain("https://example.com/bg.png");
  });
});

describe("summaries", () => {
  test("summarizeTheme names the theme and accent", () => {
    const text = summarizeTheme(theme);
    expect(text).toContain(theme.name);
    expect(text).toContain(theme.colors.button);
  });

  test("describeCoverage reports token counts and style values", () => {
    const rows = describeCoverage(theme);
    const labels = rows.map((row) => row.label);
    expect(labels).toContain("Spicetify variables");
    expect(labels).toContain("Encore tokens");
    expect(rows.find((row) => row.label === "Corner radius")?.value).toBe(`${theme.style.radius}px`);
    expect(Number(rows[0]!.value)).toBeGreaterThan(30);
  });
});
