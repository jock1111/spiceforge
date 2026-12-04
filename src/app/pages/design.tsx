import React from "../compat/react.ts";
import type { ReactNode } from "react";
import { describeCoverage } from "../../engine/css.ts";
import { sanitizeImageUrl, normalizeImageUrlInput } from "../../engine/storage.ts";
import { FONT_PRESETS } from "../../engine/typography.ts";
import type {
  ArtStyle,
  BackgroundKind,
  PlayButtonStyle,
  SidebarStyle,
  ThemeColors
} from "../../engine/types.ts";
import { useDashboard } from "../store.ts";
import {
  Badge,
  Button,
  ColorField,
  IconButton,
  Section,
  Segmented,
  SelectField,
  Slider,
  Switch,
  TextField
} from "../ui.tsx";
import { Icon } from "../icons.tsx";
import { SpotifyPreview } from "../preview.tsx";
import { cx } from "../ui.tsx";
import { ACCENT_SWATCHES } from "../ui.tsx";

const PALETTE: { key: keyof ThemeColors; label: string }[] = [
  { key: "button", label: "Accent" },
  { key: "main", label: "Background" },
  { key: "text", label: "Text" },
  { key: "subtext", label: "Secondary text" },
  { key: "card", label: "Cards" },
  { key: "sidebar", label: "Sidebar" },
  { key: "player", label: "Player bar" },
  { key: "highlight", label: "Hover highlight" }
];

function percent(value: number, digits = 0): string {
  return `${value.toFixed(digits)}%`;
}

