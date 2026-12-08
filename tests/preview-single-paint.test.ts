import { afterEach, expect, test } from "bun:test";
import {
  bootRuntime,
  getRuntimeSettings,
  isRuntimeListenerActive,
  publishSettings,
  shouldPublishPreview,
  updateRuntimeSettings
} from "../src/engine/apply.ts";
import { BACKDROP_ELEMENT_ID, STYLE_ELEMENT_ID } from "../src/engine/css.ts";
import { createDefaultSettings } from "../src/engine/defaults.ts";
import { commitSettings, startRuntime } from "../src/engine/runtime.ts";

let styles = new Map<string, FakeStyle>();
let elements = new Map<string, FakeElement>();
let mainView: FakeMainView;
let songHandler: (() => void) | null = null;
let playerMetadata: Record<string, string | undefined> = {};
const savedGlobals = new Map<string, PropertyDescriptor | undefined>();

function defineGlobal(key: string, value: unknown): void {
  if (!savedGlobals.has(key)) {
    savedGlobals.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
  }
  Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
}

function restoreGlobals(): void {
  for (const [key, descriptor] of savedGlobals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else delete (globalThis as Record<string, unknown>)[key];
  }
  savedGlobals.clear();
}

class FakeStyle {
  id = "";
  attrs: Record<string, string> = {};
  writes = 0;
  private text = "";

  get textContent(): string {
    return this.text;
  }

  set textContent(value: string) {
    this.text = value;
    this.writes += 1;
  }

  setAttribute(name: string, value: string): void {
    this.attrs[name] = value;
  }

  remove(): void {
    styles.delete(this.id);
  }
}

class FakeElement {
  id = "";
  style: Record<string, string> = {};
  dataset: Record<string, string> = {};
  attrs: Record<string, string> = {};
  removed = false;

  setAttribute(name: string, value: string): void {
    this.attrs[name] = value;
  }

  remove(): void {
    this.removed = true;
    elements.delete(this.id);
  }
}

class FakeMainView {
  firstChild: FakeElement | null = null;

  insertBefore(element: FakeElement): void {
    elements.set(element.id, element);
    this.firstChild = element;
  }
}

function setupDom(): void {
  styles = new Map();
  elements = new Map();
  mainView = new FakeMainView();
  songHandler = null;
  playerMetadata = { image_url: `spotify:image:${"a".repeat(24)}` };

  const documentLike = {
    head: {
      appendChild: (element: FakeStyle) => {
        styles.set(element.id, element);
      }
    },
    documentElement: { setAttribute: () => {}, removeAttribute: () => {} },
    getElementById: (id: string) => styles.get(id) ?? elements.get(id) ?? null,
    createElement: (tag: string) => (tag === "style" ? new FakeStyle() : new FakeElement()),
    querySelector: (selector: string) => (selector === ".Root__main-view" ? mainView : null),
    addEventListener: () => {},
    removeEventListener: () => {}
  };
  const events = new EventTarget();

  defineGlobal("document", documentLike);
  defineGlobal("localStorage", {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {}
  });
  defineGlobal("addEventListener", events.addEventListener.bind(events));
  defineGlobal("removeEventListener", events.removeEventListener.bind(events));
  defineGlobal("dispatchEvent", events.dispatchEvent.bind(events));
  defineGlobal("Spicetify", {
    Player: {
      data: { item: { metadata: playerMetadata } },
      addEventListener: (name: string, handler: () => void) => {
        if (name === "songchange") songHandler = handler;
      },
      removeEventListener: () => {
        songHandler = null;
      }
    }
  });
}

afterEach(() => {
  (globalThis as { SpiceForgeRuntime?: { stop: () => void } }).SpiceForgeRuntime?.stop();
  restoreGlobals();
});

test("a draft preview paints once even with an active runtime listener", () => {
  setupDom();
  startRuntime();
  const style = styles.get(STYLE_ELEMENT_ID);
  expect(style).toBeDefined();

  const settings = createDefaultSettings();
  settings.enabled = true;
  settings.activeTheme.name = "Single paint";
  const before = style!.writes;

  // The dashboard's preview path: the runtime listener paints the broadcast,
  // so publishing must not also paint locally.
  publishSettings(settings, { persist: false, preview: true });
  expect(style!.writes).toBe(before + 1);
  expect(getRuntimeSettings().activeTheme.name).toBe("Single paint");
});

