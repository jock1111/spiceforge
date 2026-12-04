import { describe, expect, test } from "bun:test";
import { createDefaultSettings } from "../src/engine/defaults.ts";
import { commitSettings, setShortcutRecording } from "../src/engine/runtime.ts";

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
