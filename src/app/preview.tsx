import React from "./compat/react.ts";
import type { CSSProperties, ReactNode } from "react";
import { previewVars } from "../engine/css.ts";
import type { ThemeConfig } from "../engine/types.ts";
import { Icon } from "./icons.tsx";
import { cx } from "./ui.tsx";

const LIBRARY = ["Liked Songs", "Daily Mix 1", "Late Night Drive", "Focus Flow", "Discover Weekly"];

const CARDS = [
  { title: "Daily Mix 2", sub: "Made for you" },
  { title: "Chill Hits", sub: "Playlist" },
  { title: "After Hours", sub: "Album · The Weeknd" },
  { title: "Indie Gold", sub: "Playlist" },
  { title: "Deep Focus", sub: "Playlist" },
  { title: "Synth Wave", sub: "Playlist" }
];

const ROWS = [
  { index: "1", title: "Dreams", artist: "Fleetwood Mac", album: "Rumours", time: "4:17" },
  { index: "2", title: "Midnight City", artist: "M83", album: "Hurry Up, We're Dreaming", time: "4:03" },
  { index: "3", title: "Sunset Lover", artist: "Petit Biscuit", album: "Presence", time: "3:58" },
  { index: "4", title: "Nightcall", artist: "Kavinsky", album: "OutRun", time: "4:18" },
  { index: "5", title: "Redbone", artist: "Childish Gambino", album: "Awaken, My Love!", time: "5:26" }
];

function vars(theme: ThemeConfig): CSSProperties {
  return previewVars(theme) as CSSProperties;
}

/**
 * A miniature, non-interactive Spotify window rendered from the active theme.
 * It shares no selectors with the real client, so nothing leaks either way.
 */
export function SpotifyPreview({
  theme,
  compact,
  className
}: {
  theme: ThemeConfig;
  compact?: boolean;
  className?: string;
}): ReactNode {
  return (
    <div className={cx("sfpv", compact && "sfpv--compact", className)} style={vars(theme)} aria-hidden="true">
      <div className="sfpv__window">
        <aside className="sfpv__side">
          <div className="sfpv__brand">
            <span className="sfpv__logo">
              <Icon name="music" size={12} />
            </span>
            <span>Spotify</span>
          </div>
          <div className="sfpv__nav">
            <span className="sfpv__nav-item is-active">
              <Icon name="home" size={11} />
              Home
            </span>
            <span className="sfpv__nav-item">
              <Icon name="search" size={11} />
              Search
            </span>
          </div>
          <div className="sfpv__library">
            <div className="sfpv__library-head">
              <Icon name="library" size={11} />
              <span>Your Library</span>
              <Icon name="plus" size={10} />
            </div>
            {LIBRARY.slice(0, compact ? 3 : 5).map((entry, index) => (
              <div className="sfpv__lib-row" key={entry}>
                <span className={cx("sfpv__lib-thumb", `sfpv__lib-thumb--${index % 3}`)} />
                <span className="sfpv__lib-text">
                  <em>{entry}</em>
                  <small>{index === 0 ? "Playlist · 428 songs" : "Playlist"}</small>
                </span>
              </div>
            ))}
          </div>
        </aside>

        <div className="sfpv__main">
          <div className="sfpv__topbar">
            <div className="sfpv__arrows">
              <span className="sfpv__arrow">
                <Icon name="chevronLeft" size={10} />
              </span>
              <span className="sfpv__arrow">
                <Icon name="chevronRight" size={10} />
              </span>
            </div>
            <span className="sfpv__search">
              <Icon name="search" size={10} />
              Search
            </span>
            <span className="sfpv__avatar" />
          </div>
          <div className="sfpv__scroll">
            <div className="sfpv__greeting">Good evening</div>
            <div className="sfpv__card-grid">
              {CARDS.slice(0, compact ? 3 : 6).map((card, index) => (
                <div className="sfpv__card" key={card.title}>
                  <span className={cx("sfpv__card-art", `sfpv__art--${index % 3}`)}>
                    <span className="sfpv__card-play">
                      <Icon name="play" size={9} filled />
                    </span>
                  </span>
                  <span className="sfpv__card-title">{card.title}</span>
                  <span className="sfpv__card-sub">{card.sub}</span>
                </div>
              ))}
            </div>
            {!compact ? (
              <>
                <div className="sfpv__section-head">
                  <span>Recently played</span>
                  <small>Show all</small>
                </div>
                <div className="sfpv__list">
                  {ROWS.map((row) => (
                    <div className="sfpv__row" key={row.title}>
                      <span className="sfpv__row-index">{row.index}</span>
                      <span className={cx("sfpv__row-art", `sfpv__art--${Number(row.index) % 3}`)} />
                      <span className="sfpv__row-title">
                        <em>{row.title}</em>
                        <small>{row.artist}</small>
                      </span>
                      <span className="sfpv__row-album">{row.album}</span>
                      <span className="sfpv__row-time">{row.time}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <div className="sfpv__player">
        <div className="sfpv__now">
          <span className="sfpv__now-art" />
          <span className="sfpv__now-meta">
            <em>Dreams</em>
            <small>Fleetwood Mac</small>
          </span>
          <span className="sfpv__small-icon">
            <Icon name="heart" size={11} />
          </span>
        </div>
        <div className="sfpv__controls">
          <Icon name="shuffle" size={10} />
          <Icon name="skipBack" size={11} filled />
          <span className="sfpv__play">
            <Icon name="play" size={11} filled />
          </span>
          <Icon name="skipForward" size={11} filled />
          <Icon name="repeat" size={10} />
        </div>
        <div className="sfpv__right">
          <Icon name="volume" size={10} />
          <span className="sfpv__progress">
            <span className="sfpv__progress-fill" />
          </span>
        </div>
      </div>
    </div>
  );
}

/** A tiny abstract of the theme for preset cards. */
export function ThemeThumb({ theme, className }: { theme: ThemeConfig; className?: string }): ReactNode {
  return (
    <div className={cx("sf-thumb", className)} style={vars(theme)} aria-hidden="true">
      <span className="sf-thumb__side">
        <span className="sf-thumb__logo" />
        <span className="sf-thumb__line sf-thumb__line--wide" />
        <span className="sf-thumb__line" />
        <span className="sf-thumb__line" />
        <span className="sf-thumb__line sf-thumb__line--short" />
      </span>
      <span className="sf-thumb__main">
        <span className="sf-thumb__top" />
        <span className="sf-thumb__heading" />
        <span className="sf-thumb__cards">
          <span className="sf-thumb__card" />
          <span className="sf-thumb__card" />
          <span className="sf-thumb__card" />
        </span>
        <span className="sf-thumb__rows">
          <span className="sf-thumb__row" />
          <span className="sf-thumb__row" />
        </span>
      </span>
      <span className="sf-thumb__player">
        <span className="sf-thumb__play" />
        <span className="sf-thumb__bar" />
      </span>
    </div>
  );
}