test("applying changes paints once even with an active runtime listener", () => {
  setupDom();
  startRuntime();
  const style = styles.get(STYLE_ELEMENT_ID)!;
  const settings = createDefaultSettings();
  settings.enabled = true;
  settings.activeTheme.name = "Committed paint";
  const before = style.writes;

  const result = commitSettings(settings);
  expect(style.writes).toBe(before + 1);
  expect(result.viaListener).toBe(true);
  expect(getRuntimeSettings().activeTheme.name).toBe("Committed paint");
});

test("publishing reports the painter so callers record what is on screen", () => {
  setupDom();
  startRuntime();
  const settings = createDefaultSettings();
  settings.enabled = true;
  settings.activeTheme.name = "Reported paint";
  const style = styles.get(STYLE_ELEMENT_ID)!;
  const before = style.writes;

  const published = publishSettings(settings, { persist: false, preview: true });
  expect(published.viaListener).toBe(true);
  expect(style.writes).toBe(before + 1);
  expect(shouldPublishPreview(settings, published)).toBe(false);

  const edited = createDefaultSettings();
  edited.activeTheme.colors.main = "#102030";
  expect(shouldPublishPreview(edited, published)).toBe(true);
});

test("without a runtime listener this bundle paints and reports itself", () => {
  setupDom();
  const settings = createDefaultSettings();
  settings.enabled = true;
  settings.activeTheme.name = "Local paint";

  const published = publishSettings(settings, { persist: false, preview: true });
  expect(published.viaListener).toBe(false);
  expect(styles.get(STYLE_ELEMENT_ID)?.textContent).toContain("Local paint");
  expect(shouldPublishPreview(settings, published)).toBe(false);

  // A runtime that starts later owns the stylesheet, so the next state has to
  // be painted again even though it was already published by this bundle.
  startRuntime();
  expect(shouldPublishPreview(settings, published)).toBe(true);
});

test("booting the style runtime directly is reported as the painter", () => {
  setupDom();
  const stop = bootRuntime();
  try {
    const settings = createDefaultSettings();
    settings.enabled = true;
    settings.activeTheme.name = "Direct boot paint";
    const style = styles.get(STYLE_ELEMENT_ID)!;
    const before = style.writes;

    const published = publishSettings(settings, { persist: false, preview: true });
    expect(published.viaListener).toBe(true);
    // Only the booted listener paints the broadcast; a local apply as well
    // would compile and inject the same stylesheet a second time.
    expect(style.writes).toBe(before + 1);
    expect(shouldPublishPreview(settings, published)).toBe(false);
  } finally {
    stop();
  }
  expect(isRuntimeListenerActive()).toBe(false);
});

test("a failed boot rolls back the painter so a retry can paint", () => {
  setupDom();
  const doc = globalThis.document as unknown as { createElement: (tag: string) => unknown };
  const originalCreateElement = doc.createElement;
  doc.createElement = () => {
    throw new Error("dom not ready");
  };

  let stopIfBooted: (() => void) | undefined;
  try {
    expect(() => {
      stopIfBooted = bootRuntime();
    }).toThrow("dom not ready");
    expect(isRuntimeListenerActive()).toBe(false);
  } finally {
    doc.createElement = originalCreateElement;
    stopIfBooted?.();
  }

  const stop = bootRuntime();
  try {
    const settings = createDefaultSettings();
    settings.enabled = true;
    settings.activeTheme.name = "Retry paint";
    const style = styles.get(STYLE_ELEMENT_ID)!;
    const before = style.writes;

    const published = publishSettings(settings, { persist: false, preview: true });
    expect(published.viaListener).toBe(true);
    expect(style.writes).toBe(before + 1);
  } finally {
    stop();
  }
});

