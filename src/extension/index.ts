/**
 * Spicetify extension. Boots the styling runtime at Spotify startup and adds a
 * paintbrush button to the top bar, so the dashboard is always one click away.
 */
import { startRuntime } from "../engine/runtime.ts";
import { APP_NAME, APP_ROUTE, TOPBAR_ICON } from "../shared/meta.ts";

interface TopbarButtonCtor {
  new (label: string, icon: string, onClick: () => void, disabled?: boolean): unknown;
}

function createTopbarButton(): boolean {
  const host = globalThis as {
    Spicetify?: { Topbar?: { Button?: TopbarButtonCtor }; Platform?: { History?: { push?: (route: string) => void } } };
    __spiceforgeTopbar?: boolean;
  };
  const Button = host.Spicetify?.Topbar?.Button;
  if (!Button) return false;
  if (host.__spiceforgeTopbar) return true;
  try {
    new Button(APP_NAME, TOPBAR_ICON, () => {
      try {
        host.Spicetify?.Platform?.History?.push?.(APP_ROUTE);
      } catch (error) {
        console.warn("[SpiceForge] Could not open the dashboard", error);
      }
    });
    host.__spiceforgeTopbar = true;
    return true;
  } catch (error) {
    console.warn("[SpiceForge] Top bar button could not be created", error);
    return false;
  }
}

function installTopbarButton(attempt = 0): void {
  if (createTopbarButton()) return;
  if (attempt >= 15) {
    console.info("[SpiceForge] Top bar is unavailable in this Spotify build — open the dashboard from the sidebar.");
    return;
  }
  setTimeout(() => installTopbarButton(attempt + 1), 1000);
}

function main(): void {
  try {
    startRuntime();
  } catch (error) {
    console.error("[SpiceForge] Runtime failed to start", error);
  }
  if (typeof document === "undefined") return;
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => installTopbarButton(), { once: true });
  } else {
    installTopbarButton();
  }
}

main();
