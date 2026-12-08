import { beforeAll, describe, expect, test } from "bun:test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import vm from "node:vm";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { buildAll, DIST } from "../scripts/build.ts";

const APP_DIR = join(DIST, "CustomApps", "spiceforge");

interface FakeElement {
  type: unknown;
  props: Record<string, unknown>;
  children?: unknown[];
}

function fakeDocument() {
  const head = {
    appendChild: () => {}
  };
  return {
    head,
    body: { appendChild: () => {} },
    documentElement: {
      setAttribute: () => {},
      removeAttribute: () => {}
    },
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: () => ({
      id: "",
      style: {},
      setAttribute: () => {},
      appendChild: () => {},
      remove: () => {},
      textContent: ""
    }),
    addEventListener: () => {},
    removeEventListener: () => {}
  };
}

describe("production custom-app bundle", () => {
  let context: Record<string, unknown>;

  beforeAll(async () => {
    await buildAll();
    const code = await readFile(join(APP_DIR, "index.js"), "utf8");
    const sandbox: Record<string, unknown> = {
      console,
      document: fakeDocument(),
      localStorage: {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {}
      },
      setTimeout,
      clearTimeout,
      setInterval,
      clearInterval,
      requestAnimationFrame: (fn: () => void) => setTimeout(fn, 0),
      cancelAnimationFrame: clearTimeout,
      URL,
      CustomEvent: class {
        constructor(public type: string, public init?: { detail?: unknown }) {}
      },
      Event: class {
        constructor(public type: string) {}
      },
      MutationObserver: class {
        observe() {}
        disconnect() {}
      },
      matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
      Spicetify: {
        React,
        Platform: { History: { push: () => {} } },
        Topbar: { Button: class {} }
      }
    };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    sandbox.addEventListener = () => {};
    sandbox.removeEventListener = () => {};
    sandbox.dispatchEvent = () => true;
    context = sandbox;
    vm.runInNewContext(code, sandbox, { filename: "spiceforge-index.js" });
  }, { timeout: 120_000 });

  test("exposes a global render function", () => {
    expect(typeof context.render).toBe("function");
    expect(context.render).toBe((context.SpiceForgeApp as { render: unknown }).render);
  });

  test("render() returns a React element and does not create a competing React root", () => {
    const render = context.render as () => FakeElement;
    const element = render();
    expect(element).toBeDefined();
    expect(typeof element.type).toBe("function");
    expect(element.props).toBeDefined();
    expect(element.props.children).toBeDefined();
    expect((context.Spicetify as { ReactDOM?: unknown }).ReactDOM).toBeUndefined();
    const markup = renderToStaticMarkup(element as unknown as React.ReactElement);
    expect(markup).toContain("SpiceForge");
  });

  test("manifest contains sidebar icons and the generated app metadata", async () => {
    const manifest = JSON.parse(await readFile(join(APP_DIR, "manifest.json"), "utf8")) as Record<string, unknown>;
    expect(manifest.name).toBe("SpiceForge");
    expect(manifest.main).toBe("index.js");
    expect(typeof manifest.icon).toBe("string");
    expect(typeof manifest["active-icon"]).toBe("string");
    expect(manifest.icon).toContain("<svg");
    expect(manifest["active-icon"]).toContain("<svg");
    expect(manifest.icon).not.toBe(manifest["active-icon"]);
  });
});
