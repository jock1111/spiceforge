import type { ShortcutDefinition, ShortcutId, ShortcutMap } from "./types.ts";

export const SHORTCUTS: ShortcutDefinition[] = [
  {
    id: "openDashboard",
    name: "Open SpiceForge",
    description: "Jump straight into the theme studio from anywhere in Spotify.",
    fallback: "Ctrl+Alt+F"
  },
  {
    id: "playPause",
    name: "Play / pause",
    description: "Toggle playback without changing focus.",
    fallback: "Ctrl+Alt+Space"
  },
  {
    id: "next",
    name: "Next track",
    description: "Skip to the next track.",
    fallback: "Ctrl+Alt+ArrowRight"
  },
  {
    id: "previous",
    name: "Previous track",
    description: "Go back to the previous track.",
    fallback: "Ctrl+Alt+ArrowLeft"
  },
  {
    id: "shuffle",
    name: "Toggle shuffle",
    description: "Turn shuffle on or off.",
    fallback: "Ctrl+Alt+S"
  },
  {
    id: "repeat",
    name: "Cycle repeat",
    description: "Cycle Spotify's repeat mode.",
    fallback: "Ctrl+Alt+R"
  },
  {
    id: "like",
    name: "Save / unsave track",
    description: "Toggle the current track in Liked Songs.",
    fallback: "Ctrl+Alt+L"
  }
];

export const DEFAULT_SHORTCUTS: ShortcutMap = Object.fromEntries(
  SHORTCUTS.map((shortcut) => [shortcut.id, shortcut.fallback])
) as ShortcutMap;

export interface KeyboardLike {
  key: string;
  code?: string;
  ctrlKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  metaKey?: boolean;
}

const MODIFIER_KEYS = new Set([
  "Control",
  "Ctrl",
  "Alt",
  "Shift",
  "Meta",
  "OS",
  "AltGraph",
  "CapsLock"
]);

const SPECIAL_KEYS: Record<string, string> = {
  " ": "Space",
  Space: "Space",
  Spacebar: "Space",
  ArrowUp: "ArrowUp",
  ArrowDown: "ArrowDown",
  ArrowLeft: "ArrowLeft",
  ArrowRight: "ArrowRight",
  Esc: "Escape",
  Escape: "Escape",
  Enter: "Enter",
  Tab: "Tab",
  Backspace: "Backspace",
  Delete: "Delete",
  Del: "Delete",
  Insert: "Insert",
  Home: "Home",
  End: "End",
  PageUp: "PageUp",
  PageDown: "PageDown"
};

function keyFromEvent(event: KeyboardLike): string | null {
  const code = event.code ?? "";
  if (event.key && MODIFIER_KEYS.has(event.key)) return null;

  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  if (/^Numpad[0-9]$/.test(code)) return `Num${code.slice(6)}`;
  if (/^F([1-9]|1[0-9]|2[0-4])$/.test(code)) return code;
  if (code === "Space") return "Space";
  if (code.startsWith("Arrow")) return code;
  if (code === "Escape") return "Escape";
  if (code === "Enter" || code === "NumpadEnter") return "Enter";
  if (code === "Tab") return "Tab";
  if (code === "Backspace") return "Backspace";
  if (code === "Delete") return "Delete";
  if (code === "Insert") return "Insert";
  if (code === "Home" || code === "End" || code === "PageUp" || code === "PageDown") return code;

  const special = SPECIAL_KEYS[event.key];
  if (special) return special;
  if (typeof event.key === "string" && event.key.length === 1) {
    return event.key.toUpperCase();
  }
  if (typeof event.key === "string" && /^F([1-9]|1[0-9]|2[0-4])$/.test(event.key)) {
    return event.key;
  }
  return null;
}

/** Returns a canonical chord such as "Ctrl+Alt+F", or null for an unusable chord. */
export function chordFromEvent(event: KeyboardLike): string | null {
  const key = keyFromEvent(event);
  if (!key) return null;

  const mods: string[] = [];
  if (event.ctrlKey) mods.push("Ctrl");
  if (event.altKey) mods.push("Alt");
  if (event.shiftKey) mods.push("Shift");
  if (event.metaKey) mods.push("Meta");

  const strongModifier = Boolean(event.ctrlKey || event.altKey || event.metaKey);
  if (!strongModifier) return null;
  if (mods.length > 4) return null;

  return [...mods, key].join("+");
}

