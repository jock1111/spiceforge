/**
 * Spicetify custom app entry point. The build exposes this bundle as
 * `SpiceForgeApp` and Spicetify calls the global `render()` when the
 * `/spiceforge` route is opened.
 */
import React from "./compat/react.ts";
import css from "./dashboard.css";
import { mountDashboard } from "./compat/react.ts";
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

export function render(): void {
  injectDashboardStyles();
  try {
    startRuntime();
  } catch (error) {
    console.warn("[SpiceForge] Styling runtime could not start on this build", error);
  }
  const tree = React.createElement(DashboardProvider, null, React.createElement(App));
  mountDashboard(tree);
}

const host = globalThis as { render?: () => void };

// Spicetify resolves `render` from the script scope. Assigning it on the window
// keeps that contract even when the bundle is wrapped in an IIFE.
host.render = render;

export default render;
