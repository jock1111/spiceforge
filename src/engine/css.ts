/**
 * Theme compiler.
 *
 * Spicetify reads `--spice-*` custom properties, while the current Spotify
 * client also paints itself from Encore tokens (`--background-*`, `--text-*`).
 * SpiceForge emits both, so a generated theme looks identical whether the
 * component uses Spicetify's classic variables or Encore's newer tokens.
 */
import { APP_VERSION } from "../shared/meta.ts";
import { darken, isDarkColor, mix, rgba, rgbTriplet } from "./color.ts";
import { sanitizeImageUrl } from "./storage.ts";
import type { ModSettings, ThemeConfig, ThemeColors, ThemeStyle } from "./types.ts";

export const STYLE_ELEMENT_ID = "spiceforge-theme-style";
export const BACKDROP_ELEMENT_ID = "spiceforge-backdrop";
export const ROOT_ATTRIBUTE = "data-spiceforge";

function kebab(value: string): string {
  return value.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`);
}

/** `#aabbcc` -> `170, 187, 204` for `rgb(var(--spice-rgb-main))` consumers. */
export function colorTokens(colors: ThemeColors): Record<string, string> {
  const tokens: Record<string, string> = {};
  for (const [key, value] of Object.entries(colors)) {
    tokens[`--spice-${kebab(key)}`] = value;
    tokens[`--spice-rgb-${kebab(key)}`] = rgbTriplet(value);
  }
  return tokens;
}

export function encoreTokens(colors: ThemeColors): Record<string, string> {
  const c = colors;
  const dark = isDarkColor(c.main);
  return {
    "--background-base": c.main,
    "--background-highlight": c.highlight,
    "--background-press": darken(c.main, 0.18),
    "--background-elevated-base": c.mainElevated,
    "--background-elevated-highlight": c.highlightElevated,
    "--background-elevated-press": darken(c.mainElevated, 0.12),
    "--background-tinted-base": rgba(c.text, dark ? 0.08 : 0.06),
    "--background-tinted-highlight": rgba(c.text, dark ? 0.13 : 0.1),
    "--background-tinted-press": rgba(c.text, dark ? 0.18 : 0.14),
    "--background-unsafe-for-small-text-base": c.main,
    "--background-unsafe-for-small-text-highlight": c.mainElevated,
    "--background-unsafe-for-small-text-press": darken(c.main, 0.1),
    "--text-base": c.text,
    "--text-subdued": c.subtext,
    "--text-bright-accent": c.button,
    "--text-negative": "#f15e6c",
    "--text-warning": "#ffa42b",
    "--text-positive": "#1ed760",
    "--text-announcement": "#539df5",
    "--essential-base": c.text,
    "--essential-subdued": c.subtext,
    "--essential-bright-accent": c.button,
    "--essential-negative": "#f15e6c",
    "--essential-warning": "#ffa42b",
    "--essential-positive": "#1ed760",
    "--essential-announcement": "#539df5",
    "--decorative-base": c.text,
    "--decorative-subdued": dark ? mix(c.main, c.text, 0.16) : mix(c.main, "#000000", 0.16),
    "--spice-text": c.text,
    "--spice-subtext": c.subtext,
    "--spice-main": c.main,
    "--spice-sidebar": c.sidebar,
    "--spice-player": c.player,
    "--spice-card": c.card,
    "--spice-shadow": c.shadow,
    "--spice-button": c.button,
    "--spice-button-active": c.buttonActive,
    "--spice-button-disabled": c.buttonDisabled,
    "--spice-notification": c.notification,
    "--spice-notification-error": c.notificationError,
    "--spice-misc": c.misc,
    "--spice-selected-row": c.selectedRow,
    "--spice-tab-active": c.tabActive,
    "--spice-highlight": c.highlight,
    "--spice-highlight-elevated": c.highlightElevated,
    "--spice-main-elevated": c.mainElevated
  };
}

export function themeVariables(theme: ThemeConfig): Record<string, string> {
  const style = theme.style;
  return {
    ...colorTokens(theme.colors),
    ...encoreTokens(theme.colors),
    "--spice-font-family": style.fontFamily,
    "--encore-body-font-stack": style.fontFamily,
    "--encore-title-font-stack": style.fontFamily,
    "--sf-font": style.fontFamily,
    "--sf-font-scale": String(style.fontScale),
    "--sf-radius": `${style.radius}px`,
    "--sf-radius-sm": `${Math.max(2, Math.round(style.radius * 0.6))}px`,
    "--sf-radius-lg": `${Math.round(style.radius * 1.6)}px`,
    "--sf-transparency": String(style.transparency),
    "--sf-blur": `${style.blur}px`,
    "--sf-density": String(style.density),
    "--sf-letter-spacing": `${style.letterSpacing}em`,
    "--sf-sidebar-width": `${style.sidebar.width}px`,
    "--sf-art-radius":
      style.artStyle === "square"
        ? "2px"
        : style.artStyle === "circle"
          ? "50%"
          : style.artStyle === "soft"
            ? `${style.radius + 8}px`
            : "var(--sf-radius)",
    "--sf-play-radius":
      style.playButton === "circle"
        ? "50%"
        : style.playButton === "pill"
          ? "999px"
          : "var(--sf-radius)",
    "--sf-glow": style.playButton === "glow" ? `0 0 26px ${rgba(theme.colors.button, 0.45)}` : "none",
    "--sf-shadow": `0 18px 46px -22px ${rgba(theme.colors.shadow, 0.9)}`,
    "--sf-surface": rgba(theme.colors.card, 1 - style.transparency / 100),
    "--sf-surface-solid": theme.colors.card,
    "--sf-sidebar-surface": rgba(
      theme.colors.sidebar,
      style.sidebar.tint ? (1 - style.transparency / 100) * (style.sidebar.opacity / 100) : 1
    ),
    "--sf-player-surface": rgba(theme.colors.player, 1 - style.transparency / 100),
    "--sf-border": rgba(theme.colors.text, isDarkColor(theme.colors.main) ? 0.09 : 0.1),
    "--sf-hover": rgba(theme.colors.text, isDarkColor(theme.colors.main) ? 0.06 : 0.05),
    "--sf-accent-soft": rgba(theme.colors.button, 0.14),
    "--sf-accent-glow": rgba(theme.colors.button, 0.34)
  };
}

function declarations(tokens: Record<string, string>, indent = "  "): string {
  return Object.entries(tokens)
    .map(([key, value]) => `${indent}${key}: ${value};`)
    .join("\n");
}

function backgroundDeclarations(style: ThemeStyle): string {
  const bg = style.background;
  if (bg.kind === "gradient") {
    return [
      `background-color: ${bg.from} !important;`,
      `background-image: linear-gradient(${bg.angle}deg, ${bg.from} 0%, ${bg.to} 100%) !important;`,
      "background-attachment: fixed !important;"
    ].join("\n  ");
  }
    if (bg.kind === "image") {
    const url = sanitizeImageUrl(bg.imageUrl);
    if (!url) {
      return `background-color: ${bg.color} !important;`;
    }
    // The image itself is painted by backgroundLayer() so it can be blurred
    // without blurring the library content on top of it.
    return `background-color: ${bg.color} !important;\n  background-image: none !important;`;
  }

  return `background-color: ${bg.color} !important;\n  background-image: none !important;`;
}

/** Paints a user image behind the main view and applies the blur control. */
function backgroundLayer(style: ThemeStyle): string {
  const bg = style.background;
  if (bg.kind !== "image") return "";
  const url = sanitizeImageUrl(bg.imageUrl);
  if (!url) return "";
  const dim = Math.min(0.9, Math.max(0, bg.dim / 100));
  const blur = Math.min(40, Math.max(0, Number.isFinite(bg.blur) ? bg.blur : 0));
  return `
.Root__main-view {
  overflow: hidden;
}

.Root__main-view::before {
  content: "";
  position: absolute;
  inset: ${blur > 0 ? "-6%" : "0"};
  z-index: 0;
  pointer-events: none;
  background-image: linear-gradient(${rgba("#000000", dim)}, ${rgba("#000000", dim)}), url("${url.replace(/"/g, "%22")}");
  background-size: cover;
  background-position: center center;
  background-repeat: no-repeat;
  filter: blur(${blur}px);
  transform: ${blur > 0 ? "scale(1.04)" : "none"};
}`;
}

function layoutCss(theme: ThemeConfig): string {
  const style = theme.style;
  const colors = theme.colors;
  const dark = isDarkColor(colors.main);
  const blur = style.blur > 0 ? `backdrop-filter: blur(${style.blur}px) saturate(1.25);` : "";
  const artRadius = `var(--sf-art-radius)`;

  return `
/* ---------- canvas ---------- */
html {
  font-size: calc(100% * var(--sf-font-scale));
  letter-spacing: var(--sf-letter-spacing);
}

body,
.Root,
#main {
  font-family: var(--sf-font) !important;
  color: var(--spice-text);
}

body {
  background-color: var(--spice-main) !important;
}

.Root__top-container {
  background-color: transparent !important;
}

.Root__main-view {
  ${backgroundDeclarations(style)}
  color: var(--spice-text);
  position: relative;
}
${backgroundLayer(style)}

.Root__main-view > *:not(#${BACKDROP_ELEMENT_ID}) {
  position: relative;
  z-index: 1;
}

.Root__main-view .main-view-container__scroll-node,
.Root__main-view .main-view-container__scroll-node-child {
  background-color: transparent !important;
}

.Root__nav-bar,
.Root__nav-bar > div,
.Root__nav-bar .main-yourLibraryX-libraryContainer {
  ${blur}
  background-color: var(--sf-sidebar-surface) !important;
  color: var(--spice-sidebar-text, var(--spice-text));
}

.Root__now-playing-bar,
.Root__now-playing-bar > div {
  ${blur}
  background-color: var(--sf-player-surface) !important;
  border-top: 1px solid var(--sf-border);
}

.Root__top-bar,
.Root__top-bar > div {
  ${blur}
  background-color: var(--sf-surface) !important;
  border-bottom: 1px solid var(--sf-border);
}

.Root__right-sidebar,
.Root__right-sidebar > div {
  ${blur}
  background-color: var(--sf-surface) !important;
}

/* ---------- surfaces ---------- */
.main-card-card,
.main-entityHeader-container .main-entityHeader-headerText,
.main-playlistEditDetailsModal-container,
.main-trackCreditsModal-container,
.main-contextMenu-menu,
.main-shelf-card,
[data-testid="card-click-handler"] {
  border-radius: var(--sf-radius);
}

.main-card-card {
  background-color: var(--sf-surface) !important;
  border: 1px solid var(--sf-border);
  transition: background-color 0.18s ease, box-shadow 0.18s ease;
}

.main-card-card:hover {
  background-color: ${rgba(colors.text, dark ? 0.09 : 0.06)} !important;
  box-shadow: var(--sf-shadow);
}

.main-card-card .main-card-cardMetadata {
  color: var(--spice-text);
}

.main-card-header,
.main-entityHeader-container,
.main-entityHeader-imageContainer {
  background: transparent !important;
}

.main-entityHeader-gradient {
  background: linear-gradient(transparent 0%, var(--spice-main) 92%) !important;
}

.main-entityHeader-title,
.main-entityHeader-subtitle,
.main-shelf-header,
.main-shelf-subHeader {
  color: var(--spice-text) !important;
}

/* ---------- artwork ---------- */
.main-card-imageContainer img,
.main-card-card img,
.main-trackList-rowImage,
.main-trackList-rowImage img,
.main-image-image,
.main-entityHeader-image,
[data-testid="cover-art-image"],
[data-testid="card-image"] {
  border-radius: ${artRadius} !important;
  overflow: hidden;
}

/* ---------- play buttons ---------- */
.main-playButton-PlayButton,
[data-testid="play-button"],
.main-playPauseButton-button,
.main-playButton-PlayButton button {
  border-radius: var(--sf-play-radius) !important;
  box-shadow: var(--sf-glow);
  background-color: var(--spice-button) !important;
  color: ${isDarkColor(colors.button) ? "#ffffff" : "#000000"} !important;
  transition: transform 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
}

.main-playButton-PlayButton:hover,
[data-testid="play-button"]:hover {
  background-color: var(--spice-button-active) !important;
  transform: scale(1.04);
}

button[data-testid="control-button-playpause"],
.main-playPauseButton-button {
  color: var(--spice-text) !important;
}

/* ---------- rows ---------- */
.main-trackList-trackListRow {
  height: calc(56px * var(--sf-density));
  border-radius: var(--sf-radius-sm);
}

.main-trackList-trackListRow:hover {
  background-color: var(--sf-hover) !important;
}

.main-trackList-trackListRow.main-trackList-selected {
  background-color: var(--sf-accent-soft) !important;
}

.main-trackList-rowTitle,
.main-trackList-rowSubTitle,
.main-trackList-rowPlayCount,
.main-trackList-rowDuration {
  color: var(--spice-text);
}

.main-trackList-rowSubTitle {
  color: var(--spice-subtext) !important;
}

.main-trackList-trackListHeaderRow {
  color: var(--spice-subtext);
  border-bottom: 1px solid var(--sf-border) !important;
}

/* ---------- navigation ---------- */
.Root__nav-bar .main-yourLibraryX-navLink,
.Root__nav-bar .main-yourLibraryX-listItem {
  border-radius: var(--sf-radius-sm);
}

.Root__nav-bar .main-yourLibraryX-navLinkActive,
.Root__nav-bar [aria-current="page"] {
  background-color: var(--spice-tab-active) !important;
  color: var(--spice-text) !important;
}

.Root__nav-bar .main-yourLibraryX-header,
.Root__nav-bar .main-yourLibraryX-filterArea {
  background-color: transparent !important;
}

/* ---------- text + controls ---------- */
a,
.main-type-balladBold,
.main-type-ballad,
.main-type-finale {
  color: inherit;
}

input,
textarea,
select {
  font-family: var(--sf-font);
}

.main-search-searchBar,
.main-searchInput-searchInput {
  border-radius: var(--sf-play-radius);
  background-color: ${rgba(colors.text, dark ? 0.08 : 0.06)} !important;
  border: 1px solid var(--sf-border);
}

.main-searchInput-searchInput::placeholder {
  color: var(--spice-subtext);
}

/* ---------- sidebar widths + styles ---------- */
.Root__nav-bar {
  width: var(--sf-sidebar-width) !important;
  min-width: var(--sf-sidebar-width) !important;
  max-width: var(--sf-sidebar-width) !important;
  --left-sidebar-width: var(--sf-sidebar-width);
}

.main-yourLibraryX-library {
  padding-inline: 6px;
}

${
  style.sidebar.style === "floating"
    ? `.Root__nav-bar {
  margin: 8px 0 8px 8px;
  border-radius: var(--sf-radius-lg);
  border: 1px solid var(--sf-border);
  box-shadow: var(--sf-shadow);
  overflow: hidden;
}
.Root__main-view { border-radius: var(--sf-radius-lg); margin: 8px 8px 8px 0; overflow: hidden; }
.Root__now-playing-bar { margin: 0 8px 8px; border-radius: var(--sf-radius-lg); border-top: none; }`
    : ""
}

${
  style.sidebar.style === "flat"
    ? `.Root__nav-bar { border-right: 1px solid var(--sf-border); border-radius: 0; }
.Root__nav-bar .main-yourLibraryX-navLink,
.Root__nav-bar .main-yourLibraryX-listItem { border-radius: 0; }`
    : ""
}

${
  style.sidebar.style === "contrast"
    ? `.Root__nav-bar { background-color: ${darken(colors.sidebar, dark ? 0.18 : 0.06)} !important; }
.Root__nav-bar .main-yourLibraryX-navItem { border-left: 2px solid transparent; }
.Root__nav-bar .main-yourLibraryX-navItem:has([aria-current="page"]) { border-left-color: var(--spice-button); }`
    : ""
}

/* ---------- scrollbars ---------- */
* {
  scrollbar-color: ${rgba(colors.text, 0.24)} transparent;
}
*::-webkit-scrollbar { width: 10px; height: 10px; }
*::-webkit-scrollbar-track { background: transparent; }
*::-webkit-scrollbar-thumb {
  background: ${rgba(colors.text, 0.2)};
  border-radius: 999px;
  border: 2px solid transparent;
  background-clip: content-box;
}
*::-webkit-scrollbar-thumb:hover { background: ${rgba(colors.text, 0.34)}; background-clip: content-box; }
`;
}

function modCss(theme: ThemeConfig, mods: ModSettings): string {
  const colors = theme.colors;
  const style = theme.style;
  const blocks: string[] = [];

  if (mods.compact) {
    blocks.push(`/* compact */
.main-trackList-trackListRow { height: calc(46px * var(--sf-density)) !important; }
.main-card-card { padding: 10px !important; }
.main-shelf-header { margin-bottom: 8px !important; }
.main-entityHeader-container { padding-bottom: 12px !important; }
.main-trackList-trackListHeaderRow { height: 30px !important; }`);
  }

  if (mods.sidebar) {
    blocks.push(`/* refined sidebar */
.Root__nav-bar {
  width: var(--sf-sidebar-width) !important;
  min-width: 180px !important;
}
.Root__nav-bar .main-yourLibraryX-navLink,
.Root__nav-bar .main-yourLibraryX-listItem > div,
.Root__nav-bar [data-testid="navlink"] {
  border-radius: 999px !important;
  transition: background-color 0.16s ease, color 0.16s ease;
}
.Root__nav-bar .main-yourLibraryX-navLink:hover,
.Root__nav-bar .main-yourLibraryX-listItem > div:hover,
.Root__nav-bar [data-testid="navlink"]:hover {
  background-color: var(--sf-hover) !important;
}
.Root__nav-bar .main-yourLibraryX-navLinkActive,
.Root__nav-bar .main-globalNav-navLinkActive,
.Root__nav-bar [aria-current="page"] {
  background-color: var(--sf-accent-soft) !important;
  color: var(--spice-button) !important;
}`);
  }

  if (mods.miniPlayer) {
    blocks.push(`/* floating mini player */
.Root__now-playing-bar {
  margin: 6px 10px 10px !important;
  border-radius: var(--sf-radius-lg) !important;
  border: 1px solid var(--sf-border) !important;
  box-shadow: var(--sf-shadow) !important;
  overflow: hidden;
}
.Root__now-playing-bar > div { background-color: var(--sf-player-surface) !important; }`);
  }

  if (mods.hideTopBar) {
    blocks.push(`/* hide top bar */
.Root__top-bar,
.main-topBar-container,
[data-testid="top-bar"] { display: none !important; }
.Root__main-view { border-top-left-radius: var(--sf-radius-lg); }`);
  }

  if (mods.hideRightSidebar) {
    blocks.push(`/* hide right sidebar */
.Root__right-sidebar,
.main-nowPlayingView-nowPlayingView,
[data-testid="right-sidebar"] { display: none !important; }`);
  }

  if (mods.hideNowPlaying) {
    blocks.push(`/* hide player bar */
.Root__now-playing-bar,
.main-nowPlayingBar-nowPlayingBar,
[data-testid="now-playing-bar"] { display: none !important; }`);
  }

  if (mods.hideLyrics) {
    blocks.push(`/* hide lyrics button */
.main-lyricsButton-button,
[data-testid="lyrics-button"],
button[aria-label="Lyrics"] { display: none !important; }`);
  }

  if (mods.fullscreenPlus) {
    blocks.push(`/* cinematic fullscreen */
.main-nowPlayingView-section,
.main-fullscreenPlayer,
[data-testid="fullscreen-player"] {
  background-color: transparent !important;
}
.main-nowPlayingView-coverArt,
.main-coverSlotCollapsed-container img,
[data-testid="now-playing-widget"] img {
  border-radius: var(--sf-art-radius) !important;
  box-shadow: 0 30px 90px -30px ${rgba(colors.button, 0.55)} !important;
}
.main-nowPlayingView-sectionHeader,
.main-nowPlayingView-credits { color: var(--spice-subtext) !important; }`);
  }

  if (mods.progressBar) {
    blocks.push(`/* signature progress bar */
.x-progressBar-fillColor,
.progress-bar > div > div,
[data-testid="progress-bar"] > div > div {
  background: linear-gradient(90deg, var(--spice-button) 0%, var(--spice-button-active) 100%) !important;
  border-radius: 999px !important;
}
.x-progressBar-progressBarBg,
[data-testid="progress-bar"] {
  border-radius: 999px !important;
  background-color: ${rgba(colors.text, 0.16)} !important;
}
.x-progressBar-progressBarBg,
[data-testid="progress-bar"] { height: 6px !important; }
.x-progressBar-fillColor { height: 6px !important; }
.progress-bar__slider,
[data-testid="progress-bar"] .progress-bar__slider {
  opacity: 0;
  transition: opacity 0.15s ease;
  box-shadow: 0 0 0 4px ${rgba(colors.button, 0.22)};
}
.playback-bar:hover .progress-bar__slider,
[data-testid="progress-bar"]:hover .progress-bar__slider { opacity: 1; }`);
  }

  if (mods.artworkBackdrop) {
    blocks.push(`/* artwork backdrop */
#${BACKDROP_ELEMENT_ID} {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background-size: cover;
  background-position: center;
  opacity: ${(0.5 * Math.max(0.2, 1 - style.transparency / 140)).toFixed(2)};
  filter: blur(${20 + style.blur}px) saturate(1.1);
  transform: scale(1.08);
  transition: background-image 0.6s ease, opacity 0.4s ease;
}
#${BACKDROP_ELEMENT_ID}::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, ${rgba(colors.main, 0.55)} 0%, ${rgba(colors.main, 0.86)} 70%, ${rgba(colors.main, 0.96)} 100%);
}`);
  }

  if (mods.playlistPlus) {
    blocks.push(`/* playlist glow-up */
.main-trackList-trackListRow:hover {
  background-image: linear-gradient(90deg, var(--sf-accent-soft), transparent 70%) !important;
}
.main-trackList-rowSectionIndex,
.main-trackList-rowPlayCount {
  color: ${rgba(colors.button, 0.85)} !important;
  font-variant-numeric: tabular-nums;
}
.main-trackList-rowImage { box-shadow: 0 6px 18px -8px ${rgba(colors.shadow, 0.9)}; }`);
  }

  if (mods.artworkGlow) {
    blocks.push(`/* artwork glow */
.main-card-imageContainer,
.main-card-card img,
.main-entityHeader-imageContainer {
  filter: drop-shadow(0 12px 26px ${rgba(colors.button, 0.28)});
}
.main-entityHeader-imageContainer { filter: drop-shadow(0 22px 48px ${rgba(colors.button, 0.3)}); }`);
  }

  if (mods.motion) {
    blocks.push(`/* subtle motion */
@media (prefers-reduced-motion: no-preference) {
  .main-card-card,
  .main-trackList-trackListRow,
  .main-entityHeader-imageContainer,
  .main-yourLibraryX-listItem,
  button {
    transition: background-color 0.18s ease, transform 0.18s ease, box-shadow 0.18s ease, color 0.18s ease;
  }
  .main-card-card:hover { transform: translateY(-2px); }
  .main-trackList-trackListRow:hover { transform: translateX(2px); }
  .main-entityHeader-imageContainer:hover { transform: translateY(-3px); }
  .main-shelf-card { animation: sf-rise 0.4s ease both; }
  @keyframes sf-rise {
    from { opacity: 0; transform: translateY(6px); }
    to { opacity: 1; transform: translateY(0); }
  }
}`);
  }

  if (!blocks.length) return "";
  return `\n/* ---------- enabled mods ---------- */\n${blocks.join("\n\n")}\n`;
}

export interface ThemeCssOptions {
  /** Version string written into the generated banner comment. */
  version?: string;
}

export function buildThemeCss(
  theme: ThemeConfig,
  mods: ModSettings,
  options: ThemeCssOptions = {}
): string {
  const tokens = themeVariables(theme);
  const version = options.version ?? APP_VERSION;
  return `/*!
 * SpiceForge ${version} — ${theme.name.replace(/\*\//g, "* /")}
 * Generated at runtime. Edits to this stylesheet are overwritten.
 */
:root,
.Root,
.Root__top-container,
body {
${declarations(tokens)}
  color-scheme: ${isDarkColor(theme.colors.main) ? "dark" : "light"};
}
${layoutCss(theme)}${modCss(theme, mods)}`;
}

/**
 * A portable theme stylesheet for people who would rather ship a classic
 * Spicetify theme folder than run the SpiceForge extension. It contains the
 * same tokens and layout rules, minus anything specific to the dashboard.
 */
export function buildStandaloneThemeCss(theme: ThemeConfig, mods: ModSettings): string {
  const banner = `/* SpiceForge theme: ${theme.name}\n * Place this folder in your Spicetify Themes directory, then run:\n *   spicetify config current_theme <folder> && spicetify apply\n * This file is generated by SpiceForge; re-export instead of editing it.\n */\n`;
  return banner + buildThemeCss(theme, mods, { version: "standalone" }).replace(/^\/\*![\s\S]*?\*\/\n/, "");
}

/**
 * CSS custom properties for the dashboard's miniature Spotify preview. The
 * preview is rendered by React with these variables inlined on its container,
 * so a partial theme still previews correctly.
 */
export function previewVars(theme: ThemeConfig): Record<string, string> {
  const colors = theme.colors;
  const style = theme.style;
  const background =
    style.background.kind === "gradient"
      ? `linear-gradient(${style.background.angle}deg, ${style.background.from}, ${style.background.to})`
      : style.background.kind === "image" && sanitizeImageUrl(style.background.imageUrl)
        ? `linear-gradient(${rgba("#000000", style.background.dim / 100)}, ${rgba("#000000", style.background.dim / 100)}), url("${sanitizeImageUrl(style.background.imageUrl)}")`
        : style.background.color;
  return {
    "--sfp-main": colors.main,
    "--sfp-elevated": colors.mainElevated,
    "--sfp-card": colors.card,
    "--sfp-sidebar": colors.sidebar,
    "--sfp-player": colors.player,
    "--sfp-text": colors.text,
    "--sfp-subtext": colors.subtext,
    "--sfp-accent": colors.button,
    "--sfp-accent-strong": colors.buttonActive,
    "--sfp-accent-soft": rgba(colors.button, 0.16),
    "--sfp-radius": `${style.radius}px`,
    "--sfp-radius-sm": `${Math.max(2, Math.round(style.radius * 0.6))}px`,
    "--sfp-radius-lg": `${Math.round(style.radius * 1.6)}px`,
    "--sfp-art-radius":
      style.artStyle === "square"
        ? "2px"
        : style.artStyle === "circle"
          ? "50%"
          : style.artStyle === "soft"
            ? `${style.radius + 8}px`
            : `${style.radius}px`,
    "--sfp-play-radius":
      style.playButton === "circle" ? "50%" : style.playButton === "pill" ? "999px" : `${style.radius}px`,
    "--sfp-play-glow": style.playButton === "glow" ? `0 0 26px ${rgba(colors.button, 0.5)}` : "none",
    "--sfp-font": style.fontFamily,
    "--sfp-font-scale": String(style.fontScale),
    "--sfp-letter-spacing": `${style.letterSpacing}em`,
    "--sfp-density": String(style.density),
    "--sfp-border": rgba(colors.text, 0.1),
    "--sfp-hover": rgba(colors.text, 0.07),
    "--sfp-canvas": background,
    "--sfp-art-a": `linear-gradient(140deg, ${colors.button} 0%, ${colors.mainElevated} 100%)`,
    "--sfp-art-b": `linear-gradient(150deg, ${colors.buttonActive} 0%, ${colors.card} 100%)`,
    "--sfp-art-c": `linear-gradient(120deg, ${colors.highlightElevated} 0%, ${colors.button} 140%)`,
    "--sfp-shadow": `0 12px 28px -16px ${colors.shadow}`
  };
}

/** Small helper used by tests and the theme exporter. */
export function summarizeTheme(theme: ThemeConfig): string {
  return `${theme.name} (${theme.mood}) accent ${theme.colors.button} background ${theme.colors.main}`;
}

/** Describes which Encore tokens a theme will repaint — used by the About page. */
export function describeCoverage(theme: ThemeConfig): { label: string; value: string }[] {
  const tokens = encoreTokens(theme.colors);
  return [
    { label: "Spicetify variables", value: `${Object.keys(colorTokens(theme.colors)).length}` },
    { label: "Encore tokens", value: `${Object.keys(tokens).length}` },
    { label: "Background", value: theme.style.background.kind },
    { label: "Transparency", value: `${theme.style.transparency}%` },
    { label: "Blur", value: `${theme.style.blur}px` },
    { label: "Corner radius", value: `${theme.style.radius}px` },
    { label: "Font scale", value: `${Math.round(theme.style.fontScale * 100)}%` }
  ];
}

export const __internals = { kebab, declarations, backgroundDeclarations, backgroundLayer, layoutCss, modCss };
