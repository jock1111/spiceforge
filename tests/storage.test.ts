import { describe, expect, test } from "bun:test";
import { createDefaultSettings } from "../src/engine/defaults.ts";
import { PRESETS, themeFromPreset } from "../src/engine/presets.ts";
import {
  createEnvelope,
  createSavedTheme,
  createShareCode,
  loadSavedThemes,
  loadSettings,
  MAX_SAVED_THEMES,
  normalizeImageUrlInput,
  parseImport,
  parseShareCode,
  sanitizeImageUrl,
  sanitizeSavedThemes,
  sanitizeSettings,
  sanitizeTheme,
  saveSavedThemes,
  saveSettings,
  settingsEqual,
  SHARE_PREFIX,
  themesEqual,
  type StorageLike
} from "../src/engine/storage.ts";

class MemoryStorage implements StorageLike {
  private data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
}

describe("image URLs", () => {
  test("accepts https and http URLs", () => {
    expect(sanitizeImageUrl("https://example.com/a.png")).toBe("https://example.com/a.png");
    expect(sanitizeImageUrl("http://example.com/a.png")).toBe("http://example.com/a.png");
  });

  test("accepts base64 raster data URLs", () => {
    const value = "data:image/png;base64,iVBORw0KGgo=";
    expect(sanitizeImageUrl(value)).toBe(value);
  });

  test("rejects script, file and non-image data URLs", () => {
    expect(sanitizeImageUrl("javascript:alert(1)")).toBe("");
    expect(sanitizeImageUrl("file:///C:/secret.png")).toBe("");
    expect(sanitizeImageUrl("data:text/html;base64,PHNjcmlwdD4=")).toBe("");
    expect(sanitizeImageUrl("data:image/svg+xml;base64,PHN2Zz4=")).toBe("");
    expect(sanitizeImageUrl("")).toBe("");
    expect(sanitizeImageUrl(42)).toBe("");
  });

  test("rejects oversized values", () => {
    expect(sanitizeImageUrl(`https://example.com/${"a".repeat(5000)}.png`)).toBe("");
  });

  test("normalizeImageUrlInput adds https to bare hosts", () => {
    expect(normalizeImageUrlInput("example.com/a.png")).toBe("https://example.com/a.png");
    expect(normalizeImageUrlInput("//example.com/a.png")).toBe("https://example.com/a.png");
    expect(normalizeImageUrlInput("javascript:alert(1)")).toBe("");
    expect(normalizeImageUrlInput("   ")).toBe("");
  });
});

describe("theme sanitisation", () => {
  test("non-objects fall back to the default preset", () => {
    const fallback = themeFromPreset(PRESETS[0]!);
    expect(sanitizeTheme(null).colors).toEqual(fallback.colors);
    expect(sanitizeTheme("nope").name).toBe(fallback.name);
  });

  test("clamps style numbers and rejects unknown enums", () => {
    const theme = sanitizeTheme({
      name: "Test",
      presetId: "not-a-preset",
      style: {
        fontScale: 99,
        radius: -20,
        transparency: 1000,
        blur: -4,
        density: 9,
        letterSpacing: 1,
        background: { kind: "video", angle: 900, dim: -100, blur: 500, imageUrl: "javascript:alert(1)" },
        artStyle: "hexagon",
        playButton: "triangle",
        sidebar: { style: "spaceship", width: 9000, opacity: 1, tint: "yes" }
      }
    });
    expect(theme.presetId).toBe("custom");
    expect(theme.style.fontScale).toBe(1.3);
    expect(theme.style.radius).toBe(0);
    expect(theme.style.transparency).toBe(90);
    expect(theme.style.blur).toBe(0);
    expect(theme.style.density).toBe(1.2);
    expect(theme.style.letterSpacing).toBe(0.08);
    expect(theme.style.background.kind).toBe("solid");
    expect(theme.style.background.angle).toBe(360);
    expect(theme.style.background.dim).toBe(0);
    expect(theme.style.background.blur).toBe(40);
    expect(theme.style.background.imageUrl).toBe("");
    expect(theme.style.artStyle).toBe("rounded");
    expect(theme.style.playButton).toBe("circle");
    expect(theme.style.sidebar.style).toBe("default");
    expect(theme.style.sidebar.width).toBe(360);
    expect(theme.style.sidebar.opacity).toBe(40);
    expect(theme.style.sidebar.tint).toBe(true);
  });

  test("strips control characters and caps the name length", () => {
    const theme = sanitizeTheme({ name: `bad\u0000 name\n${"x".repeat(200)}` });
    expect(theme.name).not.toContain("\u0000");
    expect(theme.name).not.toContain("\n");
    expect(theme.name.length).toBeLessThanOrEqual(48);
  });
});

