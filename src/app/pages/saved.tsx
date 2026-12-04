import React from "../compat/react.ts";
import type { ReactNode } from "react";
import type { SavedTheme } from "../../engine/types.ts";
import { timestampLabel } from "../file.ts";
import { useDashboard } from "../store.ts";
import { Badge, Button, EmptyState, IconButton, TextField } from "../ui.tsx";
import { Icon } from "../icons.tsx";
import { ThemeThumb } from "../preview.tsx";
import { cx } from "../ui.tsx";

function SavedCard({ saved }: { saved: SavedTheme }): ReactNode {
  const store = useDashboard();
  const [confirming, setConfirming] = React.useState(false);

  React.useEffect(() => {
    if (!confirming) return;
    const timer = setTimeout(() => setConfirming(false), 4000);
    return () => clearTimeout(timer);
  }, [confirming]);

  return (
    <article className="sf-saved-card">
      <ThemeThumb theme={saved.theme} />
      <div className="sf-saved-card__body">
        <div className="sf-saved-card__head">
          <h3>{saved.name}</h3>
          <Badge tone={saved.theme.mood === "dark" ? "neutral" : "accent"}>{saved.theme.mood}</Badge>
        </div>
        <p className="sf-saved-card__date">
          <Icon name="clock" size={12} /> Saved {timestampLabel(saved.createdAt)}
        </p>
        <div className="sf-saved-card__actions">
          <Button size="sm" variant="primary" icon="check" onClick={() => store.applySaved(saved.id)}>
            Apply
          </Button>
          <IconButton icon="link" label={`Share ${saved.name}`} onClick={() => store.shareSaved(saved.id)} />
          <IconButton icon="download" label={`Export ${saved.name}`} onClick={() => store.exportSaved(saved.id)} />
          {confirming ? (
            <Button
              size="sm"
              variant="danger"
              icon="trash"
              onClick={() => store.deleteSaved(saved.id)}
              title="Click again to delete"
            >
              Delete?
            </Button>
          ) : (
            <IconButton
              icon="trash"
              label={`Delete ${saved.name}`}
              onClick={() => setConfirming(true)}
            />
          )}
        </div>
      </div>
    </article>
  );
}

export function SavedPage(): ReactNode {
  const store = useDashboard();
  const [name, setName] = React.useState(store.settings.activeTheme.name);

  React.useEffect(() => {
    setName(store.settings.activeTheme.name);
  }, [store.settings.activeTheme.name]);

  return (
    <div className="sf-stack">
      <section className="sf-page-head">
        <div>
          <span className="sf-eyebrow">
            <Icon name="bookmark" size={13} />
            Your themes
          </span>
          <h1 className="sf-page-title">Keep the looks you love.</h1>
          <p className="sf-page-lead">
            Saved themes live next to your settings inside Spotify, so they survive restarts. Export them
            as JSON or share a compact code with a friend.
          </p>
        </div>
      </section>

      <section className="sf-panel sf-panel--save">
        <div className="sf-save-current">
          <span className="sf-save-current__icon">
            <Icon name="plus" size={18} />
          </span>
          <div className="sf-save-current__field">
            <TextField
              label="Save the current design"
              value={name}
              onChange={setName}
              maxLength={48}
              placeholder="Theme name"
              hint="Saves the palette, layout, background and controls — not your mod switches."
            />
          </div>
          <Button
            variant="primary"
            icon="bookmark"
            disabled={!name.trim()}
            onClick={() => store.saveTheme(name.trim())}
          >
            Save theme
          </Button>
        </div>
      </section>

      {store.themes.length ? (
        <section className="sf-saved-grid">
          {store.themes.map((saved) => (
            <SavedCard saved={saved} key={saved.id} />
          ))}
        </section>
      ) : (
        <EmptyState icon="bookmark" title="No saved themes yet">
          <p>
            Apply a preset you like, tune it in the designer, then save it here. Saved themes can be
            exported and imported on any SpiceForge installation.
          </p>
          <Button variant="secondary" icon="sliders" onClick={() => store.setPage("design")}>
            Open the designer
          </Button>
        </EmptyState>
      )}

      <section className="sf-panel sf-panel--transfer">
        <div className="sf-transfer">
          <div>
            <span className="sf-eyebrow">Portability</span>
            <h2>Back up or move everything</h2>
            <p>
              Exports are plain JSON with a schema version. Import accepts exports, a single theme, a
              saved-theme list or a share code.
            </p>
          </div>
          <div className="sf-transfer__actions">
            <Button variant="secondary" icon="upload" onClick={() => store.openModal({ kind: "import" })}>
              Import
            </Button>
            <Button variant="secondary" icon="download" onClick={store.exportAll} disabled={!store.themes.length}>
              Export themes
            </Button>
            <Button variant="ghost" icon="download" onClick={store.exportSettings}>
              Export settings
            </Button>
          </div>
        </div>
        <div className={cx("sf-transfer__badge", store.themes.length ? "is-filled" : "")}>
          <Icon name="fileJson" size={15} />
          {store.themes.length} saved · {store.themes.length ? "ready to export" : "nothing to export"}
        </div>
      </section>
    </div>
  );
}
