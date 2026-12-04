import React from "../compat/react.ts";
import type { ReactNode } from "react";
import { MODS, MOD_GROUPS } from "../../engine/mods.ts";
import type { LandmarkMap, ModBadge, ModDefinition, ModId } from "../../engine/types.ts";
import { useDashboard } from "../store.ts";
import { Badge, Button, Switch } from "../ui.tsx";
import { Icon, isIconName } from "../icons.tsx";
import { cx } from "../ui.tsx";

const MOD_LANDMARKS: Record<ModId, keyof LandmarkMap> = {
  compact: "trackList",
  sidebar: "navBar",
  hideTopBar: "topBar",
  hideRightSidebar: "rightSidebar",
  hideNowPlaying: "player",
  hideLyrics: "player",
  miniPlayer: "player",
  fullscreenPlus: "player",
  progressBar: "player",
  artworkBackdrop: "mainView",
  playlistPlus: "trackList",
  artworkGlow: "trackList",
  motion: "mainView",
  shortcuts: "mainView"
};

function badgeTone(badge: ModBadge): "popular" | "new" | "experimental" {
  return badge;
}

function ModRow({ mod }: { mod: ModDefinition }): ReactNode {
  const store = useDashboard();
  const enabled = store.settings.mods[mod.id];
  const landmark = MOD_LANDMARKS[mod.id];
  const detected = store.env.landmarks[landmark];

  return (
    <article className={cx("sf-mod", enabled && "is-on")}>
      <span className="sf-mod__icon">
        <Icon name={isIconName(mod.icon) ? mod.icon : "puzzle"} size={18} />
      </span>
      <div className="sf-mod__body">
        <div className="sf-mod__title-row">
          <h3>{mod.name}</h3>
          {mod.badge ? <Badge tone={badgeTone(mod.badge)}>{mod.badge}</Badge> : null}
          {store.env.inSpotify && !detected ? (
            <span className="sf-mod__warn" title="Spotify did not expose this surface, so the styles will be inert.">
              <Icon name="alert" size={13} />
              Not detected
            </span>
          ) : null}
        </div>
        <p className="sf-mod__summary">{mod.summary}</p>
        <details className="sf-mod__details">
          <summary>
            Details
            <Icon name="chevronDown" size={13} />
          </summary>
          <p>{mod.description}</p>
          {mod.caveat ? (
            <p className="sf-mod__caveat">
              <Icon name="info" size={13} />
              {mod.caveat}
            </p>
          ) : null}
          <p className="sf-mod__target">
            <span>Targets</span>
            {mod.probes?.length ? mod.probes.join(", ") : "global Spotify chrome"}
          </p>
        </details>
      </div>
      <div className="sf-mod__switch">
        <Switch checked={enabled} onChange={(value) => store.setMod(mod.id, value)} label={mod.name} compact />
      </div>
    </article>
  );
}

export function ModsPage(): ReactNode {
  const store = useDashboard();
  const enabledCount = Object.values(store.settings.mods).filter(Boolean).length;
  const total = MODS.length;

  return (
    <div className="sf-stack">
      <section className="sf-page-head">
        <div>
          <span className="sf-eyebrow">
            <Icon name="puzzle" size={13} />
            Mods & features
          </span>
          <h1 className="sf-page-title">Tune the interface, not the audio.</h1>
          <p className="sf-page-lead">
            Every switch below is a scoped CSS layer on top of Spotify. Turn one off and the surface
            returns to normal immediately — no restart, no binary changes.
          </p>
        </div>
        <div className="sf-page-head__actions">
          <Button variant="secondary" size="sm" onClick={() => store.setAllMods(false)} disabled={!enabledCount}>
            Turn all off
          </Button>
          <Button variant="secondary" size="sm" onClick={() => store.setAllMods(true)} disabled={enabledCount === total}>
            Enable all
          </Button>
        </div>
      </section>

      {!store.settings.enabled ? (
        <section className="sf-banner sf-banner--warn">
          <Icon name="alert" size={17} />
          <div>
            <strong>Styling is currently off.</strong>
            <p>Mods only paint while “Apply SpiceForge styling” is enabled on the studio page.</p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => store.setEnabled(true)}>
            Turn styling on
          </Button>
        </section>
      ) : null}

      <div className="sf-mod-summary">
        <div className="sf-mod-summary__count">
          <strong>
            {enabledCount}
            <span>/{total}</span>
          </strong>
          <span>mods active</span>
        </div>
        <div className="sf-mod-summary__meter">
          <span style={{ width: `${total ? (enabledCount / total) * 100 : 0}%` }} />
        </div>
        <div className="sf-mod-summary__legend">
          {MOD_GROUPS.map((group) => (
            <span key={group}>{group}</span>
          ))}
        </div>
      </div>

      {MOD_GROUPS.map((group) => {
        const groupMods = MODS.filter((mod) => mod.group === group);
        if (!groupMods.length) return null;
        return (
          <section className="sf-mod-group" key={group}>
            <header className="sf-mod-group__head">
              <h2>{group}</h2>
              <span>
                {groupMods.filter((mod) => store.settings.mods[mod.id]).length}/{groupMods.length} on
              </span>
            </header>
            <div className="sf-mod-list">
              {groupMods.map((mod) => (
                <ModRow mod={mod} key={mod.id} />
              ))}
            </div>
          </section>
        );
      })}

      <section className="sf-note sf-note--limits">
        <span className="sf-note__icon">
          <Icon name="lock" size={18} />
        </span>
        <div>
          <strong>What SpiceForge will never do</strong>
          <p>
            No ad blocking, no DRM or download tricks, no Premium unlocking, no credential handling and no
            telemetry. Mods that depend on a Spotify surface we cannot detect are marked so you know before
            you flip the switch.
          </p>
        </div>
      </section>
    </div>
  );
}
