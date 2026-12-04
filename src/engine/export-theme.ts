/**
 * Native Spicetify theme export (color.ini + user.css) so a SpiceForge look can
 * be shared with people who do not run the dashboard.
 */
import { buildStandaloneThemeCss } from "./css.ts";
import type { ModSettings, ThemeConfig } from "./types.ts";

export const THEME_FOLDER = "spiceforge";

/**
 * Native Spicetify color.ini. `scheme` is the section name Spicetify reads via
 * `color_scheme`; exported theme folders use `Base`, which is the convention
 * for single-scheme Marketplace themes.
 */
export function buildColorIni(theme: ThemeConfig, scheme = "Base"): string {
  const c = theme.colors;
  const rows: [string, string][] = [
    ["text", c.text],
    ["subtext", c.subtext],
    ["main", c.main],
    ["main-elevated", c.mainElevated],
    ["highlight", c.highlight],
    ["highlight-elevated", c.highlightElevated],
    ["sidebar", c.sidebar],
    ["player", c.player],
    ["card", c.card],
    ["shadow", c.shadow],
    ["selected-row", c.selectedRow],
    ["button", c.button],
    ["button-active", c.buttonActive],
    ["button-disabled", c.buttonDisabled],
    ["tab-active", c.tabActive],
    ["notification", c.notification],
    ["notification-error", c.notificationError],
    ["misc", c.misc]
  ];
  const width = Math.max(...rows.map(([key]) => key.length));
  return `; SpiceForge — ${theme.name}\n[${scheme}]\n${rows
    .map(([key, value]) => `${key.padEnd(width)} = ${value}`)
    .join("\n")}\n`;
}

export interface ThemeFolder {
  "color.ini": string;
  "user.css": string;
}

export function buildThemeFolder(
  theme: ThemeConfig,
  mods: ModSettings,
  scheme = "Base"
): ThemeFolder {
  return {
    "color.ini": buildColorIni(theme, scheme),
    "user.css": buildStandaloneThemeCss(theme, mods)
  };
}
