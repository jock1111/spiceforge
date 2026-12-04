import { describe, expect, test } from "bun:test";
import {
  chordFromEvent,
  DEFAULT_SHORTCUTS,
  findShortcutConflicts,
  formatChord,
  normalizeChord,
  sanitizeShortcutMap,
  SHORTCUTS
} from "../src/engine/shortcuts.ts";
import { actionForChord } from "../src/engine/shortcut-runner.ts";

describe("normalizeChord", () => {
  test("canonicalises modifier order and case", () => {
    expect(normalizeChord("control+alt+f")).toBe("Ctrl+Alt+F");
    expect(normalizeChord("alt+ctrl+f")).toBe("Ctrl+Alt+F");
    expect(normalizeChord("Ctrl + Shift + ArrowLeft")).toBe("Ctrl+Shift+ArrowLeft");
    expect(normalizeChord("win+space")).toBe("Meta+Space");
  });

  test("requires a strong modifier", () => {
    expect(normalizeChord("Shift+A")).toBeNull();
    expect(normalizeChord("A")).toBeNull();
    expect(normalizeChord("Ctrl+Alt")).toBeNull();
    expect(normalizeChord("Ctrl+Alt+Banana")).toBeNull();
    expect(normalizeChord("Ctrl+Alt+Ctrl+F")).toBeNull();
  });

  test("accepts function keys, arrows and punctuation keys", () => {
    expect(normalizeChord("Ctrl+F12")).toBe("Ctrl+F12");
    expect(normalizeChord("Alt+Enter")).toBe("Alt+Enter");
    expect(normalizeChord("Ctrl+Alt+,")).toBe("Ctrl+Alt+,");
    expect(normalizeChord("Ctrl+Alt+Num5")).toBe("Ctrl+Alt+Num5");
  });

  test("rejects non-strings", () => {
    expect(normalizeChord(42)).toBeNull();
    expect(normalizeChord(null)).toBeNull();
  });
});

describe("chordFromEvent", () => {
  test("builds a chord from a keyboard event", () => {
    expect(chordFromEvent({ key: "f", code: "KeyF", ctrlKey: true, altKey: true })).toBe("Ctrl+Alt+F");
    expect(chordFromEvent({ key: "ArrowRight", code: "ArrowRight", ctrlKey: true, altKey: true })).toBe(
      "Ctrl+Alt+ArrowRight"
    );
    expect(chordFromEvent({ key: " ", code: "Space", ctrlKey: true, altKey: true })).toBe("Ctrl+Alt+Space");
  });

  test("ignores modifier-only presses and weak chords", () => {
    expect(chordFromEvent({ key: "Control", code: "ControlLeft", ctrlKey: true })).toBeNull();
    expect(chordFromEvent({ key: "a", code: "KeyA" })).toBeNull();
    expect(chordFromEvent({ key: "a", code: "KeyA", shiftKey: true })).toBeNull();
  });
});

describe("shortcut maps", () => {
  test("defaults cover every definition", () => {
    for (const shortcut of SHORTCUTS) {
      expect(DEFAULT_SHORTCUTS[shortcut.id]).toBe(shortcut.fallback);
    }
  });

  test("detects duplicate chords", () => {
    const map = { ...DEFAULT_SHORTCUTS, next: "Ctrl+Alt+F" };
    const conflicts = findShortcutConflicts(map);
    expect(conflicts["Ctrl+Alt+F"]).toContain("openDashboard");
    expect(conflicts["Ctrl+Alt+F"]).toContain("next");
  });

  test("sanitizeShortcutMap keeps valid values and removes duplicates", () => {
    const map = sanitizeShortcutMap({
      openDashboard: "Ctrl+Alt+G",
      playPause: "Ctrl+Alt+G",
      next: "nonsense",
      previous: "Ctrl+Alt+ArrowLeft"
    });
    expect(map.openDashboard).toBe("Ctrl+Alt+G");
    expect(map.playPause).toBe(DEFAULT_SHORTCUTS.playPause);
    expect(map.next).toBe(DEFAULT_SHORTCUTS.next);
    expect(map.previous).toBe("Ctrl+Alt+ArrowLeft");
  });

  test("sanitizeShortcutMap resolves a conflict even when the default is taken", () => {
    const map = sanitizeShortcutMap({
      openDashboard: "Ctrl+Alt+Space",
      playPause: "Ctrl+Alt+Space"
    });
    expect(new Set(Object.values(map)).size).toBe(SHORTCUTS.length);
    expect(findShortcutConflicts(map)).toEqual({});
  });

  test("formatChord is human readable", () => {
    expect(formatChord("Ctrl+Alt+F")).toBe("Ctrl + Alt + F");
    expect(formatChord("")).toBe("Unassigned");
    expect(formatChord(null)).toBe("Unassigned");
  });

  test("actionForChord maps a chord to its action", () => {
    expect(actionForChord(DEFAULT_SHORTCUTS, normalizeChord("Ctrl+Alt+F"))).toBe("openDashboard");
    expect(actionForChord(DEFAULT_SHORTCUTS, normalizeChord("Ctrl+Alt+Space"))).toBe("playPause");
    expect(actionForChord(DEFAULT_SHORTCUTS, null)).toBeNull();
  });
});
