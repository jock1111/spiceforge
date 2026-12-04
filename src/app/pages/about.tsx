import React from "../compat/react.ts";
import type { ReactNode } from "react";
import { landmarkRows, summarizeSupport } from "../../engine/environment.ts";
import { APP_NAME, APP_VERSION, ISSUES_URL, REPO_URL, SPICETIFY_URL } from "../../shared/meta.ts";
import { copyText } from "../file.ts";
import { useDashboard } from "../store.ts";
import { Badge, Button, Section } from "../ui.tsx";
import { Icon } from "../icons.tsx";
import { cx } from "../ui.tsx";

const INCLUDED = [
  "Ten complete presets with paired light and dark variants",
  "Full palette, typography, corner, density and glass controls",
  "Backgrounds: solid, gradient or your own dimmed image",
  "Fourteen interface mods with honest compatibility badges",
  "Rebindable playback and dashboard shortcuts",
  "Saved themes, JSON export/import and compact share codes",
  "Installer with dependency checks, backups and clean uninstall"
];

const EXCLUDED = [
  "Ad blocking or sponsored-content removal",
  "DRM, audio or download manipulation",
  "Premium unlocking or account changes",
  "Spotify credentials or cookies",
  "Telemetry, analytics or SpiceForge-operated servers",
  "Editing Spotify binaries outside Spicetify",
  "Admin rights or machine-wide changes"
];

