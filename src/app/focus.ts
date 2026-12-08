/** Controls the dialog trap can move focus to, in DOM order. */
export const FOCUSABLE_SELECTOR = [
  "a[href]:not([tabindex='-1'])",
  "button:not([disabled]):not([tabindex='-1'])",
  "input:not([disabled]):not([tabindex='-1'])",
  "select:not([disabled]):not([tabindex='-1'])",
  "textarea:not([disabled]):not([tabindex='-1'])",
  "summary:not([tabindex='-1'])",
  "[contenteditable='true']:not([tabindex='-1'])",
  "[tabindex]:not([tabindex='-1']):not([disabled])"
].join(", ");

function isVisible(element: HTMLElement): boolean {
  if (element.hasAttribute("hidden")) return false;
  if (element.getAttribute("aria-hidden") === "true") return false;
  if (element.closest("[hidden], [inert]")) return false;
  if (typeof element.getClientRects === "function" && element.getClientRects().length === 0) return false;
  if (typeof getComputedStyle === "function") {
    try {
      const style = getComputedStyle(element);
      if (style.display === "none" || style.visibility === "hidden") return false;
    } catch {
      // Non-DOM test doubles have no computed style.
    }
  }
  return true;
}

/** Focusable, rendered controls inside a dialog, in DOM order. */
export function getFocusableElements(dialog: HTMLElement | null): HTMLElement[] {
  if (!dialog?.querySelectorAll) return [];
  return Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(isVisible);
}

/** Index of the next focusable control in a dialog trap, wrapping both ways. */
export function nextFocusIndex(count: number, current: number, backwards = false): number {
  if (count <= 0) return -1;
  if (current < 0 || current >= count) return backwards ? count - 1 : 0;
  return (current + (backwards ? -1 : 1) + count) % count;
}
