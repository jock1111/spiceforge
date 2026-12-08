import React from "./compat/react.ts";
import type { ReactNode } from "react";
import { SAFE_MODE_NOTE } from "../shared/meta.ts";
import { SHORTCUTS, chordFromEvent, formatChord, normalizeChord } from "../engine/shortcuts.ts";
import type { ShortcutId } from "../engine/types.ts";
import { useDashboard } from "./store.ts";
import { Button, IconButton, Kbd, Modal, TextField } from "./ui.tsx";
import { Icon } from "./icons.tsx";
import { cx } from "./ui.tsx";

function SaveThemeModal(): ReactNode {
  const store = useDashboard();
  return (
    <Modal
      title="Save this theme"
      subtitle="Stored locally inside Spotify and available in Your themes."
      onClose={store.closeModal}
      footer={
        <>
          <Button variant="ghost" onClick={store.closeModal}>
            Cancel
          </Button>
          <Button
            variant="primary"
            icon="bookmark"
            disabled={!store.saveName.trim()}
            onClick={() => store.saveTheme(store.saveName)}
          >
            Save theme
          </Button>
        </>
      }
    >
      <TextField
        label="Theme name"
        value={store.saveName}
        onChange={store.setSaveName}
        maxLength={48}
        placeholder="My theme"
        hint="You can rename it later by applying it and saving again."
        onEnter={() => {
          if (store.saveName.trim()) store.saveTheme(store.saveName);
        }}
      />
      <p className="sf-modal-note">
        <Icon name="info" size={14} />
        Saved themes capture the design only. Mod switches and shortcuts stay in your settings.
      </p>
    </Modal>
  );
}

function ShareModal(): ReactNode {
  const store = useDashboard();
  return (
    <Modal
      title="Share this look"
      subtitle="A compact code that carries the palette, typography, shape and background colours."
      onClose={store.closeModal}
      footer={
        <>
          <Button variant="ghost" onClick={store.exportShare} icon="download">
            Download JSON
          </Button>
          <Button variant="primary" icon="copy" onClick={store.copyShareCode}>
            Copy code
          </Button>
        </>
      }
    >
      <textarea
        className="sf-textarea sf-textarea--code"
        value={store.shareCode}
        readOnly
        rows={6}
        aria-label="Share code"
        onFocus={(event) => event.currentTarget.select()}
      />
      <p className="sf-modal-note">
        <Icon name="shield" size={14} />
        Share codes never include image URLs or your saved settings — only the theme itself.
      </p>
      <details className="sf-details">
        <summary>How do I use this?</summary>
        <p>
          In SpiceForge, open <strong>Themes</strong> and choose <strong>Import</strong>, then paste the
          code. It is also accepted by the theme importer in the designer.
        </p>
      </details>
    </Modal>
  );
}

function ImportModal(): ReactNode {
  const store = useDashboard();
  return (
    <Modal
      title="Import a theme or settings file"
      subtitle="Paste a share code, a SpiceForge export, a single theme or a list of saved themes."
      onClose={store.closeModal}
      footer={
        <>
          <Button variant="ghost" onClick={store.closeModal}>
            Cancel
          </Button>
          <Button
            variant="primary"
            icon="upload"
            disabled={!store.importText.trim()}
            onClick={() => store.importFromText(store.importText)}
          >
            Import
          </Button>
        </>
      }
    >
      <label className="sf-file">
        <Icon name="fileJson" size={17} />
        <span>Choose a .json or .txt file</span>
        <input
          type="file"
          accept=".json,.txt,application/json,text/plain"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) store.importFromFile(file);
            event.target.value = "";
          }}
        />
      </label>
      <textarea
        className="sf-textarea"
        value={store.importText}
        rows={7}
        placeholder='{ "app": "SpiceForge", "kind": "theme", … }  — or  SF1.…'
        aria-label="Import payload"
        onChange={(event) => store.setImportText(event.target.value)}
      />
      <p className="sf-modal-note">
        <Icon name="lock" size={14} />
        Imported values are validated and clamped before they are used. Anything unrecognised is ignored.
      </p>
    </Modal>
  );
}

