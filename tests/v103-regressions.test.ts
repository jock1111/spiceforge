import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  broadcastSettings,
  getCommittedSettings,
  markCommittedSettings,
  updateRuntimeSettings
} from "../src/engine/apply.ts";
import { createDefaultSettings } from "../src/engine/defaults.ts";
import { getActiveShortcutMap } from "../src/engine/runtime.ts";

const ROOT = join(import.meta.dir, "..");

describe("draft and committed shortcut settings", () => {
  test("a draft preview changes visuals without activating its shortcuts", () => {
    const committed = createDefaultSettings();
    committed.shortcuts.next = "Ctrl+Alt+N";
    markCommittedSettings(committed);

    const draft = {
      ...committed,
      shortcuts: { ...committed.shortcuts, next: "Ctrl+Alt+M" }
    };
    updateRuntimeSettings(draft, { persist: false });

    expect(getCommittedSettings().shortcuts.next).toBe("Ctrl+Alt+N");
    expect(getActiveShortcutMap().next).toBe("Ctrl+Alt+N");
  });

  test("an explicit commit updates the active shortcut map", () => {
    const committed = createDefaultSettings();
    committed.shortcuts.next = "Ctrl+Alt+N";
    markCommittedSettings(committed);
    const next = { ...committed, shortcuts: { ...committed.shortcuts, next: "Ctrl+Alt+M" } };

    updateRuntimeSettings(next, { commit: true });
    expect(getActiveShortcutMap().next).toBe("Ctrl+Alt+M");
  });

  test("broadcasts mark draft previews", () => {
    const received: { preview?: boolean }[] = [];
    const handler = (event: Event) => {
      received.push((event as CustomEvent<{ preview?: boolean }>).detail);
    };
    globalThis.addEventListener("spiceforge:settings", handler);
    try {
      const settings = createDefaultSettings();
      broadcastSettings(settings, { preview: true });
      broadcastSettings(settings);
      expect(received.map((entry) => entry.preview)).toEqual([true, false]);
    } finally {
      globalThis.removeEventListener("spiceforge:settings", handler);
    }
  });
});

describe("release channel policy", () => {
  test("the workflow defaults to experimental and does not pin v1.0.2", () => {
    const workflow = readFileSync(join(ROOT, ".github", "workflows", "release.yml"), "utf8");
    expect(workflow).toContain("release_channel");
    expect(workflow).toContain('default: "experimental"');
    expect(workflow).toContain("RELEASE_CHANNEL");
    expect(workflow).not.toContain("RELEASE_TAG == 'v1.0.2'");
    expect(workflow).toContain("prerelease: " + "${{ env.RELEASE_CHANNEL != 'stable' }}");
  });
});