describe("settings persistence", () => {
  test("round-trips through storage", () => {
    const storage = new MemoryStorage();
    const settings = createDefaultSettings();
    settings.enabled = true;
    settings.mods.compact = true;
    settings.activeTheme.name = "Saved look";
    expect(saveSettings(settings, storage)).toBe(true);
    const loaded = loadSettings(storage);
    expect(loaded.enabled).toBe(true);
    expect(loaded.mods.compact).toBe(true);
    expect(loaded.activeTheme.name).toBe("Saved look");
  });

  test("loads defaults when storage is empty or broken", () => {
    const storage = new MemoryStorage();
    expect(loadSettings(storage).enabled).toBe(false);
    storage.setItem("spiceforge.settings.v1", "{not json");
    expect(loadSettings(storage).enabled).toBe(false);
    storage.setItem("spiceforge.settings.v1", "null");
    expect(loadSettings(storage).enabled).toBe(false);
  });

  test("sanitizeSettings repairs a tampered payload", () => {
    const settings = sanitizeSettings({
      enabled: "yes",
      autoSystemTheme: 1,
      activeTheme: { colors: { main: "javascript:alert(1)" } },
      mods: { compact: "true", unknown: true },
      shortcuts: { playPause: "Shift+P", next: "Ctrl+Alt+ArrowRight" },
      schemaVersion: 99
    });
    expect(settings.enabled).toBe(false);
    expect(settings.autoSystemTheme).toBe(false);
    expect(settings.schemaVersion).toBe(1);
    expect(settings.activeTheme.colors.main).toBe("#121316");
    expect(settings.mods.compact).toBe(false);
    expect(settings.shortcuts.playPause).toBe("Ctrl+Alt+Space");
    expect(settings.shortcuts.next).toBe("Ctrl+Alt+ArrowRight");
  });

  test("settingsEqual ignores timestamps but not real changes", () => {
    const a = createDefaultSettings();
    const b = createDefaultSettings();
    a.updatedAt = 1;
    b.updatedAt = 999;
    a.activeTheme.updatedAt = 5;
    b.activeTheme.updatedAt = 50;
    expect(settingsEqual(a, b)).toBe(true);
    b.enabled = true;
    expect(settingsEqual(a, b)).toBe(false);
    b.enabled = false;
    b.mods.motion = true;
    expect(settingsEqual(a, b)).toBe(false);
    b.mods.motion = false;
    b.activeTheme.name = "Renamed";
    expect(settingsEqual(a, b)).toBe(false);
  });

  test("themesEqual ignores name and timestamps", () => {
    const a = themeFromPreset(PRESETS[1]!);
    const b = themeFromPreset(PRESETS[1]!);
    b.name = "Different";
    b.updatedAt = 500;
    expect(themesEqual(a, b)).toBe(true);
    b.colors.button = "#ff0000";
    expect(themesEqual(a, b)).toBe(false);
  });
});

describe("saved themes", () => {
  test("round-trip and cap the collection", () => {
    const storage = new MemoryStorage();
    const saved = Array.from({ length: MAX_SAVED_THEMES + 5 }, (_, index) =>
      createSavedTheme(`Theme ${index}`, themeFromPreset(PRESETS[index % PRESETS.length]!))
    );
    expect(saveSavedThemes(saved, storage)).toBe(true);
    const loaded = loadSavedThemes(storage);
    expect(loaded.length).toBe(MAX_SAVED_THEMES);
    expect(loaded[0]!.name).toBe("Theme 0");
  });

  test("sanitizeSavedThemes drops duplicates and invalid entries", () => {
    const theme = themeFromPreset(PRESETS[0]!);
    const entries = sanitizeSavedThemes([
      { id: "same-id", name: "One", theme },
      { id: "same-id", name: "Two", theme },
      { id: "bad id!", name: "Three", theme },
      null,
      "nope"
    ]);
    expect(entries.length).toBe(2);
    expect(entries[0]!.id).toBe("same-id");
    expect(entries[1]!.name).toBe("Three");
  });

  test("createSavedTheme copies the theme and caps the name", () => {
    const theme = themeFromPreset(PRESETS[0]!);
    const saved = createSavedTheme("x".repeat(100), theme);
    expect(saved.name.length).toBe(48);
    saved.theme.colors.main = "#ff0000";
    expect(theme.colors.main).not.toBe("#ff0000");
    expect(saved.id.startsWith("theme-")).toBe(true);
  });
});

