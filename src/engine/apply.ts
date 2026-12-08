/**
 * Everything that touches the Spotify DOM: style injection, the artwork
 * backdrop, system-theme resolution and the persisted runtime store.
 */
import { APP_VERSION } from "../shared/meta.ts";
import {
  BACKDROP_ELEMENT_ID,
  buildThemeCss,
  ROOT_ATTRIBUTE,
  STYLE_ELEMENT_ID
} from "./css.ts";
import { PRESETS, cloneTheme } from "./presets.ts";
import { loadSettings, sanitizeSettings, saveSettings, settingsEqual } from "./storage.ts";
import type { ModSettings, Settings, ThemeConfig } from "./types.ts";

export interface SpicetifyLike {
  Config?: Record<string, unknown>;
  Player?: Record<string, unknown> & { data?: { item?: SpotifyItem | null } };
  Platform?: Record<string, unknown> & { History?: { push?: (route: string) => void } };
  Topbar?: { Button?: new (options: Record<string, unknown>) => unknown };
  React?: unknown;
  [key: string]: unknown;
}

interface SpotifyItem {
  metadata?: Record<string, string | undefined>;
  album?: { images?: { url?: string }[] };
}

export function getSpicetify(): SpicetifyLike | null {
  const host = globalThis as { Spicetify?: SpicetifyLike };
  return host.Spicetify ?? null;
}

function hasDom(): boolean {
  return typeof document !== "undefined" && Boolean(document.head);
}

export function prefersDarkScheme(): boolean {
  try {
    const media = globalThis.matchMedia?.("(prefers-color-scheme: dark)");
    return media ? media.matches : true;
  } catch {
    return true;
  }
}

/**
 * When "follow system theme" is on, swap to the paired preset whose mood matches
 * the OS. Custom themes keep their colours; only paired presets are remapped.
 */
export function resolveTheme(settings: Settings, dark = prefersDarkScheme()): ThemeConfig {
  const theme = settings.activeTheme;
  if (!settings.autoSystemTheme) return theme;
  const wanted = dark ? "dark" : "light";
  if (theme.mood === wanted) return theme;

  const base = PRESETS.find((preset) => preset.id === theme.presetId);
  // A custom theme has no paired preset to switch to. An edited preset is also
  // custom for this purpose: swapping its palette would silently discard the
  // user's colour edits, so only untouched preset palettes follow the OS.
  if (!base?.systemPair) return theme;
  const unchangedColours = Object.entries(base.colors).every(
    ([key, value]) => theme.colors[key as keyof typeof base.colors] === value
  );
  if (!unchangedColours) return theme;
  const paired = PRESETS.find((preset) => preset.id === base.systemPair);
  if (!paired || paired.mood !== wanted) return theme;

  const next = cloneTheme({ ...theme, mood: paired.mood, presetId: paired.id });
  // Keep the user's layout tweaks; only the palette follows the system theme.
  next.colors = { ...paired.colors };
  next.name = paired.name;
  return next;
}

export function ensureStyleElement(theme?: ThemeConfig, mods?: ModSettings): HTMLStyleElement | null {
  if (!hasDom()) return null;
  let element = document.getElementById(STYLE_ELEMENT_ID) as HTMLStyleElement | null;
  if (!element) {
    element = document.createElement("style");
    element.id = STYLE_ELEMENT_ID;
    element.setAttribute("data-spiceforge", "theme");
    document.head.appendChild(element);
  }
  if (theme && mods) {
    element.textContent = buildThemeCss(theme, mods, { version: APP_VERSION });
  }
  return element;
}

export function removeAppliedTheme(): void {
  if (!hasDom()) return;
  document.getElementById(STYLE_ELEMENT_ID)?.remove();
  document.getElementById(BACKDROP_ELEMENT_ID)?.remove();
  document.documentElement.removeAttribute(ROOT_ATTRIBUTE);
  document.documentElement.removeAttribute("data-spiceforge-theme");
  document.documentElement.removeAttribute("data-spiceforge-mods");
}

