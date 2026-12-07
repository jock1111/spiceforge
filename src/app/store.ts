import React from "./compat/react.ts";
import type { ReactNode } from "react";
import {
  isRuntimeListenerActive,
  prefersDarkScheme,
  publishSettings,
  resolveTheme,
  shouldPublishPreview,
  type PublishedSettings
} from "../engine/apply.ts";
import { createDefaultSettings } from "../engine/defaults.ts";
import { detectEnvironment } from "../engine/environment.ts";
import { PRESETS, cloneTheme, themeFromPreset } from "../engine/presets.ts";
import { commitSettings, setShortcutRecording } from "../engine/runtime.ts";
import { DEFAULT_SHORTCUTS } from "../engine/shortcuts.ts";
import {
  MAX_SAVED_THEMES,
  MAX_THEME_NAME,
  createEnvelope,
  createSavedTheme,
  createShareCode,
  loadSavedThemes,
  loadSettings,
  parseImport,
  saveSavedThemes,
  sanitizeSettings,
  serializeEnvelope,
  settingsEqual,
  themesEqual
} from "../engine/storage.ts";
import { copyText, downloadText, readTextFile, slugify } from "./file.ts";
import type { ToastMessage } from "./ui.tsx";
import type {
  BackgroundConfig,
  EnvironmentInfo,
  ModId,
  SavedTheme,
  Settings,
  ShortcutId,
  SidebarConfig,
  ThemeColors,
  ThemeConfig,
  ThemeStyle
} from "../engine/types.ts";

export type PageId = "studio" | "design" | "mods" | "shortcuts" | "saved" | "about";

export type ModalState =
  | { kind: "save-theme" }
  | { kind: "import" }
  | { kind: "share" }
  | { kind: "confirm-reset" }
  | { kind: "confirm-restore" }
  | { kind: "shortcut"; id: ShortcutId }
  | null;

export interface DashboardStore {
  settings: Settings;
  applied: Settings;
  themes: SavedTheme[];
  env: EnvironmentInfo;
  page: PageId;
  setPage: (page: PageId) => void;
  search: string;
  setSearch: (value: string) => void;
  dirty: boolean;
  toast: ToastMessage | null;
  notify: (message: string, tone?: ToastMessage["tone"]) => void;
  dismissToast: () => void;
  modal: ModalState;
  openModal: (modal: ModalState) => void;
  closeModal: () => void;
  shareCode: string;
  saveName: string;
  setSaveName: (value: string) => void;
  importText: string;
  setImportText: (value: string) => void;
  recording: boolean;
  setRecording: (value: boolean) => void;
  effectiveTheme: ThemeConfig;
  activePresetId: string | null;
  isCustomized: boolean;
  setEnabled: (value: boolean) => void;
  setAutoSystemTheme: (value: boolean) => void;
  selectPreset: (presetId: string) => void;
  applyTheme: (theme: ThemeConfig) => void;
  updateColor: (key: keyof ThemeColors, value: string) => void;
  updateStyle: (patch: Partial<ThemeStyle>) => void;
  updateBackground: (patch: Partial<BackgroundConfig>) => void;
  updateSidebar: (patch: Partial<SidebarConfig>) => void;
  renameTheme: (name: string) => void;
  setMod: (id: ModId, value: boolean) => void;
  setAllMods: (value: boolean) => void;
  setShortcut: (id: ShortcutId, chord: string) => void;
  resetShortcuts: () => void;
  applyChanges: () => void;
  revertChanges: () => void;
  resetThemeToPreset: () => void;
  restoreFactory: () => void;
  saveTheme: (name: string) => void;
  applySaved: (id: string) => void;
  deleteSaved: (id: string) => void;
  shareCurrent: () => void;
  copyShareCode: () => void;
  exportTheme: () => void;
  exportShare: () => void;
  exportSettings: () => void;
  exportAll: () => void;
  shareSaved: (id: string) => void;
  exportSaved: (id: string) => void;
  importFromText: (text: string) => boolean;
  importFromFile: (file: File) => void;
  refreshEnvironment: () => void;
}

const StoreContext = React.createContext<DashboardStore | null>(null);

export function useDashboard(): DashboardStore {
  const store = React.useContext(StoreContext);
  if (!store) throw new Error("useDashboard must be used inside <DashboardProvider>");
  return store;
}