test("a failed listener registration rolls back the painter and its listeners", () => {
  setupDom();
  const host = globalThis as unknown as {
    addEventListener: (type: string, listener: EventListener) => void;
  };
  const originalAdd = host.addEventListener;
  let registrations = 0;
  host.addEventListener = (type, listener) => {
    registrations += 1;
    if (registrations === 2) throw new Error("listener limit");
    originalAdd(type, listener);
  };

  try {
    expect(() => bootRuntime()).toThrow("listener limit");
    expect(isRuntimeListenerActive()).toBe(false);
  } finally {
    host.addEventListener = originalAdd;
  }

  const settings = createDefaultSettings();
  settings.enabled = true;
  settings.activeTheme.name = "Rollback listener paint";
  const style = styles.get(STYLE_ELEMENT_ID)!;
  const before = style.writes;

  // The failed boot applied the stylesheet once. If the first broadcast
  // listener had leaked, publishing would paint it a second time.
  const published = publishSettings(settings, { persist: false, preview: true });
  expect(published.viaListener).toBe(false);
  expect(style.writes).toBe(before + 1);

  const stop = bootRuntime();
  try {
    const retryBefore = style.writes;
    const retried = publishSettings(settings, { persist: false, preview: true });
    expect(retried.viaListener).toBe(true);
    expect(style.writes).toBe(retryBefore + 1);
  } finally {
    stop();
  }
});

test("a malformed settings event is sanitized before it reaches the painter", () => {
  setupDom();
  startRuntime();

  const initial = createDefaultSettings();
  initial.enabled = true;
  initial.activeTheme.colors.main = "#123456";
  publishSettings(initial, { persist: false, commit: true });

  expect(() => {
    globalThis.dispatchEvent(
      new CustomEvent("spiceforge:settings", { detail: { enabled: true } })
    );
    globalThis.dispatchEvent(
      new CustomEvent("spiceforge:settings", {
        detail: { enabled: true, activeTheme: { colors: 5 }, mods: "nope" }
      })
    );
  }).not.toThrow();

  const sanitized = getRuntimeSettings();
  expect(sanitized.enabled).toBe(true);
  expect(sanitized.activeTheme.name.length).toBeGreaterThan(0);
  expect(typeof sanitized.mods.shortcuts).toBe("boolean");

  const next = createDefaultSettings();
  next.enabled = true;
  next.activeTheme.colors.main = "#0f0f0f";
  const published = publishSettings(next, { persist: false, preview: true });
  expect(published.viaListener).toBe(true);
  expect(styles.get(STYLE_ELEMENT_ID)!.textContent).toContain("--spice-main: #0f0f0f");
});

test("the preview guard skips only a state that is still on screen", () => {
  const settings = createDefaultSettings();
  expect(shouldPublishPreview(settings, null, true)).toBe(true);

  const published = { settings, viaListener: true };
  expect(shouldPublishPreview(settings, published, true)).toBe(false);

  const edited = createDefaultSettings();
  edited.activeTheme.colors.main = "#123456";
  expect(shouldPublishPreview(edited, published, true)).toBe(true);

  // A stopped runtime removed the injected stylesheet: the same state has to
  // be painted again by whatever is left.
  expect(shouldPublishPreview(settings, published, false)).toBe(true);
});

test("a song change refreshes artwork without rebuilding the stylesheet", () => {
  setupDom();
  startRuntime();

  const settings = createDefaultSettings();
  settings.enabled = true;
  settings.mods.artworkBackdrop = true;
  updateRuntimeSettings(settings);

  const style = styles.get(STYLE_ELEMENT_ID)!;
  const backdrop = elements.get(BACKDROP_ELEMENT_ID);
  expect(backdrop).toBeDefined();
  expect(backdrop!.style.backgroundImage).toContain("https://i.scdn.co/image/aaaa");

  const writes = style.writes;
  playerMetadata.image_url = `spotify:image:${"b".repeat(24)}`;
  expect(songHandler).not.toBeNull();
  songHandler!();

  expect(style.writes).toBe(writes);
  expect(elements.get(BACKDROP_ELEMENT_ID)!.style.backgroundImage).toContain("bbbb");
});
