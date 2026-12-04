import React from "./../compat/react.ts";
import type { ReactNode } from "react";
import { PRESETS, themeFromPreset } from "../../engine/presets.ts";
import type { ThemePreset } from "../../engine/types.ts";
import { useDashboard } from "../store.ts";
import { Badge, Button, EmptyState, IconButton, Segmented, Switch } from "../ui.tsx";
import { Icon } from "../icons.tsx";
import { SpotifyPreview, ThemeThumb } from "../preview.tsx";
import { cx } from "../ui.tsx";

type MoodFilter = "all" | "dark" | "light";

function matches(preset: ThemePreset, query: string): boolean {
  if (!query) return true;
  const haystack = [preset.name, preset.tagline, preset.description, preset.mood, ...preset.tags]
    .join(" ")
    .toLowerCase();
  return haystack.includes(query);
}

const FEATURES = [
  {
    id: "mods" as const,
    icon: "puzzle" as const,
    title: "Mods & features",
    body: "Hide the top bar, float the player, glow the artwork — each switch is reversible."
  },
  {
    id: "shortcuts" as const,
    icon: "keyboard" as const,
    title: "Keyboard control",
    body: "Bind playback and the dashboard itself to chords that never fight Spotify's own."
  },
  {
    id: "saved" as const,
    icon: "bookmark" as const,
    title: "Your theme library",
    body: "Save, export, import and share looks as portable JSON or compact share codes."
  }
];

