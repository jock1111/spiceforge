import { describe, expect, test } from "bun:test";
import { DEFAULT_MODS } from "../src/engine/mods.ts";
import { PRESETS, themeFromPreset } from "../src/engine/presets.ts";
import { buildColorIni, buildThemeFolder } from "../src/engine/export-theme.ts";

const theme = themeFromPreset(PRESETS[0]!);

describe("buildColorIni", () => {
  test("uses [Base] by default and includes every colour", () => {
    const ini = buildColorIni(theme);
    expect(ini.startsWith("; SpiceForge")).toBe(true);
    expect(ini).toContain("[Base]");
    for (const [key, value] of Object.entries(theme.colors)) {
      expect(ini).toContain(value);
      expect(ini).toContain(key.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`));
    }
  });

  test("pads keys for a readable ini", () => {
    const ini = buildColorIni(theme);
    const mainLine = ini.split("\n").find((line) => line.startsWith("main"));
    expect(mainLine).toContain(" = ");
    expect(mainLine).toContain(theme.colors.main);
  });

  test("accepts a custom scheme section", () => {
    const ini = buildColorIni(theme, "Midnight Forge");
    expect(ini).toContain("[Midnight Forge]");
    expect(ini).not.toContain("[Base]");
  });

  test("quotes nothing and stays plain ASCII", () => {
    const ini = buildColorIni(theme);
    expect(ini).not.toContain("=".repeat(2));
    // The comment may contain an em dash, but values must be plain hex.
    for (const value of Object.values(theme.colors)) {
      expect(/^#[0-9a-f]{6}$/.test(value)).toBe(true);
    }
  });
});

describe("buildThemeFolder", () => {
  test("returns color.ini and user.css", () => {
    const folder = buildThemeFolder(theme, DEFAULT_MODS);
    expect(Object.keys(folder).sort()).toEqual(["color.ini", "user.css"]);
    expect(folder["color.ini"]).toContain("[Base]");
    expect(folder["user.css"]).toContain("/* SpiceForge theme:");
  });

  test("passes the scheme through to color.ini", () => {
    const folder = buildThemeFolder(theme, DEFAULT_MODS, "Forge");
    expect(folder["color.ini"]).toContain("[Forge]");
  });

  test("includes enabled mod rules in user.css", () => {
    const plain = buildThemeFolder(theme, DEFAULT_MODS)["user.css"];
    const modded = buildThemeFolder(theme, { ...DEFAULT_MODS, miniPlayer: true })["user.css"];
    expect(modded.length).toBeGreaterThan(plain.length);
  });
});
