/**
 * Spicetify custom app entry point. Spicetify consumes the element returned by
 * the global `render()` and mounts it in its own main view. Do not create a
 * second React root here: that fights Spicetify's renderer and lifecycle.
 */
import React from "./compat/react.ts";
import css from "./dashboard.css";
import { startRuntime } from "../engine/runtime.ts";
import { DashboardProvider } from "./store.ts";
import { App } from "./App.tsx";

const DASHBOARD_STYLE_ID = "spiceforge-dashboard-style";

function injectDashboardStyles(): void {
  if (typeof document === "undefined") return;
  if (document.getElementById(DASHBOARD_STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = DASHBOARD_STYLE_ID;
  style.setAttribute("data-spiceforge", "dashboard");
  style.textContent = css;
  document.head.appendChild(style);
}

export function render(): React.ReactElement {
  injectDashboardStyles();
  try {
    startRuntime();
  } catch (error) {
    console.warn("[SpiceForge] Styling runtime could not start on this build", error);
  }
  return React.createElement(DashboardProvider, null, React.createElement(App));
}

const host = globalThis as { render?: () => React.ReactElement };

// Spicetify resolves `render` from the script scope. Assigning it on the window
// keeps that contract even when the bundle is wrapped in an IIFE.
host.render = render;

export default render;
