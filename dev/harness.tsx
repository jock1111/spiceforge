/**
 * Development harness.
 *
 * Reproduces just enough of the Spotify/Spicetify host to boot the *real*
 * dashboard bundle in an ordinary browser. It is not a mock UI: `main.tsx` is
 * imported dynamically after the demo host is installed, exactly the way
 * Spicetify loads a custom app.
 *
 * Run with `bun run dev` and open http://127.0.0.1:5178.
 */
import React from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";

interface DemoTrack {
  title: string;
  artist: string;
  album: string;
  duration: number;
  art: string;
}

const TRACKS: DemoTrack[] = [
  {
    title: "Forge Light",
    artist: "SpiceForge",
    album: "Signals",
    duration: 214,
    art: "linear-gradient(135deg, #6ee7a8 0%, #1ed760 45%, #0b3d2a 100%)"
  },
  {
    title: "Glass Horizon",
    artist: "Aurora District",
    album: "North of Here",
    duration: 243,
    art: "linear-gradient(140deg, #6ee7d7 0%, #0b1220 65%, #24113d 100%)"
  },
  {
    title: "Amber Miles",
    artist: "Sunset Drive",
    album: "Dusk",
    duration: 198,
    art: "linear-gradient(150deg, #ffbe6b 0%, #ff6a3d 45%, #2a0f2f 100%)"
  },
  {
    title: "Paper Lanterns",
    artist: "Meadow Dawn",
    album: "Field Notes",
    duration: 226,
    art: "linear-gradient(135deg, #f1f6ef 0%, #9ed4a8 50%, #4f9d69 100%)"
  }
];

const state = {
  playing: false,
  index: 0,
  position: 42,
  shuffle: false,
  repeat: 0,
  liked: false
};

function track(): DemoTrack {
  return TRACKS[state.index % TRACKS.length]!;
}

function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

function paintPlayer(): void {
  const current = track();
  const setText = (id: string, value: string) => {
    const node = document.getElementById(id);
    if (node) node.textContent = value;
  };
  setText("dev-track-title", current.title);
  setText("dev-track-artist", `${current.artist} · ${current.album}`);
  setText("dev-time", formatTime(state.position));
  setText("dev-duration", formatTime(current.duration));

  const art = document.getElementById("dev-art");
  if (art) art.style.background = current.art;

  const fill = document.getElementById("dev-progress-fill");
  if (fill) fill.style.width = `${Math.min(100, (state.position / current.duration) * 100)}%`;

  const play = document.getElementById("dev-play");
  if (play) {
    play.textContent = state.playing ? "❚❚" : "▶";
    play.setAttribute("aria-label", state.playing ? "Pause" : "Play");
  }

  document.getElementById("dev-shuffle")?.classList.toggle("is-active", state.shuffle);
  document.getElementById("dev-repeat")?.classList.toggle("is-active", state.repeat > 0);
  document.getElementById("dev-like")?.classList.toggle("is-liked", state.liked);
}

const Player = {
  togglePlay(): void {
    state.playing = !state.playing;
    paintPlayer();
  },
  next(): void {
    state.index = (state.index + 1) % TRACKS.length;
    state.position = 0;
    paintPlayer();
  },
  back(): void {
    state.index = (state.index - 1 + TRACKS.length) % TRACKS.length;
    state.position = 0;
    paintPlayer();
  },
  getShuffle(): boolean {
    return state.shuffle;
  },
  setShuffle(value: boolean): void {
    state.shuffle = Boolean(value);
    paintPlayer();
  },
  getRepeat(): number {
    return state.repeat;
  },
  setRepeat(value: number): void {
    const next = Number.isFinite(value) ? Number(value) : 0;
    state.repeat = Math.max(0, Math.min(2, next));
    paintPlayer();
  },
  toggleHeart(): void {
    state.liked = !state.liked;
    paintPlayer();
  }
};

class DemoTopbarButton {
  constructor(label: string, icon: string, onClick: () => void) {
    const host = document.getElementById("dev-topbar-actions");
    if (!host) return;
    const button = document.createElement("button");
    button.type = "button";
    button.title = label;
    button.innerHTML = icon;
    button.addEventListener("click", onClick);
    host.appendChild(button);
  }
}

/**
 * A miniature Spicetify surface. Only the fields SpiceForge actually reads are
 * provided; anything missing is a real compatibility test, not a stub.
 */
