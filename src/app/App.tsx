import React from "./compat/react.ts";
import type { ReactNode } from "react";
import { formatChord } from "../engine/shortcuts.ts";
import { APP_NAME, APP_VERSION, REPO_URL } from "../shared/meta.ts";
import { DashboardModals } from "./modals.tsx";
import { AboutPage } from "./pages/about.tsx";
import { DesignPage } from "./pages/design.tsx";
import { ModsPage } from "./pages/mods.tsx";
import { SavedPage } from "./pages/saved.tsx";
import { ShortcutsPage } from "./pages/shortcuts.tsx";
import { StudioPage } from "./pages/studio.tsx";
import { useDashboard, type PageId } from "./store.ts";
import { Button, IconButton, Toast } from "./ui.tsx";
import { Icon, type IconName } from "./icons.tsx";
import { cx } from "./ui.tsx";

interface NavItem {
  id: PageId;
  label: string;
  icon: IconName;
  title: string;
  subtitle: string;
}

const NAV: NavItem[] = [
  {
    id: "studio",
    label: "Studio",
    icon: "palette",
    title: "Theme studio",
    subtitle: "Presets, live preview and the master switch"
  },
  {
    id: "design",
    label: "Designer",
    icon: "sliders",
    title: "Designer",
    subtitle: "Palette, typography, shape and canvas"
  },
  {
    id: "mods",
    label: "Mods",
    icon: "puzzle",
    title: "Mods & features",
    subtitle: "Interface changes, each independently reversible"
  },
  {
    id: "shortcuts",
    label: "Shortcuts",
    icon: "keyboard",
    title: "Shortcuts",
    subtitle: "Playback and dashboard chords"
  },
  {
    id: "saved",
    label: "Themes",
    icon: "bookmark",
    title: "Your themes",
    subtitle: "Saved looks, export, import and sharing"
  },
  {
    id: "about",
    label: "About",
    icon: "info",
    title: "About & compatibility",
    subtitle: "What is installed, what it can see, how to remove it"
  }
];

const PAGES: Record<PageId, () => ReactNode> = {
  studio: StudioPage,
  design: DesignPage,
  mods: ModsPage,
  shortcuts: ShortcutsPage,
  saved: SavedPage,
  about: AboutPage
};

export function App(): ReactNode {
  const store = useDashboard();
  const nav = NAV.find((item) => item.id === store.page) ?? NAV[0]!;
  const Page = PAGES[store.page];
  const activeMods = Object.values(store.settings.mods).filter(Boolean).length;
  const shortcutHint = formatChord(store.settings.shortcuts.openDashboard);

  return (
    <div className="sf-app">
      <div className="sf-aurora" aria-hidden="true" />

      <aside className="sf-rail">
        <div className="sf-brand">
          <span className="sf-brand__mark">
            <Icon name="brush" size={20} />
          </span>
          <span className="sf-brand__text">
            <strong>{APP_NAME}</strong>
            <small>v{APP_VERSION}</small>
          </span>
        </div>

        <nav className="sf-nav" aria-label="SpiceForge sections">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={cx("sf-nav__item", store.page === item.id && "is-active")}
              aria-current={store.page === item.id ? "page" : undefined}
              aria-label={item.label}
              onClick={() => store.setPage(item.id)}
            >
              <span className="sf-nav__icon">
                <Icon name={item.icon} size={18} />
              </span>
              <span className="sf-nav__label">{item.label}</span>
              {item.id === "mods" && activeMods ? <span className="sf-nav__count">{activeMods}</span> : null}
            </button>
          ))}
        </nav>

        <div className="sf-rail__foot">
          <button
            type="button"
            className={cx("sf-rail__toggle", store.settings.enabled && "is-on")}
            onClick={() => store.setEnabled(!store.settings.enabled)}
            aria-pressed={store.settings.enabled}
            aria-label={store.settings.enabled ? "Turn styling off" : "Turn styling on"}
          >
            <span className="sf-rail__toggle-dot" />
            <span>{store.settings.enabled ? "Styling on" : "Styling off"}</span>
            <Icon name="power" size={14} />
          </button>

          <div className={cx("sf-rail__mode", store.env.inSpotify ? "is-live" : "is-demo")}>
            <span />
            {store.env.inSpotify ? "Connected to Spotify" : "Preview mode"}
          </div>

          <div className="sf-rail__links">
            <button type="button" onClick={() => store.setPage("about")}>
              {shortcutHint}
            </button>
            <a href={REPO_URL} target="_blank" rel="noreferrer noopener" title="SpiceForge on GitHub">
              <Icon name="github" size={15} />
            </a>
          </div>
        </div>
      </aside>

      <main className="sf-main">
        <header className="sf-topbar">
          <div className="sf-topbar__title">
            <span className="sf-eyebrow">{APP_NAME}</span>
            <h1>{nav.title}</h1>
            <p>{nav.subtitle}</p>
          </div>
          <div className="sf-topbar__actions">
            <span className={cx("sf-chip", store.dirty ? "sf-chip--warn" : "sf-chip--ok")}>
              <Icon name={store.dirty ? "dot" : "check"} size={13} />
              {store.dirty ? "Unsaved" : "Saved"}
            </span>
            <Button variant="ghost" size="sm" icon="undo" onClick={store.revertChanges} disabled={!store.dirty}>
              Revert
            </Button>
            <Button variant="primary" size="sm" icon="check" onClick={store.applyChanges}>
              Apply changes
            </Button>
            <span className="sf-topbar__divider" />
            <IconButton
              icon="bookmark"
              label="Save theme"
              onClick={() => store.openModal({ kind: "save-theme" })}
            />
            <IconButton icon="link" label="Share this theme" onClick={store.shareCurrent} />
          </div>
        </header>

        <div className="sf-content" key={store.page}>
          <Page />
        </div>
      </main>

      <DashboardModals />
      {store.toast ? <Toast toast={store.toast} onDismiss={store.dismissToast} /> : null}
    </div>
  );
}