describe("share codes", () => {
  test("round-trip a theme without its image URL", () => {
    const theme = themeFromPreset(PRESETS[4]!);
    theme.name = "Shared Aurora";
    theme.style.background.kind = "image";
    theme.style.background.imageUrl = "https://example.com/bg.png";
    const code = createShareCode(theme);
    expect(code.startsWith(SHARE_PREFIX)).toBe(true);
    expect(code).not.toContain("=");

    const parsed = parseShareCode(code);
    expect(parsed).not.toBeNull();
    expect(parsed!.name).toBe("Shared Aurora");
    expect(parsed!.colors.main).toBe(theme.colors.main);
    expect(parsed!.style.background.imageUrl).toBe("");
    expect(parsed!.presetId).toBe("custom");
  });

  test("rejects garbage, oversized and wrong-version payloads", () => {
    expect(parseShareCode("")).toBeNull();
    expect(parseShareCode("SF1.not-base64!!")).toBeNull();
    expect(parseShareCode(`SF1.${"A".repeat(25000)}`)).toBeNull();
    expect(parseShareCode("SF1.bm90IGpzb24")).toBeNull();
  });
});

describe("import/export", () => {
  test("reads a settings envelope", () => {
    const settings = createDefaultSettings();
    settings.enabled = true;
    const raw = JSON.stringify(createEnvelope("settings", { settings }));
    const result = parseImport(raw);
    expect(result?.kind).toBe("settings");
    expect(result?.settings?.enabled).toBe(true);
  });

  test("reads a theme envelope and a bare theme object", () => {
    const theme = themeFromPreset(PRESETS[2]!);
    const envelope = parseImport(JSON.stringify(createEnvelope("theme", { theme })));
    expect(envelope?.kind).toBe("theme");
    expect(envelope?.theme?.colors.main).toBe(theme.colors.main);

    const bare = parseImport(JSON.stringify(theme));
    expect(bare?.kind).toBe("theme");
    expect(bare?.theme?.name).toBe(theme.name);
  });

  test("reads a saved-theme array and an envelope", () => {
    const saved = [createSavedTheme("One", themeFromPreset(PRESETS[0]!)), createSavedTheme("Two", themeFromPreset(PRESETS[1]!))];
    expect(parseImport(JSON.stringify(saved))?.themes?.length).toBe(2);
    expect(parseImport(JSON.stringify(createEnvelope("themes", { themes: saved })))?.themes?.length).toBe(2);
  });

  test("reads a share code through parseImport", () => {
    const code = createShareCode(themeFromPreset(PRESETS[7]!));
    const result = parseImport(code);
    expect(result?.kind).toBe("theme");
    expect(result?.theme?.colors.button).toBe(PRESETS[7]!.colors.button);
  });

  test("rejects unrelated JSON and oversized input", () => {
    expect(parseImport("{}")).toBeNull();
    expect(parseImport('{"hello":"world"}')).toBeNull();
    expect(parseImport('{"app":"SpiceForge","kind":"settings"}')).toBeNull();
    expect(parseImport('{"app":"SpiceForge","kind":"theme"}')).toBeNull();
    expect(parseImport('{"app":"SpiceForge","kind":"themes"}')).toBeNull();
    expect(parseImport('{"app":"SpiceForge","kind":"unknown"}')).toBeNull();
    expect(parseImport("x".repeat(600 * 1024))).toBeNull();
    expect(parseImport("")).toBeNull();
  });
});