export function StudioPage(): ReactNode {
  const store = useDashboard();
  const [mood, setMood] = React.useState<MoodFilter>("all");
  const query = store.search.trim().toLowerCase();
  const presets = PRESETS.filter(
    (preset) => (mood === "all" || preset.mood === mood) && matches(preset, query)
  );
  const activeMods = Object.values(store.settings.mods).filter(Boolean).length;

  return (
    <div className="sf-stack">
      <section className="sf-hero">
        <div className="sf-hero__copy">
          <span className="sf-eyebrow">
            <Icon name="sparkles" size={13} />
            Theme studio
          </span>
          <h1 className="sf-hero__title">
            Make Spotify feel
            <br />
            like <em>yours.</em>
          </h1>
          <p className="sf-hero__lead">
            Ten hand-built themes, a full design system and a switchboard of interface mods.
            Everything is CSS on top of Spicetify — nothing is patched, nothing is permanent.
          </p>

          <div className="sf-hero__switches">
            <Switch
              checked={store.settings.enabled}
              onChange={store.setEnabled}
              label="Apply SpiceForge styling"
              description={
                store.settings.enabled
                  ? "Your theme is live on the Spotify surface."
                  : "Spicetify's default look is untouched until you switch this on."
              }
            />
            <Switch
              checked={store.settings.autoSystemTheme}
              onChange={store.setAutoSystemTheme}
              label="Follow the Windows theme"
              description="Swaps to the paired light or dark preset when your system appearance changes."
            />
          </div>

          <div className="sf-hero__meta">
            <span className={cx("sf-chip", store.dirty ? "sf-chip--warn" : "sf-chip--ok")}>
              <Icon name={store.dirty ? "dot" : "check"} size={13} />
              {store.dirty ? "Unsaved changes" : "All changes applied"}
            </span>
            <span className="sf-chip">
              <span className="sf-dot" style={{ background: store.effectiveTheme.colors.button }} />
              {store.effectiveTheme.name}
            </span>
            <span className="sf-chip">
              <Icon name="puzzle" size={13} />
              {activeMods} mod{activeMods === 1 ? "" : "s"} on
            </span>
          </div>

          <div className="sf-hero__actions">
            <Button variant="primary" icon="sliders" onClick={() => store.setPage("design")}>
              Open the designer
            </Button>
            <Button variant="ghost" icon="bookmark" onClick={() => store.openModal({ kind: "save-theme" })}>
              Save this look
            </Button>
          </div>
        </div>

        <div className="sf-hero__preview">
          <SpotifyPreview theme={store.effectiveTheme} />
          <p className="sf-hero__caption">
            <Icon name="info" size={12} />
            Live preview of {store.effectiveTheme.name}
            {store.settings.autoSystemTheme ? " (system-matched)" : ""}
          </p>
        </div>
      </section>

      <section className="sf-section">
        <header className="sf-section__head">
          <div>
            <span className="sf-eyebrow">Presets</span>
            <h2 className="sf-section__title">Start from something good</h2>
            <p className="sf-section__subtitle">
              Every preset is a complete design: palette, typography, depth, artwork shape and player.
            </p>
          </div>
          <div className="sf-section__actions">
            <div className="sf-search">
              <Icon name="search" size={15} />
              <input
                value={store.search}
                onChange={(event) => store.setSearch(event.target.value)}
                placeholder="Search themes, moods, tags"
                aria-label="Search themes"
              />
              {store.search ? (
                <button type="button" aria-label="Clear search" onClick={() => store.setSearch("")}>
                  <Icon name="x" size={13} />
                </button>
              ) : null}
            </div>
            <Segmented
              value={mood}
              onChange={(value) => setMood(value)}
              options={[
                { value: "all", label: "All" },
                { value: "dark", label: "Dark", icon: "moon" },
                { value: "light", label: "Light", icon: "sun" }
              ]}
            />
          </div>
        </header>

        <div className="sf-section__body">
          {presets.length ? (
            <div className="sf-theme-grid">
              {presets.map((preset) => {
                const selected = store.activePresetId === preset.id;
                const thumbTheme = themeFromPreset(preset);
                return (
                  <article key={preset.id} className={cx("sf-theme-card", selected && "is-selected")}>
                    <button
                      type="button"
                      className="sf-theme-card__preview"
                      onClick={() => store.applyTheme(thumbTheme)}
                      aria-label={`Apply ${preset.name}`}
                    >
                      <ThemeThumb theme={thumbTheme} />
                      <span className="sf-theme-card__overlay">
                        <Icon name="play" size={14} filled />
                        Apply {preset.name}
                      </span>
                      {selected ? (
                        <span className="sf-theme-card__selected">
                          <Icon name="check" size={12} />
                          Active
                        </span>
                      ) : null}
                    </button>
                    <div className="sf-theme-card__body">
                      <div className="sf-theme-card__title-row">
                        <h3>{preset.name}</h3>
                        <Badge tone={preset.mood === "dark" ? "neutral" : "accent"}>{preset.mood}</Badge>
                      </div>
                      <p className="sf-theme-card__tagline">{preset.tagline}</p>
                      <div className="sf-tags">
                        {preset.tags.slice(0, 3).map((tag) => (
                          <span key={tag} className="sf-tag">
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="sf-theme-card__footer">
                      <span className="sf-theme-card__swatches">
                        {[preset.colors.main, preset.colors.card, preset.colors.button].map((color) => (
                          <span key={color} style={{ background: color }} />
                        ))}
                      </span>
                      <span className="sf-theme-card__spacer" />
                      <IconButton
                        icon="sliders"
                        label={`Customise ${preset.name}`}
                        onClick={() => {
                          store.selectPreset(preset.id);
                          store.setPage("design");
                        }}
                      />
                      <Button
                        size="sm"
                        variant={selected ? "quiet" : "secondary"}
                        onClick={() => store.applyTheme(thumbTheme)}
                      >
                        {selected ? "Re-apply" : "Apply"}
                      </Button>
                    </div>
                  </article>
                );
              })}

              <article className="sf-theme-card sf-theme-card--builder">
                <div className="sf-builder">
                  <span className="sf-builder__icon">
                    <Icon name="wand" size={24} />
                  </span>
                  <h3>Start from scratch</h3>
                  <p>Build a palette, pick a typeface and shape every corner yourself.</p>
                  <Button variant="secondary" trailingIcon="arrowRight" onClick={() => store.setPage("design")}>
                    Open designer
                  </Button>
                </div>
              </article>
            </div>
          ) : (
            <EmptyState icon="search" title="No themes match that search">
              <p>Try a different mood or clear the search.</p>
              <Button
                variant="secondary"
                onClick={() => {
                  store.setSearch("");
                  setMood("all");
                }}
              >
                Clear filters
              </Button>
            </EmptyState>
          )}
        </div>
      </section>

      <section className="sf-feature-row">
        {FEATURES.map((feature) => (
          <button
            key={feature.id}
            type="button"
            className="sf-feature"
            onClick={() => store.setPage(feature.id)}
          >
            <span className="sf-feature__icon">
              <Icon name={feature.icon} size={19} />
            </span>
            <span className="sf-feature__text">
              <strong>{feature.title}</strong>
              <span>{feature.body}</span>
            </span>
            <Icon name="chevronRight" size={16} className="sf-feature__chevron" />
          </button>
        ))}
      </section>

      <section className="sf-note">
        <span className="sf-note__icon">
          <Icon name="shield" size={18} />
        </span>
        <div>
          <strong>Safe by design.</strong>
          <p>
            SpiceForge only writes a stylesheet and a settings object. It does not touch Spotify binaries,
            audio, DRM, accounts or ads. The only outbound requests are images you choose and, when
            Artwork backdrop is on, the current cover art. Uninstalling asks whether to restore the
            Spicetify config, then re-applies.
          </p>
        </div>
      </section>
    </div>
  );
}
