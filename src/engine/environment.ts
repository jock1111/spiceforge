/**
 * Compatibility detection. SpiceForge never guesses silently: the dashboard
 * shows which Spotify surfaces were found and which selectors are missing.
 */
import { getSpicetify } from "./apply.ts";
import type { EnvironmentInfo, LandmarkMap } from "./types.ts";

export const LANDMARK_SELECTORS: Record<keyof LandmarkMap, string[]> = {
  mainView: [".Root__main-view", "#main", ".main-view-container"],
  navBar: [".Root__nav-bar", ".main-yourLibraryX-library"],
  player: [".Root__now-playing-bar", ".main-nowPlayingBar-nowPlayingBar"],
  topBar: [".Root__top-bar", ".main-topBar-container"],
  rightSidebar: [".Root__right-sidebar", ".main-nowPlayingView-nowPlayingView"],
  trackList: [".main-trackList-trackListRow", "[data-testid='tracklist-row']"]
};

export const LANDMARK_LABELS: Record<keyof LandmarkMap, string> = {
  mainView: "Main view",
  navBar: "Sidebar",
  player: "Player bar",
  topBar: "Top bar",
  rightSidebar: "Right panel",
  trackList: "Track lists"
};

export function detectLandmarks(): LandmarkMap {
  const result: LandmarkMap = {
    mainView: false,
    navBar: false,
    player: false,
    topBar: false,
    rightSidebar: false,
    trackList: false
  };
  if (typeof document === "undefined") return result;
  for (const key of Object.keys(LANDMARK_SELECTORS) as (keyof LandmarkMap)[]) {
    result[key] = LANDMARK_SELECTORS[key].some((selector) => {
      try {
        return Boolean(document.querySelector(selector));
      } catch {
        return false;
      }
    });
  }
  return result;
}

function readString(source: unknown, key: string): string | null {
  if (!source || typeof source !== "object") return null;
  const value = (source as Record<string, unknown>)[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function readSpicetifyVersion(): string | null {
  const spicetify = getSpicetify();
  if (!spicetify) return null;
  const fromConfig = readString(spicetify.Config, "version");
  if (fromConfig) return fromConfig;
  const fromRoot = readString(spicetify, "version");
  if (fromRoot) return fromRoot;
  const patched = document?.querySelector?.("script[src*='xpui']");
  return patched?.getAttribute("data-spicetify-version") ?? null;
}

export function readSpotifyVersion(): string | null {
  if (typeof navigator !== "undefined") {
    const match = /Spotify\/[\d.]+/i.exec(navigator.userAgent);
    if (match) return match[0].replace(/^Spotify\//i, "");
  }
  if (typeof document !== "undefined") {
    const meta = document.querySelector("meta[name='spotify-version']");
    const value = meta?.getAttribute("content");
    if (value) return value;
  }
  const config = getSpicetify()?.Config;
  return readString(config, "spotify-version") ?? readString(config, "version");
}

export function versionMajor(version: string | null): number | null {
  if (!version) return null;
  const match = /(\d+)\.(\d+)/.exec(version);
  if (!match) return null;
  return Number.parseInt(match[1]!, 10) * 1000 + Number.parseInt(match[2]!, 10);
}

export function detectEnvironment(): EnvironmentInfo {
  const spicetify = getSpicetify();
  const inSpotify = Boolean(spicetify && document?.querySelector?.(".Root"));
  return {
    demo: !inSpotify,
    inSpotify,
    spicetifyVersion: readSpicetifyVersion(),
    spotifyVersion: readSpotifyVersion(),
    landmarks: detectLandmarks()
  };
}

export interface SupportSummary {
  level: "supported" | "partial" | "unknown" | "demo";
  headline: string;
  notes: string[];
}

export function summarizeSupport(environment: EnvironmentInfo): SupportSummary {
  if (environment.demo) {
    return {
      level: "demo",
      headline: "Preview mode — changes are not sent to a running Spotify client",
      notes: [
        "This window is the SpiceForge development harness, not Spotify.",
        "Everything you configure here is saved to the same storage keys the Spicetify app reads."
      ]
    };
  }

  const notes: string[] = [];
  const missing = (Object.keys(environment.landmarks) as (keyof LandmarkMap)[]).filter(
    (key) => !environment.landmarks[key]
  );

  if (!environment.spicetifyVersion) {
    notes.push("Spicetify version could not be read. Older Spicetify builds may not expose the platform APIs SpiceForge uses.");
  }
  if (missing.length) {
    notes.push(
      `These surfaces were not found: ${missing.join(", ")}. Styles that target them will simply do nothing.`
    );
  }
  if (!environment.spotifyVersion) {
    notes.push("Spotify version is unknown; the installer will still verify your installation before patching.");
  }

  const major = versionMajor(environment.spotifyVersion);
  if (major !== null && major < 1002) {
    notes.push("This Spotify build is older than the versions SpiceForge 1.0 was written against (1.2.x).");
  }

  if (!notes.length) {
    return {
      level: "supported",
      headline: `Connected to Spotify ${environment.spotifyVersion ?? ""}`.trim(),
      notes: ["All expected Spotify surfaces were found."]
    };
  }

  return {
    level: missing.length >= 3 ? "unknown" : "partial",
    headline: "Connected, with caveats",
    notes
  };
}

export function landmarkRows(environment: EnvironmentInfo): { label: string; ok: boolean }[] {
  return (Object.keys(environment.landmarks) as (keyof LandmarkMap)[]).map((key) => ({
    label: LANDMARK_LABELS[key],
    ok: environment.landmarks[key]
  }));
}
