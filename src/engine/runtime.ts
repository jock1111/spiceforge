/**
 * Extension entry point: boots styling, artwork sync, system-theme following
 * and custom shortcuts, then exposes a small debug/automation surface.
 *
 * Imported by the Spicetify extension bundle and by the dev harness. Deliberately
 * free of React so it can run even if the dashboard fails to mount.
 */
import { APP_ROUTE, APP_VERSION } from "../shared/meta.ts";
import {
  bootRuntime as bootStyleRuntime,
  getCommittedSettings,
  getRuntimeSettings,
  getRuntimeTheme,
  publishSettings,
  reapplyRuntime,
  removeAppliedTheme,
  resolveTheme
} from "./apply.ts";
import { detectEnvironment } from "./environment.ts";
import { installShortcuts, type ShortcutHandler } from "./shortcut-runner.ts";
import { sanitizeSettings, saveSettings } from "./storage.ts";
import type { Settings, ShortcutId, ShortcutMap } from "./types.ts";

export interface SpicetifyPlayerLike {
  togglePlay?: () => void;
  next?: () => void;
  back?: () => void;
  getShuffle?: () => boolean;
  setShuffle?: (value: boolean) => void;
  getRepeat?: () => number;
  setRepeat?: (value: number) => void;
  toggleHeart?: () => void;
  toggleLike?: () => void;
}

export function emitToast(message: string, tone: "success" | "error" | "info" = "info"): void {
  try {
    globalThis.dispatchEvent?.(new CustomEvent("spiceforge:toast", { detail: { message, tone } }));
  } catch {
    /* no DOM: nothing to show */
  }
}

function player(): SpicetifyPlayerLike | null {
  const host = globalThis as { Spicetify?: { Player?: SpicetifyPlayerLike } };
  return host.Spicetify?.Player ?? null;
}

