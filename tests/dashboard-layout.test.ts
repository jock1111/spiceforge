import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/app/dashboard.css", import.meta.url), "utf8");

test("the Designer responds to its mounted width, not only the window", () => {
  expect(css).toContain("container-type: inline-size");
  expect(css).toContain("@container (max-width: 800px)");
  expect(css).toMatch(
    /@container \(max-width: 800px\)[\s\S]*?\.sf-design\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\)/
  );
});

test("designer controls can shrink and segmented options can wrap", () => {
  expect(css).toMatch(/\.sf-design__controls\s*\{[^}]*min-width:\s*0/s);
  expect(css).toMatch(/\.sf-segmented\s*\{[^}]*flex-wrap:\s*wrap/s);
});
