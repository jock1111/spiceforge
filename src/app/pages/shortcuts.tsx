import React from "../compat/react.ts";
import type { ReactNode } from "react";
import {
  DEFAULT_SHORTCUTS,
  SHORTCUTS,
  findShortcutConflicts,
  formatChord
} from "../../engine/shortcuts.ts";
import { useDashboard } from "../store.ts";
import { Badge, Button, Switch } from "../ui.tsx";
import { Icon } from "../icons.tsx";
import { cx } from "../ui.tsx";

export function ShortcutsPage(): ReactNode {
  const store = useDashboard();
  const conflicts = findShortcutConflicts(store.settings.shortcuts);
  const conflictIds = new Set(Object.values(conflicts).flat());
  const modOn = store.settings.mods.shortcuts;
  const appliedShortcuts = store.applied.mods.shortcuts;
  const shortcutsDirty =
    modOn !== appliedShortcuts ||
    JSON.stringify(store.settings.shortcuts) !== JSON.stringify(store.applied.shortcuts);
  const shortcutDescription = !appliedShortcuts
    ? modOn
      ? "Apply changes to start listening for these chords."
      : "Turn this on to activate the map below."
    : shortcutsDirty
      ? "The applied chords are still active. Apply changes to switch to this draft."
      : "Listening for your chords while Spotify is focused.";

  return (
    <div className="sf-stack">
      <section className="sf-page-head">
        <div>
          <span className="sf-eyebrow">
            <Icon name="keyboard" size={13} />
            Shortcuts
          </span>
          <h1 className="sf-page-title">Control playback without leaving the keyboard.</h1>
          <p className="sf-page-lead">
            Chords need Ctrl, Alt or the Windows key so they never collide with Spotify's single-key
            shortcuts. They are ignored while you type in search or a dialog.
          </p>
        </div>
        <div className="sf-page-head__actions">
          <Button
            size="sm"
            variant="secondary"
            icon="undo"
            onClick={() => {
              store.resetShortcuts();
              store.notify("Shortcuts reset to their defaults", "info");
            }}
          >
            Reset all
          </Button>
        </div>
      </section>

      <section className="sf-panel sf-panel--inline">
        <Switch
          checked={modOn}
          onChange={(value) => store.setMod("shortcuts", value)}
          label="Enable custom shortcuts"
          description={shortcutDescription}
        />
        {!store.settings.enabled && appliedShortcuts ? (
          <Badge tone="warn">Styling is off — shortcuts still work independently</Badge>
        ) : null}
      </section>

      <section className="sf-shortcut-list">
        <header className="sf-shortcut-list__head">
          <span>Action</span>
          <span>Key combination</span>
        </header>
        {SHORTCUTS.map((shortcut) => {
          const chord = store.settings.shortcuts[shortcut.id];
          const isDefault = chord === DEFAULT_SHORTCUTS[shortcut.id];
          const conflict = conflictIds.has(shortcut.id);
          return (
            <div className={cx("sf-shortcut", conflict && "has-conflict")} key={shortcut.id}>
              <div className="sf-shortcut__text">
                <h3>
                  {shortcut.name}
                  {isDefault ? <span className="sf-shortcut__default">default</span> : null}
                </h3>
                <p>{shortcut.description}</p>
              </div>
              <div className="sf-shortcut__actions">
                {conflict ? (
                  <span className="sf-mod__warn">
                    <Icon name="alert" size={13} />
                    Duplicate
                  </span>
                ) : null}
                <button
                  type="button"
                  className="sf-chord"
                  onClick={() => store.openModal({ kind: "shortcut", id: shortcut.id })}
                  title="Record a new combination"
                >
                  {formatChord(chord)}
                  <Icon name="sliders" size={13} />
                </button>
                {!isDefault ? (
                  <button
                    type="button"
                    className="sf-chord__reset"
                    aria-label={`Reset ${shortcut.name}`}
                    title="Reset to default"
                    onClick={() => store.setShortcut(shortcut.id, DEFAULT_SHORTCUTS[shortcut.id])}
                  >
                    <Icon name="undo" size={14} />
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </section>

      {Object.keys(conflicts).length ? (
        <section className="sf-banner sf-banner--warn">
          <Icon name="alert" size={17} />
          <div>
            <strong>Some shortcuts share a chord.</strong>
            <p>
              Duplicates are ambiguous, so the first match wins. Give each action its own combination
              before applying.
            </p>
          </div>
        </section>
      ) : null}

      <section className="sf-note">
        <span className="sf-note__icon">
          <Icon name="info" size={18} />
        </span>
        <div>
          <strong>How the keys are wired</strong>
          <p>
            SpiceForge listens in the capture phase and only intercepts chords it owns. Playback actions
            call Spotify's own player API, so nothing is simulated or injected. If a future Spotify build
            removes a control, the shortcut reports an error instead of failing silently.
          </p>
        </div>
      </section>
    </div>
  );
}