export function AboutPage(): ReactNode {
  const store = useDashboard();
  const support = summarizeSupport(store.env);
  const landmarks = landmarkRows(store.env);
  const [copied, setCopied] = React.useState(false);

  const copyRestore = () => {
    void copyText("spicetify restore").then((ok) => {
      setCopied(ok);
      store.notify(ok ? "Copied `spicetify restore`" : "Could not copy the command", ok ? "success" : "error");
    });
  };

  return (
    <div className="sf-stack">
      <section className="sf-page-head">
        <div>
          <span className="sf-eyebrow">
            <Icon name="info" size={13} />
            About
          </span>
          <h1 className="sf-page-title">{APP_NAME} {APP_VERSION}</h1>
          <p className="sf-page-lead">
            A theme studio and mod manager for the Spotify desktop client, built as a Spicetify custom app
            with a companion extension. MIT licensed, no accounts, no telemetry.
          </p>
          <div className="sf-about-links">
            <Button size="sm" variant="secondary" icon="github" onClick={() => window.open(REPO_URL, "_blank", "noopener")}>
              Source
            </Button>
            <Button size="sm" variant="ghost" icon="external" onClick={() => window.open(SPICETIFY_URL, "_blank", "noopener")}>
              Spicetify
            </Button>
            <Button size="sm" variant="ghost" icon="alert" onClick={() => window.open(`${ISSUES_URL}/new/choose`, "_blank", "noopener")}>
              Report a problem
            </Button>
          </div>
        </div>
        <div className={cx("sf-support", `sf-support--${support.level}`)}>
          <span className="sf-support__dot" />
          <div>
            <strong>{support.headline}</strong>
            <span>{store.env.inSpotify ? "Running inside Spotify" : "Development harness"}</span>
          </div>
        </div>
      </section>

      <div className="sf-about-grid">
        <section className="sf-panel sf-panel--stat">
          <span className="sf-eyebrow">Version</span>
          <strong className="sf-stat__big">{APP_VERSION}</strong>
          <p>Semantic versioning. Breaking settings changes bump the storage schema.</p>
        </section>
        <section className="sf-panel sf-panel--stat">
          <span className="sf-eyebrow">Spicetify</span>
          <strong className="sf-stat__big">{store.env.spicetifyVersion ?? "—"}</strong>
          <p>{store.env.spicetifyVersion ? "Detected in this client" : "Not detectable from this context"}</p>
        </section>
        <section className="sf-panel sf-panel--stat">
          <span className="sf-eyebrow">Spotify</span>
          <strong className="sf-stat__big">{store.env.spotifyVersion ?? "—"}</strong>
          <p>{store.env.spotifyVersion ? "Desktop client build" : "Version is reported by the installer instead"}</p>
        </section>
        <section className="sf-panel sf-panel--stat">
          <span className="sf-eyebrow">Storage</span>
          <strong className="sf-stat__big">{store.themes.length}</strong>
          <p>Saved themes in this client · settings version 1</p>
        </section>
      </div>

      <Section
        eyebrow="Compatibility"
        title="What SpiceForge can see"
        subtitle="Every selector is checked at runtime. Missing surfaces are reported instead of failing silently."
        actions={
          <Button size="sm" variant="secondary" icon="refresh" onClick={store.refreshEnvironment}>
            Re-check
          </Button>
        }
      >
        <div className="sf-landmarks">
          {landmarks.map((row) => {
            const state = row.ok ? "found" : store.env.demo ? "preview" : "missing";
            return (
              <div
                className={cx("sf-landmark", row.ok ? "is-ok" : store.env.demo ? "is-demo" : "is-missing")}
                key={row.label}
              >
                <Icon name={row.ok ? "check" : store.env.demo ? "info" : "x"} size={14} />
                <span>{row.label}</span>
                <em>{state}</em>
              </div>
            );
          })}
        </div>
        <ul className="sf-notes">
          {support.notes.map((note) => (
            <li key={note}>
              <Icon name="info" size={13} />
              {note}
            </li>
          ))}
        </ul>
        <div className="sf-versions">
          <Badge tone={store.env.inSpotify ? "success" : "neutral"}>
            {store.env.inSpotify ? "Connected" : "Preview mode"}
          </Badge>
          <Badge tone="neutral">React via Spicetify</Badge>
          <Badge tone="neutral">Settings schema v1</Badge>
          {store.env.inSpotify && !store.env.landmarks.topBar ? (
            <Badge tone="warn">Top bar not found — hide-top-bar will be inert</Badge>
          ) : null}
        </div>
      </Section>

      <div className="sf-grid-2 sf-grid-2--panels">
        <section className="sf-panel">
          <span className="sf-eyebrow">Included</span>
          <h2>What it does</h2>
          <ul className="sf-check-list">
            {INCLUDED.map((item) => (
              <li key={item}>
                <Icon name="check" size={14} />
                {item}
              </li>
            ))}
          </ul>
        </section>
        <section className="sf-panel">
          <span className="sf-eyebrow">Boundaries</span>
          <h2>What it never does</h2>
          <ul className="sf-check-list sf-check-list--muted">
            {EXCLUDED.map((item) => (
              <li key={item}>
                <Icon name="x" size={14} />
                {item}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <Section
        eyebrow="Removal"
        title="Uninstall and restore"
        subtitle="Two levels of clean: remove SpiceForge, or return Spotify to its original appearance entirely."
      >
        <ol className="sf-steps">
          <li>
            <span>1</span>
            <div>
              <strong>Uninstall SpiceForge</strong>
              <p>
                Open Windows Settings → Apps → Installed apps → {APP_NAME} → Uninstall, or re-run the
                installer. The uninstaller removes the custom app and extension, asks whether to restore
                the Spicetify config from its backup, and re-applies.
              </p>
            </div>
          </li>
          <li>
            <span>2</span>
            <div>
              <strong>Remove SpiceForge's styling</strong>
              <p>
                Turn off “Apply SpiceForge styling” before uninstalling if you only want the stock look
                back without touching the rest of your Spicetify setup.
              </p>
            </div>
          </li>
          <li>
            <span>3</span>
            <div>
              <strong>Full Spotify restore</strong>
              <p>
                To undo every Spicetify patch, run the command below in a terminal. Spotify will return to
                its original binaries on the next launch.
              </p>
              <div className="sf-command">
                <code>spicetify restore</code>
                <Button size="sm" variant="ghost" icon={copied ? "check" : "copy"} onClick={copyRestore}>
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
            </div>
          </li>
        </ol>
      </Section>

      <section className="sf-note">
        <span className="sf-note__icon">
          <Icon name="shield" size={18} />
        </span>
        <div>
          <strong>Credits & licensing</strong>
          <p>
            SpiceForge is MIT licensed and ships no Spotify code or assets. It builds on Spicetify
            (LGPL-2.1), uses the React instance Spicetify exposes, and renders all artwork placeholders
            with CSS. Spotify is a trademark of Spotify AB; this project is not affiliated with or endorsed
            by Spotify.
          </p>
        </div>
      </section>
    </div>
  );
}