const CANONICAL_KEYS: Record<string, string> = {
  space: "Space",
  spacebar: "Space",
  esc: "Escape",
  escape: "Escape",
  enter: "Enter",
  return: "Enter",
  tab: "Tab",
  backspace: "Backspace",
  delete: "Delete",
  del: "Delete",
  insert: "Insert",
  home: "Home",
  end: "End",
  pageup: "PageUp",
  pagedown: "PageDown",
  arrowup: "ArrowUp",
  arrowdown: "ArrowDown",
  arrowleft: "ArrowLeft",
  arrowright: "ArrowRight"
};

/** Canonicalises a key name; returns null for modifier names and junk. */
function canonicalKey(value: string): string | null {
  const key = value.trim();
  if (!key) return null;
  if (key.length === 1) {
    if (/[a-z]/i.test(key)) return key.toUpperCase();
    if (/^[0-9]$/.test(key)) return key;
    return /^[^+\s]$/.test(key) ? key : null;
  }
  const lower = key.toLowerCase();
  const special = CANONICAL_KEYS[lower];
  if (special) return special;
  const fKey = /^f([1-9]|1[0-9]|2[0-4])$/.exec(lower);
  if (fKey) return `F${fKey[1]}`;
  const numpad = /^num(?:pad)?([0-9])$/.exec(lower);
  if (numpad) return `Num${numpad[1]}`;
  return null;
}

export function normalizeChord(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const parts = value
    .split("+")
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length < 2) return null;
  const key = canonicalKey(parts[parts.length - 1]!);
  if (!key) return null;
  const modifierParts = parts.slice(0, -1);
  const modifiers = new Set<string>();
  for (const modifier of modifierParts) {
    const lower = modifier.toLowerCase();
    if (lower === "ctrl" || lower === "control") modifiers.add("Ctrl");
    else if (lower === "alt") modifiers.add("Alt");
    else if (lower === "shift") modifiers.add("Shift");
    else if (lower === "meta" || lower === "win" || lower === "super") modifiers.add("Meta");
    else return null;
  }
  // Reject duplicate or modifier-only chords such as "Ctrl+Alt" or "Ctrl+Ctrl+F".
  if (modifiers.size !== modifierParts.length) return null;
  if (!modifiers.has("Ctrl") && !modifiers.has("Alt") && !modifiers.has("Meta")) return null;
  if (modifiers.size > 3) return null;

  const ordered = ["Ctrl", "Alt", "Shift", "Meta"].filter((modifier) => modifiers.has(modifier));
  return [...ordered, key].join("+");
}

export function formatChord(chord: string | null | undefined): string {
  if (!chord) return "Unassigned";
  return normalizeChord(chord)?.replaceAll("+", " + ") ?? chord;
}

export function findShortcutConflicts(map: ShortcutMap): Record<string, ShortcutId[]> {
  const groups: Record<string, ShortcutId[]> = {};
  for (const shortcut of SHORTCUTS) {
    const chord = normalizeChord(map[shortcut.id]);
    if (!chord) continue;
    groups[chord] = groups[chord] ?? [];
    groups[chord].push(shortcut.id);
  }
  return Object.fromEntries(Object.entries(groups).filter(([, ids]) => ids.length > 1));
}

export function sanitizeShortcutMap(input: unknown): ShortcutMap {
  const candidate = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const result = { ...DEFAULT_SHORTCUTS };
  const used = new Set<string>();
  for (const shortcut of SHORTCUTS) {
    const options = [normalizeChord(candidate[shortcut.id]), normalizeChord(shortcut.fallback)];
    // If a custom chord and its default are both taken, use a deterministic
    // unused chord instead of silently leaving a duplicate behind.
    for (let index = 1; index <= 24; index += 1) options.push(`Ctrl+Alt+Shift+F${index}`);
    const normalized = options.find((chord): chord is string => Boolean(chord) && !used.has(chord!));
    if (normalized) {
      result[shortcut.id] = normalized;
      used.add(normalized);
    }
  }
  return result;
}