export function setRootState(settings: Settings, theme: ThemeConfig): void {
  if (!hasDom()) return;
  const root = document.documentElement;
  if (!settings.enabled) {
    root.removeAttribute(ROOT_ATTRIBUTE);
    root.removeAttribute("data-spiceforge-theme");
    root.removeAttribute("data-spiceforge-mods");
    return;
  }
  root.setAttribute(ROOT_ATTRIBUTE, "on");
  root.setAttribute("data-spiceforge-theme", theme.name);
  const mods = Object.entries(settings.mods)
    .filter(([, on]) => on)
    .map(([id]) => id);
  root.setAttribute("data-spiceforge-mods", mods.join(" "));
}

/** Spotify hands back `spotify:image:<hex>`; the CDN wants an https URL. */
export function normalizeArtworkUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const value = raw.trim();
  if (!value) return null;
  if (value.startsWith("spotify:image:")) {
    const hash = value.slice("spotify:image:".length);
    return /^[0-9a-f]{20,}$/i.test(hash) ? `https://i.scdn.co/image/${hash}` : null;
  }
  if (value.startsWith("https://") || value.startsWith("http://")) return value;
  return null;
}

export function readArtworkUrl(): string | null {
  const spicetify = getSpicetify();
  const item = spicetify?.Player?.data?.item;
  const metadata = item?.metadata;
  const candidates = [
    metadata?.image_url,
    metadata?.image_xlarge_url,
    metadata?.image_large_url,
    metadata?.image_small_url,
    item?.album?.images?.[0]?.url
  ];
  for (const candidate of candidates) {
    const url = normalizeArtworkUrl(candidate);
    if (url) return url;
  }
  return null;
}

export function updateBackdrop(settings: Settings, theme: ThemeConfig): void {
  if (!hasDom()) return;
  const mainView = document.querySelector<HTMLElement>(".Root__main-view");
  const enabled = settings.enabled && settings.mods.artworkBackdrop;
  const url = enabled ? readArtworkUrl() : null;
  let element = document.getElementById(BACKDROP_ELEMENT_ID) as HTMLElement | null;

  if (!enabled || !url) {
    element?.remove();
    return;
  }
  if (!mainView) return;
  if (!element) {
    element = document.createElement("div");
    element.id = BACKDROP_ELEMENT_ID;
    element.setAttribute("aria-hidden", "true");
    mainView.insertBefore(element, mainView.firstChild);
  }
  element.style.backgroundImage = `url("${url.replace(/"/g, "%22")}")`;
  element.dataset.track = url;
}

export function applySettings(settings: Settings): ThemeConfig {
  const theme = resolveTheme(settings);
  if (!hasDom()) return theme;
  setRootState(settings, theme);
  const style = ensureStyleElement();
  if (!style) return theme;
  style.textContent = settings.enabled ? buildThemeCss(theme, settings.mods, { version: APP_VERSION }) : "";
  updateBackdrop(settings, theme);
  return theme;
}

export interface ArtworkWatcherOptions {
  /** Called after the backdrop has been refreshed, e.g. to update the store. */
  onChange?: () => void;
  intervalMs?: number;
}

/** Re-renders the artwork backdrop whenever the playing track changes. */
export function watchArtwork(
  getSettings: () => Settings,
  options: ArtworkWatcherOptions = {}
): () => void {
  if (!hasDom()) return () => {};
  const spicetify = getSpicetify();
  let lastUrl: string | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;

  const sync = () => {
    const settings = getSettings();
    if (!settings.enabled || !settings.mods.artworkBackdrop) return;
    const url = readArtworkUrl();
    if (!url || url === lastUrl) return;
    lastUrl = url;
    // The artwork changed, not the palette. Rebuilding the full stylesheet here
    // would recalculate every theme token on each song change.
    updateBackdrop(settings, resolveTheme(settings));
    options.onChange?.();
  };

  const player = spicetify?.Player as
    | { addEventListener?: (name: string, handler: () => void) => void; removeEventListener?: (name: string, handler: () => void) => void }
    | undefined;

  player?.addEventListener?.("songchange", sync);
  timer = setInterval(sync, options.intervalMs ?? 5000);

  return () => {
    player?.removeEventListener?.("songchange", sync);
    if (timer) clearInterval(timer);
    timer = null;
  };
}

