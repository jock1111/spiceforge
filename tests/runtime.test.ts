import { describe, expect, test } from "bun:test";
import { createDefaultSettings } from "../src/engine/defaults.ts";
import { commitSettings, setShortcutRecording } from "../src/engine/runtime.ts";
import { isTypingTarget } from "../src/engine/shortcut-runner.ts";

type ShortcutHost = {
  __spiceforgeShortcuts?: { sync: () => void };
  __spiceforgeShortcutRecording?: boolean;
};

const host = globalThis as ShortcutHost;

describe("shortcut ownership", () => {
  test("settings commits ask the owning bundle to resync", () => {
    let calls = 0;
    const previous = host.__spiceforgeShortcuts;
    host.__spiceforgeShortcuts = {
      sync: () => {
        calls += 1;
      }
    };
    try {
      const result = commitSettings(createDefaultSettings());
      expect(calls).toBe(1);
      expect(result.settings.updatedAt).toBeGreaterThan(0);
    } finally {
      if (previous) host.__spiceforgeShortcuts = previous;
      else delete host.__spiceforgeShortcuts;
    }
  });

  test("recording state is shared, not module-local", () => {
    setShortcutRecording(true);
    expect(host.__spiceforgeShortcutRecording).toBe(true);
    setShortcutRecording(false);
    expect(host.__spiceforgeShortcutRecording).toBe(false);
  });
});

describe("dialog guard", () => {
  test("an open dashboard dialog blocks shortcuts regardless of focus", () => {
    const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        querySelector: (selector: string) =>
          selector === "[data-spiceforge-dialog]" ? { nodeType: 1 } : null
      }
    });
    try {
      expect(isTypingTarget(null)).toBe(true);
    } finally {
      if (previous) Object.defineProperty(globalThis, "document", previous);
      else delete (globalThis as { document?: unknown }).document;
    }
    expect(isTypingTarget(null)).toBe(false);
  });
});