const SpicetifyDemo = {
  React,
  ReactDOM: {
    createRoot: (container: Element | DocumentFragment) => createRoot(container as Element),
    render: (node: ReactNode, container: Element | DocumentFragment) => {
      const root = createRoot(container as Element);
      root.render(node);
      return root;
    },
    unmountComponentAtNode: () => true
  },
  Config: {
    version: "2.38.4",
    "spotify-version": "1.2.52.442",
    current_theme: "",
    color_scheme: "",
    inject_css: "1",
    replace_colors: "0",
    custom_apps: "spiceforge",
    extensions: "spiceforge.js"
  },
  Player,
  Platform: {
    History: {
      push(route: string): void {
        const hint = document.getElementById("dev-hint");
        if (hint) hint.textContent = `route → ${route} · browser preview of the real custom-app bundle`;
        console.info("[harness] History.push", route);
      }
    }
  },
  Topbar: {
    Button: DemoTopbarButton
  },
  showNotification(message: string): void {
    console.info("[harness] notification", message);
  }
};

const host = globalThis as unknown as {
  Spicetify?: typeof SpicetifyDemo;
  __spiceforgeHarness?: boolean;
};

host.__spiceforgeHarness = true;
host.Spicetify = SpicetifyDemo;

// Screenshot tooling hides the harness chrome so captures show only the app.
const params = new URLSearchParams(window.location.search);
if (params.get("chrome") === "0") {
  document.body.classList.add("is-clean");
  // Reserve a strip under the preview panel's floating badge so it can be
  // cropped off without cutting into the app.
  const pad = Number(params.get("pad") ?? 56);
  if (Number.isFinite(pad) && pad >= 0) {
    document.body.style.setProperty("--sf-shot-pad", `${pad}px`);
  }
}

/* Demo player wiring lives in the harness, not the app. */
document.getElementById("dev-play")?.addEventListener("click", () => Player.togglePlay());
document.getElementById("dev-next")?.addEventListener("click", () => Player.next());
document.getElementById("dev-prev")?.addEventListener("click", () => Player.back());
document.getElementById("dev-shuffle")?.addEventListener("click", () => Player.setShuffle(!state.shuffle));
document.getElementById("dev-repeat")?.addEventListener("click", () => Player.setRepeat((state.repeat + 1) % 3));
document.getElementById("dev-like")?.addEventListener("click", () => Player.toggleHeart());

function showBootError(error: unknown): void {
  const root = document.getElementById("dev-root");
  if (!root) return;
  const message = error instanceof Error ? `${error.message}\n\n${error.stack ?? ""}` : String(error);
  const panel = document.createElement("pre");
  panel.style.cssText =
    "margin:24px;padding:18px;border:1px solid rgba(255,90,90,.4);border-radius:12px;background:#1b0f12;color:#ffb4b4;font:12px/1.5 Consolas,monospace;white-space:pre-wrap";
  panel.textContent = `SpiceForge failed to boot in the harness.\n\n${message}`;
  root.replaceChildren(panel);
}

function connectReload(): void {
  if (typeof EventSource === "undefined") return;
  const events = new EventSource("/__reload");
  events.addEventListener("reload", () => window.location.reload());
  events.addEventListener("error", () => {
    /* the dev server may be restarting; EventSource reconnects on its own */
  });
}

/** `?page=designer` opens a section directly; used by screenshot tooling. */
function applyRequestedPage(): void {
  const requested = new URLSearchParams(window.location.search).get("page");
  if (!requested) return;
  window.setTimeout(() => {
    const target = requested.trim().toLowerCase();
    const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>(".sf-nav__item"));
    const match = buttons.find((button) => (button.textContent ?? "").trim().toLowerCase() === target);
    if (match) {
      match.click();
    } else {
      console.warn(`[harness] no section matches ?page=${requested}`);
    }
  }, 200);
}

async function boot(): Promise<void> {
  paintPlayer();
  try {
    // The host must exist before this module evaluates: compat/react.ts reads
    // Spicetify.React at import time so hooks share Spotify's dispatcher.
    const app = await import("../src/app/main.tsx");
    // Spicetify mounts the element returned by render(); do the same here so
    // the harness exercises the production custom-app contract.
    const element = app.render();
    const root = document.getElementById("dev-root");
    if (!root) throw new Error("The harness is missing #dev-root");
    createRoot(root).render(element);
    applyRequestedPage();
    console.info("[harness] SpiceForge dashboard mounted");
  } catch (error) {
    console.error("[harness] boot failed", error);
    showBootError(error);
    return;
  }
  // Screenshot tooling uses ?live=0 so the open SSE stream does not keep a
  // headless browser's virtual clock alive.
  if (new URLSearchParams(window.location.search).get("live") !== "0") {
    connectReload();
  }
}

void boot();