export function watchSystemTheme(onChange: (dark: boolean) => void): () => void {
  if (typeof globalThis.matchMedia !== "function") return () => {};
  const media = globalThis.matchMedia("(prefers-color-scheme: dark)");
  const handler = (event: MediaQueryListEvent) => onChange(event.matches);
  media.addEventListener?.("change", handler);
  return () => media.removeEventListener?.("change", handler);
}

let currentSettings: Settings | null = null;
let committedSettings: Settings | null = null;
let teardown: Array<() => void> = [];

export interface SettingsBroadcast {
  settings: Settings;
  preview?: boolean;
}

/** The last saved/applied state; draft previews never change this. */
export function getCommittedSettings(): Settings {
  if (!committedSettings) committedSettings = loadSettings();
  return committedSettings;
}

export function markCommittedSettings(settings: Settings): void {
  committedSettings = settings;
}

export function getRuntimeSettings(): Settings {
  if (!currentSettings) currentSettings = loadSettings();
  return currentSettings;
}

export function getRuntimeTheme(): ThemeConfig {
  return resolveTheme(getRuntimeSettings());
}

export function updateRuntimeSettings(
  next: Settings,
  options: { persist?: boolean; commit?: boolean; apply?: boolean } = {}
): void {
  currentSettings = next;
  // Preview updates are broadcast to every bundle in the window. When the
  // runtime listener is the painter, the dashboard skips its local apply so a
  // single edit does not compile and inject the same stylesheet twice.
  if (options.apply !== false) applySettings(next);
  if (options.persist) saveSettings(next);
  if (options.commit) committedSettings = next;
}

export function reapplyRuntime(): void {
  const settings = getRuntimeSettings();
  applySettings(settings);
}

let booted = false;
const bootHost = globalThis as {
  __spiceforgeApplyBooted?: boolean;
  __spiceforgeShortcuts?: { sync: () => void };
};

/** Lets whichever bundle owns the global shortcuts resync after a change. */
function syncShortcutOwner(): void {
  bootHost.__spiceforgeShortcuts?.sync();
}

/**
 * Boots the extension-side runtime once. Safe to call from the dashboard too:
 * the app and extension are separate bundles that share one window, so the
 * guard lives on globalThis rather than in this module instance.
 */
export function bootRuntime(): () => void {
  if (booted || bootHost.__spiceforgeApplyBooted) return () => {};
  booted = true;
  bootHost.__spiceforgeApplyBooted = true;
  try {
    return installPainter();
  } catch (error) {
    // A half-installed painter must not keep claiming the paint: otherwise a
    // later retry is a no-op and every publish is sent to a listener that
    // was never registered.
    stopRuntime();
    throw error;
  }
}

