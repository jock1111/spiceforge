import type { ModDefinition, ModGroup, ModId, ModSettings } from "./types.ts";

export const MOD_GROUPS: ModGroup[] = ["Interface", "Player", "Library", "Motion", "Input"];

export const MODS: ModDefinition[] = [
  {
    id: "compact",
    name: "Compact interface",
    summary: "Fit more music on screen with denser rows and padding.",
    description:
      "Tightens track rows, cards and page headers without shrinking text. Pairs well with the density slider in the theme studio.",
    group: "Interface",
    icon: "layers",
    badge: "popular",
    probes: [".main-trackList-trackListRow"]
  },
  {
    id: "sidebar",
    name: "Refined sidebar",
    summary: "Compact navigation with a tinted, pill-shaped active item.",
    description:
      "Uses Spotify's sidebar width variable plus peppy active states and cleaner hover surfaces. The exact sidebar width slider lives in the theme studio.",
    group: "Interface",
    icon: "sidebar",
    probes: [".Root__nav-bar", ".Root__globalNav"]
  },
  {
    id: "hideTopBar",
    name: "Hide top bar",
    summary: "Reclaim the header strip above your library.",
    description:
      "Removes Spotify's top bar for a cleaner canvas. SpiceForge stays reachable from the sidebar and the Ctrl+Alt+F shortcut.",
    group: "Interface",
    icon: "eye-off",
    badge: "new",
    probes: [".Root__top-bar", ".main-topBar-container"],
    caveat: "The top-bar selector can change when Spotify ships a navigation redesign."
  },
  {
    id: "hideRightSidebar",
    name: "Hide right panel",
    summary: "Close the now-playing / queue side panel for a wider library.",
    description:
      "Gives the main view the full window width. Toggle the mod off to bring Spotify's own right panel back.",
    group: "Interface",
    icon: "panel-right",
    probes: [".Root__right-sidebar", ".main-nowPlayingView-nowPlayingView"]
  },
  {
    id: "hideNowPlaying",
    name: "Hide now-playing bar",
    summary: "A distraction-free view with the whole bottom bar gone.",
    description:
      "Hides the persistent player bar. You can restore it at any time from Mods & features in the SpiceForge dashboard.",
    group: "Interface",
    icon: "play-bar",
    probes: [".Root__now-playing-bar", ".main-nowPlayingBar-nowPlayingBar"]
  },
  {
    id: "hideLyrics",
    name: "Hide lyrics button",
    summary: "Remove the lyrics action from the player controls.",
    description:
      "Declutters the bottom-right controls. Spotify can still show lyrics from a track's context menu.",
    group: "Interface",
    icon: "music",
    probes: [".main-lyricsButton-button", "[data-testid='lyrics-button']"]
  },
  {
    id: "miniPlayer",
    name: "Floating mini-player",
    summary: "Turn the player bar into a floating glass control deck.",
    description:
      "Adds breathing room, a rounded surface and a soft shadow around Spotify's player, matching your theme radius, blur and transparency.",
    group: "Player",
    icon: "mini-player",
    badge: "popular",
    probes: [".Root__now-playing-bar", ".main-nowPlayingBar-nowPlayingBar"],
    caveat: "The player is a layout anchor in Spotify; large future redesigns may need new selectors."
  },
  {
    id: "fullscreenPlus",
    name: "Cinematic fullscreen",
    summary: "A calmer fullscreen player with a glowing artwork stage.",
    description:
      "Applies only while Spotify's fullscreen player is open: deeper artwork shadows, a themed glow and simplified chrome.",
    group: "Player",
    icon: "fullscreen",
    caveat: "Fullscreen internals change more often than the main app; this is intentionally a light-touch style."
  },
  {
    id: "progressBar",
    name: "Signature progress bar",
    summary: "A taller gradient seek bar with a visible thumb.",
    description:
      "Gradients the played portion with your accent colours and enlarges it on hover. Applies to the main player and fullscreen view.",
    group: "Player",
    icon: "progress",
    probes: [".playback-bar", "[data-testid='progress-bar']"]
  },
  {
    id: "artworkBackdrop",
    name: "Artwork backdrop",
    summary: "Blur the current cover art behind your library.",
    description:
      "Uses the current album art URL as a dimmed, blurred background. Updates on every track change and respects your solid or gradient base.",
    group: "Player",
    icon: "image",
    badge: "new",
    probes: [".Root__main-view"],
    caveat: "The backdrop is CSS-only and inherits the cover image's CORS behavior; it never reads audio or DRM data."
  },
  {
    id: "playlistPlus",
    name: "Playlist glow-up",
    summary: "Hover lifts, accent indexes and richer track rows.",
    description:
      "Adds a subtle accent wash on hover, accent track numbers and artwork that follows your selected artwork shape.",
    group: "Library",
    icon: "list",
    probes: [".main-trackList-trackListRow"]
  },
  {
    id: "artworkGlow",
    name: "Artwork glow",
    summary: "Lift album and playlist covers off the canvas.",
    description:
      "Adds a themed shadow and edge light behind cover art on cards, headers and playlist rows.",
    group: "Library",
    icon: "sparkles",
    probes: [".main-card-card"]
  },
  {
    id: "motion",
    name: "Subtle motion",
    summary: "Polished hover transitions and gentle entrance motion.",
    description:
      "Adds short, tasteful transitions to cards, rows and controls. Automatically disabled when Windows' reduced-motion preference is on.",
    group: "Motion",
    icon: "zap",
    badge: "new"
  },
  {
    id: "shortcuts",
    name: "Custom keyboard shortcuts",
    summary: "Control SpiceForge and playback without leaving the keyboard.",
    description:
      "Enables the shortcut map on the Shortcuts page. Chord recording, conflict checking and reset are built in.",
    group: "Input",
    icon: "keyboard",
    probes: [".Root__main-view"],
    caveat: "Shortcuts are ignored while typing in search fields and dialogs. Some actions use Spotify control buttons."
  }
];

export function getMod(id: ModId): ModDefinition {
  return MODS.find((mod) => mod.id === id) ?? MODS[0]!;
}

export const DEFAULT_MODS: ModSettings = {
  compact: false,
  miniPlayer: false,
  fullscreenPlus: false,
  artworkBackdrop: false,
  progressBar: false,
  sidebar: false,
  hideTopBar: false,
  hideRightSidebar: false,
  hideNowPlaying: false,
  hideLyrics: false,
  playlistPlus: false,
  artworkGlow: false,
  motion: false,
  shortcuts: false
};
