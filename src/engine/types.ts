export type ThemeMood = "dark" | "light";
export type BackgroundKind = "solid" | "gradient" | "image";
export type ArtStyle = "rounded" | "square" | "circle" | "soft";
export type PlayButtonStyle = "circle" | "rounded" | "pill" | "glow";
export type SidebarStyle = "default" | "floating" | "flat" | "contrast";

export interface ThemeColors {
  text: string;
  subtext: string;
  main: string;
  mainElevated: string;
  highlight: string;
  highlightElevated: string;
  sidebar: string;
  player: string;
  card: string;
  shadow: string;
  selectedRow: string;
  button: string;
  buttonActive: string;
  buttonDisabled: string;
  tabActive: string;
  notification: string;
  notificationError: string;
  misc: string;
}

export interface BackgroundConfig {
  kind: BackgroundKind;
  color: string;
  from: string;
  to: string;
  angle: number;
  imageUrl: string;
  dim: number;
  blur: number;
}

export interface SidebarConfig {
  style: SidebarStyle;
  width: number;
  opacity: number;
  tint: boolean;
}

export interface ThemeStyle {
  fontFamily: string;
  fontScale: number;
  radius: number;
  transparency: number;
  blur: number;
  density: number;
  letterSpacing: number;
  background: BackgroundConfig;
  artStyle: ArtStyle;
  playButton: PlayButtonStyle;
  sidebar: SidebarConfig;
}

export interface ThemeConfig {
  presetId: string;
  name: string;
  mood: ThemeMood;
  colors: ThemeColors;
  style: ThemeStyle;
  updatedAt: number;
}

export interface ThemePreset {
  id: string;
  name: string;
  tagline: string;
  description: string;
  mood: ThemeMood;
  tags: string[];
  author: string;
  systemPair?: string;
  colors: ThemeColors;
  style: ThemeStyle;
}

export interface SavedTheme {
  id: string;
  name: string;
  createdAt: number;
  theme: ThemeConfig;
}

export const MOD_IDS = [
  "compact",
  "miniPlayer",
  "fullscreenPlus",
  "artworkBackdrop",
  "progressBar",
  "sidebar",
  "hideTopBar",
  "hideRightSidebar",
  "hideNowPlaying",
  "hideLyrics",
  "playlistPlus",
  "artworkGlow",
  "motion",
  "shortcuts"
] as const;

export type ModId = (typeof MOD_IDS)[number];
export type ModGroup = "Interface" | "Player" | "Library" | "Motion" | "Input";
export type ModBadge = "popular" | "new" | "experimental";

export interface ModDefinition {
  id: ModId;
  name: string;
  summary: string;
  description: string;
  group: ModGroup;
  icon: string;
  badge?: ModBadge;
  /** Selectors used to verify that Spotify still exposes the surface this mod styles. */
  probes?: string[];
  caveat?: string;
}

export const SHORTCUT_IDS = [
  "openDashboard",
  "playPause",
  "next",
  "previous",
  "shuffle",
  "repeat",
  "like"
] as const;

export type ShortcutId = (typeof SHORTCUT_IDS)[number];

export interface ShortcutDefinition {
  id: ShortcutId;
  name: string;
  description: string;
  fallback: string;
}

export type ModSettings = Record<ModId, boolean>;
export type ShortcutMap = Record<ShortcutId, string>;

export interface Settings {
  schemaVersion: 1;
  enabled: boolean;
  autoSystemTheme: boolean;
  activeTheme: ThemeConfig;
  mods: ModSettings;
  shortcuts: ShortcutMap;
  updatedAt: number;
}

export interface LandmarkMap {
  mainView: boolean;
  navBar: boolean;
  player: boolean;
  topBar: boolean;
  rightSidebar: boolean;
  trackList: boolean;
}

export interface EnvironmentInfo {
  demo: boolean;
  inSpotify: boolean;
  spicetifyVersion: string | null;
  spotifyVersion: string | null;
  landmarks: LandmarkMap;
}

export interface ExportEnvelope {
  app: "SpiceForge";
  schemaVersion: 1;
  kind: "theme" | "settings" | "themes";
  exportedAt: number;
  theme?: ThemeConfig;
  settings?: Settings;
  themes?: SavedTheme[];
}
