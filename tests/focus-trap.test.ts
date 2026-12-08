import { expect, test } from "bun:test";
import { FOCUSABLE_SELECTOR, getFocusableElements, nextFocusIndex } from "../src/app/focus.ts";

test("focus trapping wraps forward and backward", () => {
  expect(nextFocusIndex(3, 0)).toBe(1);
  expect(nextFocusIndex(3, 1)).toBe(2);
  expect(nextFocusIndex(3, 2)).toBe(0);
  expect(nextFocusIndex(3, 0, true)).toBe(2);
  expect(nextFocusIndex(3, 2, true)).toBe(1);
});

test("focus trapping starts at the right end when the dialog itself has focus", () => {
  expect(nextFocusIndex(3, -1)).toBe(0);
  expect(nextFocusIndex(3, -1, true)).toBe(2);
  expect(nextFocusIndex(0, 0)).toBe(-1);
});

test("focusable elements skip hidden controls and include summary", () => {
  const control = (
    rects: number,
    flags: { hidden?: boolean; ariaHidden?: boolean; inert?: boolean } = {}
  ): HTMLElement =>
    ({
      getClientRects: () => ({ length: rects }),
      getAttribute: (name: string) => (name === "aria-hidden" && flags.ariaHidden ? "true" : null),
      hasAttribute: (name: string) => name === "hidden" && flags.hidden === true,
      closest: () => (flags.inert ? {} : null)
    }) as unknown as HTMLElement;
  const hiddenFileInput = control(0);
  const hiddenAttribute = control(1, { hidden: true });
  const ariaHidden = control(1, { ariaHidden: true });
  const inertChild = control(1, { inert: true });
  const importPayload = control(1);
  const summary = control(1);
  const dialog = {
    querySelectorAll: () => [
      hiddenFileInput,
      hiddenAttribute,
      ariaHidden,
      inertChild,
      importPayload,
      summary
    ]
  } as unknown as HTMLElement;

  expect(getFocusableElements(dialog)).toEqual([importPayload, summary]);
  expect(FOCUSABLE_SELECTOR).toContain("summary");
  expect(FOCUSABLE_SELECTOR).toContain("[contenteditable='true']");
  expect(FOCUSABLE_SELECTOR).toContain("[tabindex]:not([tabindex='-1']):not([disabled])");
});
