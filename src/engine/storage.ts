/**
 * Persistence, validation and sharing for SpiceForge.
 *
 * Every value that comes back from storage, a share code or an imported file is
 * untrusted: it is normalised through the sanitisers below before the runtime
 * ever sees it. Nothing here touches the DOM, so the whole module is testable.
 */
import { SAVED_THEMES_KEY, STORAGE_KEY } from "../shared/meta.ts";
import { createDefaultSettings } from "./defaults.ts";
import { normalizeHex } from "./color.ts";
import { DEFAULT_MODS } from "./mods.ts";
import { cloneTheme, PRESETS, themeFromPreset } from "./presets.ts";
import { sanitizeShortcutMap } from "./shortcuts.ts";
import { sanitizeFontFamily } from "./typography.ts";
import type {
  ArtStyle,
  BackgroundKind,
  ExportEnvelope,
  ModSettings,
  PlayButtonStyle,
  SavedTheme,
  Settings,
  SidebarStyle,
  ThemeColors,
  ThemeConfig,
  ThemeMood
} from "./types.ts";

export const MAX_SAVED_THEMES = 60;
export const MAX_THEME_NAME = 48;
export const SHARE_PREFIX = "SF1.";
export const MAX_IMPORT_BYTES = 512 * 1024;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function num(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function text(value: unknown, max: number, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.replace(/[\u0000-\u001f\u007f]/g, " ").trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, max);
}

function oneOf<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return typeof value === "string" && (options as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

const MOODS = ["dark", "light"] as const;
const BACKGROUND_KINDS = ["solid", "gradient", "image"] as const;
const ART_STYLES = ["rounded", "square", "circle", "soft"] as const;
const PLAY_BUTTONS = ["circle", "rounded", "pill", "glow"] as const;
const SIDEBAR_STYLES = ["default", "floating", "flat", "contrast"] as const;

const IMAGE_DATA_HEAD = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=\s]+$/i;

/**
 * Accepts only http(s) URLs and base64 raster data URLs. Anything else
 * (javascript:, file:, data:text/html, oversized payloads) is rejected, which
 * keeps a pasted share code from injecting script into the Spotify renderer.
 */
export function sanitizeImageUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  const raw = value.trim();
  if (!raw || raw.length > 4096) return "";
  if (IMAGE_DATA_HEAD.test(raw)) {
    return raw.length > 512 * 1024 ? "" : raw;
  }
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    if (!url.hostname) return "";
    return url.href;
  } catch {
    return "";
  }
}

/** Adds https:// to a bare host so pasted image links are forgiving. */
export function normalizeImageUrlInput(value: string): string {
  const raw = value.trim();
  if (!raw) return "";
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith("data:")) return sanitizeImageUrl(raw);
  return sanitizeImageUrl(`https://${raw.replace(/^\/+/, "")}`);
}

const COLOR_KEYS: (keyof ThemeColors)[] = [
  "text",
  "subtext",
  "main",
  "mainElevated",
  "highlight",
  "highlightElevated",
  "sidebar",
  "player",
  "card",
  "shadow",
  "selectedRow",
  "button",
  "buttonActive",
  "buttonDisabled",
  "tabActive",
  "notification",
  "notificationError",
  "misc"
];

export function sanitizeColors(input: unknown, fallback: ThemeColors): ThemeColors {
  const source = isRecord(input) ? input : {};
  const result = {} as ThemeColors;
  for (const key of COLOR_KEYS) {
    result[key] = normalizeHex(source[key], fallback[key]);
  }
  return result;
}

export function sanitizeTheme(input: unknown): ThemeConfig {
  const fallbackPreset = PRESETS[0]!;
  const fallback = themeFromPreset(fallbackPreset);
  if (!isRecord(input)) return fallback;

  const styleInput = isRecord(input.style) ? input.style : {};
  const bgInput = isRecord(styleInput.background) ? styleInput.background : {};
  const sidebarInput = isRecord(styleInput.sidebar) ? styleInput.sidebar : {};
  const name = text(input.name, MAX_THEME_NAME, fallback.name);
  const presetId =
    typeof input.presetId === "string" && PRESETS.some((preset) => preset.id === input.presetId)
      ? input.presetId
      : "custom";

  return {
    presetId,
    name,
    mood: oneOf<ThemeMood>(input.mood, MOODS, fallback.mood),
    colors: sanitizeColors(input.colors, fallback.colors),
    style: {
      fontFamily: sanitizeFontFamily(styleInput.fontFamily),
      fontScale: num(styleInput.fontScale, 0.85, 1.3, 1),
      radius: num(styleInput.radius, 0, 30, 10),
      transparency: num(styleInput.transparency, 0, 90, 0),
      blur: num(styleInput.blur, 0, 40, 0),
      density: num(styleInput.density, 0.8, 1.2, 1),
      letterSpacing: num(styleInput.letterSpacing, -0.03, 0.08, 0),
      background: {
        kind: oneOf<BackgroundKind>(bgInput.kind, BACKGROUND_KINDS, "solid"),
        color: normalizeHex(bgInput.color, fallback.colors.main),
        from: normalizeHex(bgInput.from, fallback.colors.main),
        to: normalizeHex(bgInput.to, fallback.colors.mainElevated),
        angle: Math.round(num(bgInput.angle, 0, 360, 150)),
        imageUrl: sanitizeImageUrl(bgInput.imageUrl),
        dim: num(bgInput.dim, 0, 85, 42),
        blur: num(bgInput.blur, 0, 40, 0)
      },
      artStyle: oneOf<ArtStyle>(styleInput.artStyle, ART_STYLES, "rounded"),
      playButton: oneOf<PlayButtonStyle>(styleInput.playButton, PLAY_BUTTONS, "circle"),
      sidebar: {
        style: oneOf<SidebarStyle>(sidebarInput.style, SIDEBAR_STYLES, "default"),
        width: Math.round(num(sidebarInput.width, 200, 360, 280)),
        opacity: num(sidebarInput.opacity, 40, 100, 100),
        tint: bool(sidebarInput.tint, true)
      }
    },
    updatedAt: num(input.updatedAt, 0, Number.MAX_SAFE_INTEGER, 0)
  };
}