function installPainter(): () => void {
  currentSettings = loadSettings();
  committedSettings = currentSettings;
  applySettings(currentSettings);

  const syncFromWindow = (event: Event) => {
    const payload = (event as CustomEvent<Settings | SettingsBroadcast>).detail;
    if (!payload) return;
    const broadcast =
      typeof payload === "object" && payload !== null && "settings" in payload
        ? (payload as SettingsBroadcast)
        : null;
    const raw = broadcast ? broadcast.settings : payload;
    if (!raw) return;
    // This event crosses bundle boundaries: old/new bundle mixes and other
    // extensions share the window, so repair the payload before it can reach
    // the painter. A partial object must not wedge the runtime.
    let detail: Settings;
    const preview = broadcast?.preview === true;
    try {
      detail = sanitizeSettings(raw);
      applySettings(detail);
    } catch (error) {
      console.warn("[SpiceForge] ignored an invalid settings event", error);
      return;
    }
    currentSettings = detail;
    if (!preview) committedSettings = detail;
    // Draft previews must not activate or remap the global shortcuts.
    if (!preview) syncShortcutOwner();
  };
  // Register each remover before its listener so a throw during a later
  // registration still tears the earlier listener down.
  teardown.push(() => globalThis.removeEventListener?.("spiceforge:settings", syncFromWindow as EventListener));
  globalThis.addEventListener?.("spiceforge:settings", syncFromWindow as EventListener);

  const syncFromStorage = (event: StorageEvent) => {
    if (event.key !== "spiceforge.settings.v1") return;
    currentSettings = loadSettings();
    committedSettings = currentSettings;
    applySettings(currentSettings);
    syncShortcutOwner();
  };
  teardown.push(() => globalThis.removeEventListener?.("storage", syncFromStorage as EventListener));
  globalThis.addEventListener?.("storage", syncFromStorage as EventListener);
  teardown.push(watchArtwork(() => currentSettings ?? loadSettings()));

  const stopSystem = watchSystemTheme(() => {
    if (currentSettings?.autoSystemTheme) applySettings(currentSettings);
  });
  teardown.push(stopSystem);

  return () => stopRuntime();
}

function stopRuntime(): void {
  for (const dispose of teardown) {
    try {
      dispose();
    } catch {
      /* ignore teardown failures */
    }
  }
  teardown = [];
  booted = false;
  bootHost.__spiceforgeApplyBooted = false;
}

/** Dispatches the cross-context change event after a dashboard update. */
export function broadcastSettings(settings: Settings, options: { preview?: boolean } = {}): void {
  globalThis.dispatchEvent?.(
    new CustomEvent("spiceforge:settings", {
      detail: { settings, preview: options.preview === true }
    })
  );
}

/** True when any bundle in this window has booted the styling runtime. */
export function isRuntimeListenerActive(): boolean {
  // Read the flag the painter itself sets. The runtime wrapper also sets
  // `__spiceforgeRuntimeStarted`, but `bootRuntime()` can be called directly
  // (the extension does), and the guard must follow the actual painter.
  return (globalThis as { __spiceforgeApplyBooted?: boolean }).__spiceforgeApplyBooted === true;
}

/**
 * Publishes settings through the one painter that will render them. An active
 * runtime listener paints the broadcast, so this bundle must not also apply;
 * without a listener this bundle paints and there is nothing to duplicate.
 * Every preview, apply and revert path goes through here so no call site has
 * to re-derive that rule.
 */
export function publishSettings(
  next: Settings,
  options: { preview?: boolean; persist?: boolean; commit?: boolean } = {}
): PublishedSettings {
  const viaListener = isRuntimeListenerActive();
  updateRuntimeSettings(next, {
    persist: options.persist,
    commit: options.commit,
    apply: !viaListener
  });
  broadcastSettings(next, { preview: options.preview });
  return { settings: next, viaListener };
}

export interface PublishedSettings {
  settings: Settings;
  viaListener: boolean;
}

/**
 * Whether the dashboard still has to publish a settings state as a preview.
 * A state identical to the last published one needs no repaint, unless the
 * painter changed: a stopped runtime removed the injected stylesheet, and a
 * newly started listener has not seen the current draft yet.
 */
export function shouldPublishPreview(
  next: Settings,
  last: PublishedSettings | null,
  viaListener: boolean = isRuntimeListenerActive()
): boolean {
  if (!last) return true;
  if (last.viaListener !== viaListener) return true;
  return !settingsEqual(next, last.settings);
}