function cloneSettingsSafe(settings: Settings): Settings {
  return {
    ...settings,
    activeTheme: cloneTheme(settings.activeTheme),
    mods: { ...settings.mods },
    shortcuts: { ...settings.shortcuts }
  };
}

export function DashboardProvider({ children }: { children: ReactNode }): ReactNode {
  const [settings, setSettings] = React.useState<Settings>(() => loadSettings());
  const [applied, setApplied] = React.useState<Settings>(() => loadSettings());
  const [themes, setThemes] = React.useState<SavedTheme[]>(() => loadSavedThemes());
  const [env, setEnv] = React.useState<EnvironmentInfo>(() => detectEnvironment());
  const [systemDark, setSystemDark] = React.useState(() => prefersDarkScheme());
  const [page, setPage] = React.useState<PageId>("studio");
  const [search, setSearch] = React.useState("");
  const [toast, setToast] = React.useState<ToastMessage | null>(null);
  const [modal, setModal] = React.useState<ModalState>(null);
  const [shareCode, setShareCode] = React.useState("");
  const [shareTheme, setShareTheme] = React.useState<ThemeConfig | null>(null);
  const [saveName, setSaveName] = React.useState("");
  const [importText, setImportText] = React.useState("");
  const [recording, setRecordingState] = React.useState(false);
  const toastId = React.useRef(0);
  const latestSettings = React.useRef(settings);
  latestSettings.current = settings;
  // The last settings this dashboard actually published, so a state update that
  // only echoes them (Apply, Revert) does not paint the stylesheet again.
  const lastPublished = React.useRef<PublishedSettings | null>(null);

  const notify = React.useCallback((message: string, tone: ToastMessage["tone"] = "info") => {
    toastId.current += 1;
    setToast({ id: toastId.current, message, tone });
  }, []);

  const dismissToast = React.useCallback(() => setToast(null), []);

  React.useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      setToast((current) => (current && current.id === toast.id ? null : current));
    }, 4200);
    return () => clearTimeout(timer);
  }, [toast]);

  /** Live preview: draft changes reach the Spotify surface without being saved. */
  React.useEffect(() => {
    // Apply and Revert set exactly the settings they just published. Publishing
    // them again here would compile and inject the same stylesheet a second
    // time, so only real draft edits (and the initial mount) go out.
    if (!shouldPublishPreview(settings, lastPublished.current)) return;
    const timer = setTimeout(() => {
      try {
        // One painter: the runtime listener when it is active, otherwise this
        // bundle. Applying locally as well would compile and inject the same
        // stylesheet twice for every draft edit. The extension also gets the
        // draft so song/system watchers cannot overwrite it with the last
        // persisted settings.
        publishSettings(settings, { persist: false, preview: true });
        lastPublished.current = { settings, viaListener: isRuntimeListenerActive() };
      } catch (error) {
        console.warn("[SpiceForge] live preview failed", error);
      }
    }, 90);
    return () => clearTimeout(timer);
  }, [settings]);

  React.useEffect(() => {
    const media = globalThis.matchMedia?.("(prefers-color-scheme: dark)");
    if (!media?.addEventListener) return;
    const handler = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    media.addEventListener("change", handler);
    return () => media.removeEventListener("change", handler);
  }, []);

  React.useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ message?: string; tone?: ToastMessage["tone"] }>).detail;
      if (detail?.message) notify(detail.message, detail.tone ?? "info");
    };
    window.addEventListener("spiceforge:toast", handler);
    return () => window.removeEventListener("spiceforge:toast", handler);
  }, [notify]);

  React.useEffect(() => {
    const refresh = () => setEnv(detectEnvironment());
    const timer = setTimeout(refresh, 600);
    window.addEventListener("resize", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", refresh);
    };
  }, []);

  const update = React.useCallback((updater: (draft: Settings) => void) => {
    setSettings((previous) => {
      const draft = cloneSettingsSafe(previous);
      updater(draft);
      return draft;
    });
  }, []);

  const commit = React.useCallback(
    (next: Settings, message: string) => {
      try {
        const result = commitSettings(next);
        lastPublished.current = { settings: result.settings, viaListener: isRuntimeListenerActive() };
        setSettings(result.settings);
        setApplied(result.settings);
        setThemes(loadSavedThemes());
        if (result.persisted) {
          notify(message, "success");
        } else {
          notify("Applied for this session, but Spotify could not persist the settings.", "error");
        }
        return result.settings;
      } catch (error) {
        console.error("[SpiceForge] commit failed", error);
        notify("Could not apply changes. Reopen the dashboard and try again.", "error");
        return null;
      }
    },
    [notify]
  );

  const setRecording = React.useCallback((value: boolean) => {
    setRecordingState(value);
    try {
      setShortcutRecording(value);
    } catch {
      /* runtime may not be running in the harness */
    }
  }, []);

  const setEnabled = React.useCallback(
    (value: boolean) => {
      update((draft) => {
        draft.enabled = value;
      });
    },
    [update]
  );

  const setAutoSystemTheme = React.useCallback(
    (value: boolean) => {
      update((draft) => {
        draft.autoSystemTheme = value;
      });
    },
    [update]
  );

  const selectPreset = React.useCallback(
    (presetId: string) => {
      const preset = PRESETS.find((entry) => entry.id === presetId);
      if (!preset) return;
      update((draft) => {
        draft.activeTheme = themeFromPreset(preset);
      });
    },
    [update]
  );

  const applyTheme = React.useCallback(
    (theme: ThemeConfig) => {
      const next = cloneSettingsSafe(latestSettings.current);
      next.activeTheme = cloneTheme(theme);
      next.enabled = true;
      commit(next, `Applied ${theme.name} to Spotify`);
    },
    [commit]
  );

  const updateColor = React.useCallback(
    (key: keyof ThemeColors, value: string) => {
      update((draft) => {
        draft.activeTheme.colors[key] = value;
        draft.activeTheme.updatedAt = Date.now();
      });
    },
    [update]
  );

  const updateStyle = React.useCallback(
    (patch: Partial<ThemeStyle>) => {
      update((draft) => {
        draft.activeTheme.style = { ...draft.activeTheme.style, ...patch };
        draft.activeTheme.updatedAt = Date.now();
      });
    },
    [update]
  );

  const updateBackground = React.useCallback(
    (patch: Partial<BackgroundConfig>) => {
      update((draft) => {
        draft.activeTheme.style.background = { ...draft.activeTheme.style.background, ...patch };
        draft.activeTheme.updatedAt = Date.now();
      });
    },
    [update]
  );

  const updateSidebar = React.useCallback(
    (patch: Partial<SidebarConfig>) => {
      update((draft) => {
        draft.activeTheme.style.sidebar = { ...draft.activeTheme.style.sidebar, ...patch };
        draft.activeTheme.updatedAt = Date.now();
      });
    },
    [update]
  );

  const renameTheme = React.useCallback(
    (name: string) => {
      update((draft) => {
        draft.activeTheme.name = name.slice(0, MAX_THEME_NAME);
      });
    },
    [update]
  );

  const setMod = React.useCallback(
    (id: ModId, value: boolean) => {
      update((draft) => {
        draft.mods[id] = value;
      });
    },
    [update]
  );

  const setAllMods = React.useCallback(
    (value: boolean) => {
      update((draft) => {
        for (const key of Object.keys(draft.mods) as ModId[]) draft.mods[key] = value;
      });
    },
    [update]
  );

  const setShortcut = React.useCallback(
    (id: ShortcutId, chord: string) => {
      update((draft) => {
        draft.shortcuts[id] = chord;
      });
    },
    [update]
  );

  const resetShortcuts = React.useCallback(() => {
    update((draft) => {
      draft.shortcuts = { ...DEFAULT_SHORTCUTS };
    });
  }, [update]);

  const applyChanges = React.useCallback(() => {
    commit(latestSettings.current, "Saved and applied to Spotify");
  }, [commit]);

  const revertChanges = React.useCallback(() => {
    const restored = cloneSettingsSafe(applied);
    setSettings(restored);
    try {
      publishSettings(restored, { persist: false, commit: true });
      lastPublished.current = { settings: restored, viaListener: isRuntimeListenerActive() };
    } catch {
      /* nothing to paint outside Spotify */
    }
    notify("Reverted to the last applied settings", "info");
  }, [applied, notify]);

  const resetThemeToPreset = React.useCallback(() => {
    update((draft) => {
      const preset =
        PRESETS.find((entry) => entry.id === draft.activeTheme.presetId) ?? PRESETS[0]!;
      draft.activeTheme = themeFromPreset(preset);
    });
    notify("Theme reset to its preset", "info");
  }, [notify, update]);

  const restoreFactory = React.useCallback(() => {
    const next = createDefaultSettings();
    next.enabled = false;
    commit(next, "SpiceForge restored to defaults");
    setModal(null);
  }, [commit]);

  const saveTheme = React.useCallback(
    (name: string) => {
      const saved = createSavedTheme(name, latestSettings.current.activeTheme);
      const next = [saved, ...themes].slice(0, MAX_SAVED_THEMES);
      if (!saveSavedThemes(next)) {
        notify("Could not save the theme — Spotify's storage is unavailable.", "error");
        return;
      }
      setThemes(next);
      setModal(null);
      notify(`Saved "${saved.name}" to your themes`, "success");
    },
    [notify, themes]
  );

  const applySaved = React.useCallback(
    (id: string) => {
      const saved = themes.find((entry) => entry.id === id);
      if (!saved) return;
      applyTheme({ ...cloneTheme(saved.theme), name: saved.name });
    },
    [applyTheme, themes]
  );

  const deleteSaved = React.useCallback(
    (id: string) => {
      const target = themes.find((entry) => entry.id === id);
      const next = themes.filter((entry) => entry.id !== id);
      if (!saveSavedThemes(next)) {
        notify("Could not update your saved themes.", "error");
        return;
      }
      setThemes(next);
      if (target) notify(`Deleted "${target.name}"`, "info");
    },
    [notify, themes]
  );

  const shareCurrent = React.useCallback(() => {
    const theme = latestSettings.current.activeTheme;
    setShareTheme(theme);
    setShareCode(createShareCode(theme));
    setModal({ kind: "share" });
  }, []);

  const copyShareCode = React.useCallback(() => {
    const code = shareCode || createShareCode(shareTheme ?? latestSettings.current.activeTheme);
    setShareCode(code);
    void copyText(code).then((copied) => {
      notify(
        copied ? "Share code copied to the clipboard" : "Could not copy — select the code manually",
        copied ? "success" : "error"
      );
    });
  }, [notify, shareCode, shareTheme]);

  const exportTheme = React.useCallback(() => {
    const theme = latestSettings.current.activeTheme;
    const envelope = createEnvelope("theme", { theme: sanitizeSettings(latestSettings.current).activeTheme });
    downloadText(`spiceforge-theme-${slugify(theme.name)}.json`, serializeEnvelope(envelope));
    notify("Theme exported as JSON", "success");
  }, [notify]);

  const exportSettings = React.useCallback(() => {
    const envelope = createEnvelope("settings", { settings: latestSettings.current });
    downloadText("spiceforge-settings.json", serializeEnvelope(envelope));
    notify("Settings exported as JSON", "success");
  }, [notify]);

  const exportAll = React.useCallback(() => {
    const envelope = createEnvelope("themes", { themes });
    downloadText("spiceforge-themes.json", serializeEnvelope(envelope));
    notify(`Exported ${themes.length} saved theme${themes.length === 1 ? "" : "s"}`, "success");
  }, [notify, themes]);

  const shareSaved = React.useCallback(
    (id: string) => {
      const saved = themes.find((entry) => entry.id === id);
      if (!saved) return;
      setShareTheme(saved.theme);
      setShareCode(createShareCode(saved.theme));
      setModal({ kind: "share" });
    },
    [themes]
  );

  const exportShare = React.useCallback(() => {
    const theme = shareTheme ?? latestSettings.current.activeTheme;
    const envelope = createEnvelope("theme", { theme });
    downloadText(`spiceforge-theme-${slugify(theme.name)}.json`, serializeEnvelope(envelope));
    notify("Theme exported as JSON", "success");
  }, [notify, shareTheme]);

  const exportSaved = React.useCallback(
    (id: string) => {
      const saved = themes.find((entry) => entry.id === id);
      if (!saved) return;
      const envelope = createEnvelope("theme", { theme: saved.theme });
      downloadText(`spiceforge-theme-${slugify(saved.name)}.json`, serializeEnvelope(envelope));
      notify(`Exported "${saved.name}"`, "success");
    },
    [notify, themes]
  );

  const importFromText = React.useCallback(
    (text: string): boolean => {
      const result = parseImport(text);
      if (!result) {
        notify("That is not a SpiceForge theme, share code or export file.", "error");
        return false;
      }
      if (result.kind === "theme" && result.theme) {
        const next = cloneSettingsSafe(latestSettings.current);
        next.activeTheme = result.theme;
        next.enabled = true;
        commit(next, `Imported "${result.theme.name}" and applied it`);
        setModal(null);
        setImportText("");
        return true;
      }
      if (result.kind === "settings" && result.settings) {
        const next = cloneSettingsSafe(result.settings);
        next.enabled = true;
        commit(next, "Imported settings from file");
        setModal(null);
        setImportText("");
        return true;
      }
      if (result.kind === "themes" && result.themes) {
        const byId = new Map<string, SavedTheme>();
        for (const entry of [...result.themes, ...themes]) byId.set(entry.id, entry);
        const next = [...byId.values()].slice(0, MAX_SAVED_THEMES);
        if (!saveSavedThemes(next)) {
          notify("Could not store the imported themes.", "error");
          return false;
        }
        setThemes(next);
        setModal(null);
        setImportText("");
        notify(`Imported ${result.themes.length} theme${result.themes.length === 1 ? "" : "s"}`, "success");
        return true;
      }
      return false;
    },
    [commit, notify, themes]
  );

  const importFromFile = React.useCallback(
    (file: File) => {
      readTextFile(file)
        .then((text) => {
          setImportText(text.slice(0, 40000));
          importFromText(text);
        })
        .catch(() => notify("Could not read that file.", "error"));
    },
    [importFromText, notify]
  );

  const refreshEnvironment = React.useCallback(() => {
    setEnv(detectEnvironment());
    notify("Re-checked the Spotify surfaces", "info");
  }, [notify]);

  const openModal = React.useCallback((next: ModalState) => {
    if (next?.kind === "share") {
      setShareTheme(latestSettings.current.activeTheme);
      setShareCode(createShareCode(latestSettings.current.activeTheme));
    }
    if (next?.kind === "save-theme") {
      setSaveName(latestSettings.current.activeTheme.name);
    }
    setModal(next);
  }, []);

  const closeModal = React.useCallback(() => {
    setModal(null);
    setShareTheme(null);
    setRecordingState(false);
    try {
      setShortcutRecording(false);
    } catch {
      /* ignore */
    }
  }, []);

  const activePresetId = React.useMemo(() => {
    const match = PRESETS.find((preset) => themesEqual(themeFromPreset(preset), settings.activeTheme));
    return match?.id ?? null;
  }, [settings.activeTheme]);

  const effectiveTheme = React.useMemo(() => resolveTheme(settings, systemDark), [settings, systemDark]);

  const store: DashboardStore = {
    settings,
    applied,
    themes,
    env,
    page,
    setPage,
    search,
    setSearch,
    dirty: !settingsEqual(settings, applied),
    toast,
    notify,
    dismissToast,
    modal,
    openModal,
    closeModal,
    shareCode,
    saveName,
    setSaveName,
    importText,
    setImportText,
    recording,
    setRecording,
    effectiveTheme,
    activePresetId,
    isCustomized: activePresetId === null,
    setEnabled,
    setAutoSystemTheme,
    selectPreset,
    applyTheme,
    updateColor,
    updateStyle,
    updateBackground,
    updateSidebar,
    renameTheme,
    setMod,
    setAllMods,
    setShortcut,
    resetShortcuts,
    applyChanges,
    revertChanges,
    resetThemeToPreset,
    restoreFactory,
    saveTheme,
    applySaved,
    deleteSaved,
    shareCurrent,
    copyShareCode,
    exportTheme,
    exportShare,
    exportSettings,
    exportAll,
    shareSaved,
    exportSaved,
    importFromText,
    importFromFile,
    refreshEnvironment
  };

  return React.createElement(StoreContext.Provider, { value: store }, children);
}