export function sanitizeMods(input: unknown): ModSettings {
  const source = isRecord(input) ? input : {};
  const result = { ...DEFAULT_MODS };
  for (const id of Object.keys(DEFAULT_MODS) as (keyof ModSettings)[]) {
    result[id] = bool(source[id], DEFAULT_MODS[id]);
  }
  return result;
}

export function sanitizeSettings(input: unknown): Settings {
  const fallback = createDefaultSettings();
  if (!isRecord(input)) return fallback;
  return {
    schemaVersion: 1,
    enabled: bool(input.enabled, fallback.enabled),
    autoSystemTheme: bool(input.autoSystemTheme, fallback.autoSystemTheme),
    activeTheme: sanitizeTheme(input.activeTheme),
    mods: sanitizeMods(input.mods),
    shortcuts: sanitizeShortcutMap(input.shortcuts),
    updatedAt: num(input.updatedAt, 0, Number.MAX_SAFE_INTEGER, 0)
  };
}

export function sanitizeSavedTheme(input: unknown): SavedTheme | null {
  if (!isRecord(input)) return null;
  const theme = sanitizeTheme(input.theme);
  const name = text(input.name, MAX_THEME_NAME, theme.name);
  const id =
    typeof input.id === "string" && /^[a-z0-9-]{4,64}$/i.test(input.id)
      ? input.id
      : `theme-${Math.random().toString(36).slice(2, 10)}`;
  return {
    id,
    name,
    createdAt: num(input.createdAt, 0, Number.MAX_SAFE_INTEGER, Date.now()),
    theme: { ...theme, name }
  };
}

export function sanitizeSavedThemes(input: unknown): SavedTheme[] {
  const source = Array.isArray(input) ? input : [];
  const seen = new Set<string>();
  const result: SavedTheme[] = [];
  for (const entry of source) {
    const theme = sanitizeSavedTheme(entry);
    if (!theme || seen.has(theme.id)) continue;
    seen.add(theme.id);
    result.push(theme);
    if (result.length >= MAX_SAVED_THEMES) break;
  }
  return result;
}

export function themesEqual(a: ThemeConfig, b: ThemeConfig): boolean {
  return JSON.stringify({ ...a, name: "", updatedAt: 0 }) === JSON.stringify({ ...b, name: "", updatedAt: 0 });
}

export function settingsEqual(a: Settings, b: Settings): boolean {
  return (
    a.enabled === b.enabled &&
    a.autoSystemTheme === b.autoSystemTheme &&
    a.activeTheme.name === b.activeTheme.name &&
    JSON.stringify(a.mods) === JSON.stringify(b.mods) &&
    JSON.stringify(a.shortcuts) === JSON.stringify(b.shortcuts) &&
    themesEqual(a.activeTheme, b.activeTheme)
  );
}

let cachedStorage: StorageLike | null | undefined;

export function getDefaultStorage(): StorageLike | null {
  if (cachedStorage !== undefined) return cachedStorage;
  try {
    const candidate = (globalThis as { localStorage?: StorageLike }).localStorage;
    if (!candidate) {
      cachedStorage = null;
      return null;
    }
    const probe = "__spiceforge_probe__";
    candidate.setItem(probe, "1");
    candidate.removeItem(probe);
    cachedStorage = candidate;
  } catch {
    cachedStorage = null;
  }
  return cachedStorage;
}

function readJson(storage: StorageLike | null, key: string): unknown {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw || raw.length > MAX_IMPORT_BYTES) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function loadSettings(storage: StorageLike | null = getDefaultStorage()): Settings {
  const parsed = readJson(storage, STORAGE_KEY);
  return parsed ? sanitizeSettings(parsed) : createDefaultSettings();
}