export function runShortcutAction(id: ShortcutId): boolean {
  const host = globalThis as {
    Spicetify?: { Platform?: { History?: { push?: (route: string) => void } } };
  };
  const playback = player();
  try {
    switch (id) {
      case "openDashboard": {
        host.Spicetify?.Platform?.History?.push?.(APP_ROUTE);
        return true;
      }
      case "playPause":
        if (!playback?.togglePlay) throw new Error("Playback controls are unavailable");
        playback.togglePlay();
        return true;
      case "next":
        if (!playback?.next) throw new Error("Playback controls are unavailable");
        playback.next();
        return true;
      case "previous":
        if (!playback?.back) throw new Error("Playback controls are unavailable");
        playback.back();
        return true;
      case "shuffle": {
        if (!playback?.setShuffle) throw new Error("Shuffle is unavailable");
        const current = typeof playback.getShuffle === "function" ? Boolean(playback.getShuffle()) : false;
        playback.setShuffle(!current);
        return true;
      }
      case "repeat": {
        if (!playback?.setRepeat) throw new Error("Repeat is unavailable");
        const current = typeof playback.getRepeat === "function" ? Number(playback.getRepeat()) || 0 : 0;
        playback.setRepeat((current + 1) % 3);
        return true;
      }
      case "like": {
        if (typeof playback?.toggleHeart === "function") {
          playback.toggleHeart();
          return true;
        }
        if (typeof playback?.toggleLike === "function") {
          playback.toggleLike();
          return true;
        }
        throw new Error("Spotify did not expose a like action");
      }
      default:
        return false;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    emitToast(`Shortcut failed — ${message}`, "error");
    return false;
  }
}

let started = false;
// The custom app and the extension are separate bundles, so module-local flags
// cannot prevent both from booting the runtime in the same Spotify window.
const runtimeHost = globalThis as {
  __spiceforgeRuntimeStarted?: boolean;
  __spiceforgeShortcutRecording?: boolean;
  __spiceforgeShortcuts?: { sync: () => void };
};
let stopStyles: (() => void) | null = null;
let stopShortcuts: (() => void) | null = null;
let shortcutsInstalled = false;

/** Shared by both bundles: the dashboard may not be the shortcut owner. */
export function setShortcutRecording(value: boolean): void {
  runtimeHost.__spiceforgeShortcutRecording = value;
}

export function getActiveShortcutMap(): ShortcutMap {
  return getCommittedSettings().shortcuts;
}

function syncShortcuts(): void {
  const settings = getCommittedSettings();
  const wanted = settings.mods.shortcuts;
  if (wanted && !shortcutsInstalled) {
    const handler: ShortcutHandler = (id) => runShortcutAction(id);
    stopShortcuts = installShortcuts({
      getMap: () => getActiveShortcutMap(),
      onAction: handler,
      isSuspended: () => runtimeHost.__spiceforgeShortcutRecording === true
    });
    shortcutsInstalled = true;
  } else if (!wanted && shortcutsInstalled) {
    stopShortcuts?.();
    stopShortcuts = null;
    shortcutsInstalled = false;
  }
}

export interface CommitResult {
  settings: Settings;
  persisted: boolean;
  viaListener: boolean;
}

/** Saves, applies and notifies every other embedding context in this window. */
export function commitSettings(next: Settings): CommitResult {
  const clean = sanitizeSettings(next);
  clean.updatedAt = Date.now();
  const persisted = saveSettings(clean);
  // One paint: the runtime listener when it is active, otherwise this bundle.
  const published = publishSettings(clean, { commit: true });
  // The extension usually owns the single global keydown listener. Sync that
  // owner instead of installing a second listener in this bundle.
  const owner = runtimeHost.__spiceforgeShortcuts;
  if (owner) owner.sync();
  else syncShortcuts();
  return { settings: clean, persisted, viaListener: published.viaListener };
}

export interface SpiceForgeRuntimeApi {
  version: string;
  route: string;
  getSettings: () => Settings;
  getTheme: () => ReturnType<typeof resolveTheme>;
  setSettings: (next: Settings) => Settings;
  apply: () => void;
  environment: () => ReturnType<typeof detectEnvironment>;
  shortcuts: () => Record<ShortcutId, string>;
  stop: () => void;
}

export function startRuntime(): void {
  if (started || runtimeHost.__spiceforgeRuntimeStarted) return;
  started = true;
  runtimeHost.__spiceforgeRuntimeStarted = true;
  try {
    stopStyles = bootStyleRuntime();
  } catch (error) {
    started = false;
    runtimeHost.__spiceforgeRuntimeStarted = false;
    throw error;
  }
  runtimeHost.__spiceforgeShortcuts = { sync: syncShortcuts };
  syncShortcuts();

  // Toast requests are already delivered to the dashboard by store.ts. Re-
  // dispatching them here would loop forever, so the runtime only broadcasts.
  const api: SpiceForgeRuntimeApi = {
    version: APP_VERSION,
    route: APP_ROUTE,
    getSettings: () => getRuntimeSettings(),
    getTheme: () => getRuntimeTheme(),
    setSettings: (next: Settings) => commitSettings(next).settings,
    apply: () => reapplyRuntime(),
    environment: () => detectEnvironment(),
    shortcuts: () => ({ ...getRuntimeSettings().shortcuts }),
    stop: () => stopRuntime()
  };
  (globalThis as { SpiceForgeRuntime?: SpiceForgeRuntimeApi }).SpiceForgeRuntime = api;
}

function stopRuntime(): void {
  if (!started) return;
  stopStyles?.();
  removeAppliedTheme();
  stopShortcuts?.();
  stopStyles = null;
  stopShortcuts = null;
  shortcutsInstalled = false;
  started = false;
  runtimeHost.__spiceforgeRuntimeStarted = false;
  runtimeHost.__spiceforgeShortcutRecording = false;
  if (runtimeHost.__spiceforgeShortcuts?.sync === syncShortcuts) {
    delete runtimeHost.__spiceforgeShortcuts;
  }
  delete (globalThis as { SpiceForgeRuntime?: SpiceForgeRuntimeApi }).SpiceForgeRuntime;
}