function ResetThemeModal(): ReactNode {
  const store = useDashboard();
  return (
    <Modal
      title="Reset this theme?"
      subtitle="Every control returns to the selected preset. Your saved themes are untouched."
      onClose={store.closeModal}
      footer={
        <>
          <Button variant="ghost" onClick={store.closeModal}>
            Cancel
          </Button>
          <Button
            variant="primary"
            icon="undo"
            onClick={() => {
              store.resetThemeToPreset();
              store.closeModal();
            }}
          >
            Reset controls
          </Button>
        </>
      }
    >
      <p className="sf-modal-body">
        This discards palette, typography, shape, background and sidebar changes in the current design.
        It does not delete anything you saved.
      </p>
    </Modal>
  );
}

function RestoreModal(): ReactNode {
  const store = useDashboard();
  return (
    <Modal
      title="Restore SpiceForge defaults?"
      subtitle="The theme, mods and shortcuts return to their factory values."
      onClose={store.closeModal}
      footer={
        <>
          <Button variant="ghost" onClick={store.closeModal}>
            Cancel
          </Button>
          <Button variant="danger" icon="undo" onClick={store.restoreFactory}>
            Restore defaults
          </Button>
        </>
      }
    >
      <ul className="sf-modal-list">
        <li>Styling switches off, so Spotify returns to its normal look.</li>
        <li>All mods and every shortcut reset.</li>
        <li>Saved themes stay in Your themes until you delete them.</li>
      </ul>
      <p className="sf-modal-note">
        <Icon name="shield" size={14} />
        {SAFE_MODE_NOTE}
      </p>
    </Modal>
  );
}

function ShortcutModal({ id }: { id: ShortcutId }): ReactNode {
  const store = useDashboard();
  const definition = SHORTCUTS.find((shortcut) => shortcut.id === id)!;
  const [chord, setChord] = React.useState(store.settings.shortcuts[id]);
  const [message, setMessage] = React.useState<string | null>(null);
  const setRecording = store.setRecording;

  React.useEffect(() => {
    setRecording(true);
    const onKey = (event: KeyboardEvent) => {
      // Escape closes the dialog and Tab moves focus inside it: the Modal's trap
      // owns both. Swallowing Tab here would make the footer unreachable.
      if (event.key === "Escape" || event.key === "Tab") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const next = chordFromEvent(event);
      if (!next) {
        setMessage("Add Ctrl, Alt or the Windows key, then a letter, number, arrow or function key.");
        return;
      }
      setChord(next);
      setMessage(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      setRecording(false);
    };
  }, [setRecording]);

  const normalized = normalizeChord(chord);
  const conflict = normalized
    ? SHORTCUTS.find(
        (shortcut) =>
          shortcut.id !== id && normalizeChord(store.settings.shortcuts[shortcut.id]) === normalized
      )
    : undefined;

  return (
    <Modal
      title={`Record a shortcut for ${definition.name}`}
      subtitle="Press the combination you want while this dialog is open."
      onClose={store.closeModal}
      footer={
        <>
          <Button variant="ghost" onClick={store.closeModal}>
            Cancel
          </Button>
          <Button
            variant="primary"
            icon="check"
            disabled={!normalized || Boolean(conflict)}
            onClick={() => {
              if (!normalized) return;
              store.setShortcut(id, normalized);
              store.closeModal();
              store.notify(`${definition.name} set to ${formatChord(normalized)} — apply changes to keep it`, "success");
            }}
          >
            Save shortcut
          </Button>
        </>
      }
    >
      <div className={cx("sf-recorder", message && "has-error")}>
        <span className="sf-recorder__keys">
          <Kbd>{formatChord(chord)}</Kbd>
        </span>
        <p>{message ?? "Recording — press your new key combination."}</p>
      </div>
      {conflict ? (
        <p className="sf-inline-error">
          <Icon name="alert" size={13} />
          Already used by “{conflict.name}”. Pick a different combination.
        </p>
      ) : null}
      <div className="sf-recorder__footer">
        <Button size="sm" variant="quiet" icon="undo" onClick={() => setChord(definition.fallback)}>
          Use default ({formatChord(definition.fallback)})
        </Button>
        <span className="sf-field__hint">Esc closes without saving.</span>
      </div>
    </Modal>
  );
}

export function DashboardModals(): ReactNode {
  const store = useDashboard();
  if (!store.modal) return null;
  switch (store.modal.kind) {
    case "save-theme":
      return <SaveThemeModal />;
    case "share":
      return <ShareModal />;
    case "import":
      return <ImportModal />;
    case "confirm-reset":
      return <ResetThemeModal />;
    case "confirm-restore":
      return <RestoreModal />;
    case "shortcut":
      return <ShortcutModal id={store.modal.id} />;
    default:
      return null;
  }
}