export function saveSettings(
  settings: Settings,
  storage: StorageLike | null = getDefaultStorage()
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(sanitizeSettings(settings)));
    return true;
  } catch {
    return false;
  }
}

export function clearSettings(storage: StorageLike | null = getDefaultStorage()): void {
  try {
    storage?.removeItem(STORAGE_KEY);
  } catch {
    /* storage can be unavailable in private windows */
  }
}

export function loadSavedThemes(storage: StorageLike | null = getDefaultStorage()): SavedTheme[] {
  return sanitizeSavedThemes(readJson(storage, SAVED_THEMES_KEY));
}

export function saveSavedThemes(
  themes: SavedTheme[],
  storage: StorageLike | null = getDefaultStorage()
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SAVED_THEMES_KEY, JSON.stringify(sanitizeSavedThemes(themes)));
    return true;
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Base64 helpers (work in browsers, Electron and Bun)                 */
/* ------------------------------------------------------------------ */

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

export function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function toBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  return base64ToBytes(padded + "=".repeat((4 - (padded.length % 4)) % 4));
}

export function createShareCode(theme: ThemeConfig): string {
  const payload = {
    v: 1,
    name: theme.name.slice(0, MAX_THEME_NAME),
    mood: theme.mood,
    colors: theme.colors,
    style: {
      ...theme.style,
      background: { ...theme.style.background, imageUrl: "" }
    }
  };
  return SHARE_PREFIX + toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
}

export function parseShareCode(code: string): ThemeConfig | null {
  if (typeof code !== "string") return null;
  const trimmed = code.trim();
  const body = trimmed.startsWith(SHARE_PREFIX)
    ? trimmed.slice(SHARE_PREFIX.length)
    : trimmed;
  if (!body || body.length > 20000 || !/^[A-Za-z0-9_-]+$/.test(body)) return null;
  try {
    const json = new TextDecoder().decode(fromBase64Url(body));
    const parsed: unknown = JSON.parse(json);
    if (!isRecord(parsed) || parsed.v !== 1) return null;
    return { ...sanitizeTheme(parsed), presetId: "custom" };
  } catch {
    return null;
  }
}

export function serializeEnvelope(envelope: ExportEnvelope): string {
  return JSON.stringify(envelope, null, 2);
}

export function createEnvelope(
  kind: ExportEnvelope["kind"],
  data: { settings?: Settings; theme?: ThemeConfig; themes?: SavedTheme[] }
): ExportEnvelope {
  return {
    app: "SpiceForge",
    schemaVersion: 1,
    kind,
    exportedAt: Date.now(),
    ...(data.settings ? { settings: data.settings } : {}),
    ...(data.theme ? { theme: data.theme } : {}),
    ...(data.themes ? { themes: data.themes } : {})
  };
}

export interface ImportResult {
  kind: ExportEnvelope["kind"];
  settings?: Settings;
  theme?: ThemeConfig;
  themes?: SavedTheme[];
}

/**
 * Reads a SpiceForge export file, a bare theme object, a saved-theme list or a
 * share code. Returns null when the payload is not recognisably ours.
 */
export function parseImport(raw: string): ImportResult | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_IMPORT_BYTES) return null;
  if (trimmed.startsWith(SHARE_PREFIX)) {
    const theme = parseShareCode(trimmed);
    return theme ? { kind: "theme", theme } : null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return null;
  }
  if (Array.isArray(parsed)) {
    const themes = sanitizeSavedThemes(parsed);
    return themes.length ? { kind: "themes", themes } : null;
  }
  if (!isRecord(parsed)) return null;
  if (parsed.app === "SpiceForge" && typeof parsed.kind === "string") {
    const kind = parsed.kind as ExportEnvelope["kind"];
    if (kind === "settings") {
      if (!isRecord(parsed.settings) || !isRecord(parsed.settings.activeTheme)) return null;
      return { kind, settings: sanitizeSettings(parsed.settings) };
    }
    if (kind === "themes") {
      if (!Array.isArray(parsed.themes)) return null;
      const themes = sanitizeSavedThemes(parsed.themes);
      return themes.length ? { kind, themes } : null;
    }
    if (kind !== "theme" || !isRecord(parsed.theme)) return null;
    return { kind, theme: sanitizeTheme(parsed.theme) };
  }
  if (isRecord(parsed.colors) && isRecord(parsed.style)) {
    return { kind: "theme", theme: sanitizeTheme(parsed) };
  }
  return null;
}

export function createSavedTheme(name: string, theme: ThemeConfig): SavedTheme {
  const cleanName = text(name, MAX_THEME_NAME, theme.name);
  return {
    id: `theme-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name: cleanName,
    createdAt: Date.now(),
    theme: { ...cloneTheme(theme), name: cleanName, presetId: theme.presetId }
  };
}