export function DesignPage(): ReactNode {
  const store = useDashboard();
  const theme = store.settings.activeTheme;
  const previewTheme = store.effectiveTheme;
  const style = theme.style;
  const background = style.background;
  const sidebar = style.sidebar;
  const [imageDraft, setImageDraft] = React.useState(background.imageUrl);
  const [font, setFont] = React.useState(style.fontFamily);

  React.useEffect(() => {
    setImageDraft(background.imageUrl);
  }, [background.imageUrl]);
  React.useEffect(() => {
    setFont(style.fontFamily);
  }, [style.fontFamily]);

  const commitImage = () => {
    const url = normalizeImageUrlInput(imageDraft);
    setImageDraft(url);
    store.updateBackground({ imageUrl: url, kind: url ? "image" : background.kind });
    if (imageDraft && !url) store.notify("That image URL is not usable. Use an https:// link.", "error");
  };

  const coverage = describeCoverage(previewTheme);

  return (
    <div className="sf-design">
      <div className="sf-design__controls sf-stack">
        <section className="sf-panel sf-panel--identity">
          <div className="sf-identity">
            <span className="sf-identity__mark" style={{ background: theme.colors.button }}>
              <Icon name="brush" size={20} />
            </span>
            <div className="sf-identity__fields">
              <TextField
                value={theme.name}
                onChange={store.renameTheme}
                label="Theme name"
                maxLength={48}
                placeholder="Untitled theme"
              />
              <div className="sf-identity__meta">
                <Badge tone={theme.mood === "dark" ? "neutral" : "accent"}>{theme.mood}</Badge>
                {store.activePresetId ? (
                  <Badge tone="neutral">Based on preset</Badge>
                ) : (
                  <Badge tone="accent">Custom</Badge>
                )}
                <span className="sf-identity__updated">
                  <Icon name="clock" size={12} />
                  {store.dirty ? "Draft — not saved" : "Saved"}
                </span>
              </div>
            </div>
            <div className="sf-identity__actions">
              <Button size="sm" icon="undo" onClick={() => store.openModal({ kind: "confirm-reset" })} title="Reset every control to the preset">
                Reset
              </Button>
              <Button size="sm" icon="bookmark" onClick={() => store.openModal({ kind: "save-theme" })}>
                Save
              </Button>
            </div>
          </div>
        </section>

        <Section
          eyebrow="Colour"
          title="Palette"
          subtitle="Accent drives play buttons, progress, active navigation and focus rings."
        >
          <div className="sf-color-grid">
            {PALETTE.map((entry, index) => (
              <ColorField
                key={entry.key}
                label={entry.label}
                value={theme.colors[entry.key]}
                onChange={(value) => store.updateColor(entry.key, value)}
                swatches={index === 0 ? ACCENT_SWATCHES : undefined}
              />
            ))}
          </div>
        </Section>

        <Section
          eyebrow="Type"
          title="Typography"
          subtitle="Scaling uses the root rem size, so Spotify's own text tokens scale with it."
        >
          <div className="sf-grid-2">
            <SelectField
              label="Interface font"
              value={style.fontFamily}
              onChange={(value) => {
                setFont(value);
                store.updateStyle({ fontFamily: value });
              }}
              options={FONT_PRESETS.map((preset) => ({ value: preset.stack, label: preset.label }))}
              hint={FONT_PRESETS.find((preset) => preset.stack === font)?.note ?? "Falls back to Segoe UI if the font is not installed."}
            />
            <div className="sf-font-sample" style={{ fontFamily: style.fontFamily }}>
              <span>Spotify · 24</span>
              <strong>The quick brown fox</strong>
              <small>Playlists, albums and podcasts</small>
            </div>
          </div>
          <div className="sf-grid-2">
            <Slider
              label="Text scale"
              value={style.fontScale}
              min={0.85}
              max={1.3}
              step={0.01}
              format={(value) => `${Math.round(value * 100)}%`}
              onChange={(value) => store.updateStyle({ fontScale: value })}
              icon="sliders"
            />
            <Slider
              label="Letter spacing"
              value={style.letterSpacing}
              min={-0.03}
              max={0.08}
              step={0.005}
              format={(value) => `${value.toFixed(3)}em`}
              onChange={(value) => store.updateStyle({ letterSpacing: value })}
            />
          </div>
        </Section>

        <Section
          eyebrow="Shape"
          title="Corners, depth & density"
          subtitle="Radius and glass effects apply to cards, panels, artwork and the player."
        >
          <div className="sf-grid-2">
            <Slider
              label="Corner radius"
              value={style.radius}
              min={0}
              max={30}
              format={(value) => `${value}px`}
              onChange={(value) => store.updateStyle({ radius: value })}
            />
            <Slider
              label="Row density"
              value={style.density}
              min={0.8}
              max={1.2}
              step={0.01}
              format={(value) => `${Math.round(value * 100)}%`}
              onChange={(value) => store.updateStyle({ density: value })}
              hint="Tighter rows fit more music on screen."
            />
            <Slider
              label="Transparency"
              value={style.transparency}
              min={0}
              max={90}
              format={(value) => percent(value)}
              onChange={(value) => store.updateStyle({ transparency: value })}
              hint="Makes panels translucent so your background shows through."
            />
            <Slider
              label="Backdrop blur"
              value={style.blur}
              min={0}
              max={40}
              format={(value) => `${value}px`}
              onChange={(value) => store.updateStyle({ blur: value })}
              hint="Blur only has a visible effect above 0."
            />
          </div>
          <div className="sf-grid-2">
            <Segmented<ArtStyle>
              label="Artwork shape"
              value={style.artStyle}
              onChange={(value) => store.updateStyle({ artStyle: value })}
              options={[
                { value: "rounded", label: "Rounded" },
                { value: "square", label: "Square" },
                { value: "soft", label: "Soft" },
                { value: "circle", label: "Circle" }
              ]}
              columns
            />
            <Segmented<PlayButtonStyle>
              label="Play button"
              value={style.playButton}
              onChange={(value) => store.updateStyle({ playButton: value })}
              options={[
                { value: "circle", label: "Circle" },
                { value: "rounded", label: "Rounded" },
                { value: "pill", label: "Pill" },
                { value: "glow", label: "Glow" }
              ]}
              columns
            />
          </div>
        </Section>

        <Section
          eyebrow="Canvas"
          title="Background"
          subtitle="Solid, a two-stop gradient, or your own image with a dimming layer."
        >
          <Segmented<BackgroundKind>
            label="Background type"
            value={background.kind}
            onChange={(value) => store.updateBackground({ kind: value })}
            options={[
              { value: "solid", label: "Solid", icon: "grid" },
              { value: "gradient", label: "Gradient", icon: "layers" },
              { value: "image", label: "Image", icon: "image" }
            ]}
          />

          {background.kind === "solid" ? (
            <div className="sf-grid-2">
              <ColorField
                label="Canvas colour"
                value={background.color}
                onChange={(value) => store.updateBackground({ color: value })}
              />
            </div>
          ) : null}

          {background.kind === "gradient" ? (
            <>
              <div className="sf-grid-3">
                <ColorField label="From" value={background.from} onChange={(value) => store.updateBackground({ from: value })} />
                <ColorField label="To" value={background.to} onChange={(value) => store.updateBackground({ to: value })} />
                <Slider
                  label="Angle"
                  value={background.angle}
                  min={0}
                  max={360}
                  format={(value) => `${value}°`}
                  onChange={(value) => store.updateBackground({ angle: value })}
                />
              </div>
            </>
          ) : null}

          {background.kind === "image" ? (
            <>
              <div className="sf-image-input">
                <TextField
                  label="Image URL"
                  value={imageDraft}
                  onChange={setImageDraft}
                  placeholder="https://images.example.com/cover.jpg"
                  icon="link"
                  hint="Direct https:// links to a PNG, JPEG, WebP or GIF work best. Nothing is uploaded."
                  onEnter={commitImage}
                />
                <Button variant="secondary" onClick={commitImage} disabled={!imageDraft.trim()}>
                  Load
                </Button>
              </div>
              {background.imageUrl ? (
                <div className="sf-image-preview" style={{ backgroundImage: `url("${background.imageUrl}")` }}>
                  <span>Current background</span>
                  <IconButton
                    icon="trash"
                    label="Remove background image"
                    onClick={() => {
                      setImageDraft("");
                      store.updateBackground({ imageUrl: "" });
                    }}
                  />
                </div>
              ) : null}
              {imageDraft && !sanitizeImageUrl(imageDraft) ? (
                <p className="sf-inline-error">
                  <Icon name="alert" size={13} /> That URL is not usable — SpiceForge only loads http(s) images.
                </p>
              ) : null}
              <div className="sf-grid-2">
                <Slider
                  label="Dim"
                  value={background.dim}
                  min={0}
                  max={85}
                  format={(value) => `${value}%`}
                  onChange={(value) => store.updateBackground({ dim: value })}
                />
                <Slider
                  label="Background blur"
                  value={background.blur}
                  min={0}
                  max={40}
                  format={(value) => `${value}px`}
                  onChange={(value) => store.updateBackground({ blur: value })}
                />
              </div>
            </>
          ) : null}
        </Section>

        <Section
          eyebrow="Chrome"
          title="Sidebar"
          subtitle="Width, tint and shape of the navigation rail. Floating lifts it off the canvas."
        >
          <Segmented<SidebarStyle>
            label="Sidebar style"
            value={sidebar.style}
            onChange={(value) => store.updateSidebar({ style: value })}
            options={[
              { value: "default", label: "Default" },
              { value: "floating", label: "Floating" },
              { value: "flat", label: "Flat" },
              { value: "contrast", label: "Contrast" }
            ]}
            columns
          />
          <div className="sf-grid-2">
            <Slider
              label="Sidebar width"
              value={sidebar.width}
              min={200}
              max={360}
              format={(value) => `${value}px`}
              onChange={(value) => store.updateSidebar({ width: value })}
            />
            <Slider
              label="Sidebar opacity"
              value={sidebar.opacity}
              min={40}
              max={100}
              format={(value) => `${value}%`}
              onChange={(value) => store.updateSidebar({ opacity: value })}
              disabled={!sidebar.tint}
              hint={sidebar.tint ? "Only applies when the sidebar is tinted." : "Turn on tint to use opacity."}
            />
          </div>
          <Switch
            checked={sidebar.tint}
            onChange={(value) => store.updateSidebar({ tint: value })}
            label="Tint the sidebar"
            description="Blends the sidebar into the background instead of using its own solid colour."
          />
        </Section>

        <section className="sf-panel sf-panel--danger">
          <div>
            <h2>Start over</h2>
            <p>
              Reset every theme, mod and shortcut to the SpiceForge defaults. Saved themes are kept, and
              Spotify returns to its normal appearance until you enable styling again.
            </p>
          </div>
          <Button variant="danger" icon="undo" onClick={() => store.openModal({ kind: "confirm-restore" })}>
            Restore defaults
          </Button>
        </section>
      </div>

      <aside className="sf-design__aside">
        <div className="sf-preview-panel">
          <header className="sf-preview-panel__head">
            <div>
              <span className="sf-eyebrow">Live preview</span>
              <h2>{previewTheme.name || "Untitled theme"}</h2>
            </div>
            <span className={cx("sf-live", store.settings.enabled && "is-on")}>
              <span />
              {store.settings.enabled ? "Live" : "Preview only"}
            </span>
          </header>

          <SpotifyPreview theme={previewTheme} />

          <div className="sf-preview-panel__stats">
            {coverage.map((row) => (
              <div key={row.label} className="sf-stat">
                <span>{row.label}</span>
                <strong>{row.value}</strong>
              </div>
            ))}
          </div>

          <div className="sf-applybar">
            <div className="sf-applybar__state">
              <Icon name={store.dirty ? "dot" : "check"} size={14} />
              <span>{store.dirty ? "Changes are live but not saved" : "Everything is saved"}</span>
            </div>
            <div className="sf-applybar__actions">
              <Button size="sm" variant="ghost" icon="undo" onClick={store.revertChanges} disabled={!store.dirty}>
                Revert
              </Button>
              <Button size="sm" variant="primary" icon="check" onClick={store.applyChanges}>
                Apply changes
              </Button>
            </div>
          </div>

          <div className="sf-preview-panel__links">
            <Button size="sm" variant="quiet" icon="bookmark" onClick={() => store.openModal({ kind: "save-theme" })}>
              Save theme
            </Button>
            <Button size="sm" variant="quiet" icon="link" onClick={store.shareCurrent}>
              Share code
            </Button>
            <Button size="sm" variant="quiet" icon="download" onClick={store.exportTheme}>
              Export JSON
            </Button>
          </div>
        </div>

        <div className="sf-tip">
          <Icon name="info" size={15} />
          <p>
            Edits preview instantly on the Spotify surface while styling is on. Press
            <strong> Apply changes</strong> to keep them after a restart.
          </p>
        </div>
      </aside>
    </div>
  );
}
