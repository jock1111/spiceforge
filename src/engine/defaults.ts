import { DEFAULT_MODS } from "./mods.ts";
import { PRESETS, themeFromPreset } from "./presets.ts";
import { DEFAULT_SHORTCUTS } from "./shortcuts.ts";
import type { Settings, ThemeConfig } from "./types.ts";

export function createDefaultSettings(): Settings {
  return {
    schemaVersion: 1,
    enabled: false,
    autoSystemTheme: false,
    activeTheme: themeFromPreset(PRESETS[0]!),
    mods: { ...DEFAULT_MODS },
    shortcuts: { ...DEFAULT_SHORTCUTS },
    updatedAt: 0
  };
}

export function themesEqual(a: ThemeConfig | null | undefined, b: ThemeConfig | null | undefined): boolean {
  if (!a || !b) return a === b;
  return JSON.stringify({ ...a, updatedAt: 0 }) === JSON.stringify({ ...b, updatedAt: 0 });
}
