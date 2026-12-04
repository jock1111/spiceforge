/**
 * Spicetify exposes its own React and ReactDOM instances on `window`. Using
 * them (instead of a bundled copy) keeps the hook dispatcher identical to the
 * renderer's, which is what makes hooks work inside a custom app.
 */
import type * as ReactTypes from "react";

export interface ReactRootLike {
  render(node: ReactTypes.ReactNode): void;
  unmount(): void;
}

export interface ReactDomLike {
  createRoot?: (container: Element | DocumentFragment) => ReactRootLike;
  render?: (node: ReactTypes.ReactNode, container: Element | DocumentFragment) => unknown;
  unmountComponentAtNode?: (container: Element) => boolean;
}

interface HostGlobal {
  Spicetify?: {
    React?: typeof ReactTypes;
    ReactDOM?: ReactDomLike;
  };
}

const host = globalThis as unknown as HostGlobal;

function describeMissing(): Error {
  return new Error(
    "SpiceForge could not find Spotify's React runtime (Spicetify.React). " +
      "Reinstall SpiceForge with the bundled installer, or update Spicetify and run `spicetify apply`."
  );
}

/**
 * A throwing placeholder keeps a missing runtime from breaking module load in
 * the extension; the dashboard reports the real problem when it tries to mount.
 */
const missingReact = new Proxy(
  {},
  {
    get() {
      throw describeMissing();
    }
  }
) as typeof ReactTypes;

export const React: typeof ReactTypes = host.Spicetify?.React ?? missingReact;

export default React;

export function getReactDOM(): ReactDomLike | null {
  return host.Spicetify?.ReactDOM ?? null;
}

let root: ReactRootLike | null = null;
let mountedContainer: Element | DocumentFragment | null = null;

function resolveContainer(): Element | DocumentFragment {
  const candidates = [
    ".main-view-container__scroll-node-child",
    ".main-view-container__scroll-node",
    ".Root__main-view",
    "#main"
  ];
  for (const selector of candidates) {
    const element = document.querySelector(selector);
    if (element) return element;
  }
  const fallback = document.createElement("div");
  fallback.id = "spiceforge-fallback-host";
  fallback.style.height = "100%";
  document.body.appendChild(fallback);
  return fallback;
}

/** Renders (or re-renders) the dashboard into Spotify's main view. */
export function mountDashboard(node: ReactTypes.ReactNode): void {
  const ReactDOM = getReactDOM();
  const container = resolveContainer();

  // Spotify clears the main view when you navigate away, so the container we
  // rendered into last time may be detached. Always remount in that case.
  if (root && mountedContainer === container && (container as Element).isConnected !== false) {
    root.render(node);
    return;
  }
  if (root) {
    try {
      root.unmount();
    } catch {
      /* container is gone */
    }
    root = null;
  }

  if (ReactDOM?.createRoot) {
    root = ReactDOM.createRoot(container);
    mountedContainer = container;
    root.render(node);
    return;
  }
  if (ReactDOM?.render) {
    ReactDOM.render(node, container);
    mountedContainer = container;
    root = {
      render: (next) => ReactDOM.render?.(next, container),
      unmount: () => {
        ReactDOM.unmountComponentAtNode?.(container as Element);
      }
    };
    return;
  }
  throw describeMissing();
}
