/**
 * Spicetify custom apps must render through the React instance Spicetify
 * exposes. Sharing that instance keeps the hook dispatcher identical to the
 * renderer Spicetify uses to mount the element returned by render().
 */
import type * as ReactTypes from "react";

interface HostGlobal {
  Spicetify?: {
    React?: typeof ReactTypes;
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
 * the extension; the dashboard reports the real problem when Spicetify calls
 * render().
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
