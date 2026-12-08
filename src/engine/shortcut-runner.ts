/**
 * Global shortcut listener. Matched chords are handled before Spotify sees
 * them, but typing contexts (search, dialogs, contenteditable) always win.
 */
import { chordFromEvent, normalizeChord } from "./shortcuts.ts";
import type { ShortcutId, ShortcutMap } from "./types.ts";

export type ShortcutHandler = (id: ShortcutId) => void;

export function isTypingTarget(target: EventTarget | null): boolean {
  // A dashboard dialog is modal even when focus is left on its trigger or the
  // user clicks the overlay: no chord may reach Spotify behind it.
  if (typeof document !== "undefined" && document.querySelector?.("[data-spiceforge-dialog]")) {
    return true;
  }
  if (typeof Element === "undefined" || !(target instanceof Element)) return false;
  const element = target as HTMLElement;
  if (element.isContentEditable) return true;
  const tag = element.tagName?.toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") return true;
  return Boolean(
    element.closest?.(
      "[contenteditable='true'], [role='textbox'], [role='dialog'], [data-spiceforge-dialog]"
    )
  );
}

export function actionForChord(map: ShortcutMap, chord: string | null): ShortcutId | null {
  if (!chord) return null;
  const target = normalizeChord(chord);
  if (!target) return null;
  for (const [id, value] of Object.entries(map) as [ShortcutId, string][]) {
    if (normalizeChord(value) === target) return id;
  }
  return null;
}

export interface ShortcutListenerOptions {
  /** A ref-like getter so remapped chords are honoured without reinstalling. */
  getMap: () => ShortcutMap;
  onAction: ShortcutHandler;
  /** Skip execution (e.g. while a modal is recording a chord). */
  isSuspended?: () => boolean;
  target?: Window;
}

export function installShortcuts(options: ShortcutListenerOptions): () => void {
  const target = options.target ?? (typeof window === "undefined" ? null : window);
  if (!target) return () => {};

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.repeat || event.defaultPrevented) return;
    if (options.isSuspended?.()) return;
    if (isTypingTarget(event.target)) return;

    const chord = chordFromEvent(event);
    if (!chord) return;
    const id = actionForChord(options.getMap(), chord);
    if (!id) return;

    event.preventDefault();
    event.stopPropagation();
    options.onAction(id);
  };

  target.addEventListener("keydown", onKeyDown, true);
  return () => target.removeEventListener("keydown", onKeyDown, true);
}
