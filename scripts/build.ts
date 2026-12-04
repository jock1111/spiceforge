/**
 * Production build.
 *
 * Output layout mirrors a Spicetify installation so the installer and the
 * portable ZIP can copy it verbatim:
 *
 *   dist/CustomApps/spiceforge/{index.js,manifest.json,preview.png,README.md}
 *   dist/Extensions/spiceforge.js
 *   dist/Themes/spiceforge-<preset>/{color.ini,user.css}
 *   dist/INSTALL.txt
 */
import { build } from "esbuild";
import { copyFile, mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { DEFAULT_MODS } from "../src/engine/mods.ts";
import { buildThemeFolder } from "../src/engine/export-theme.ts";
import { PRESETS, themeFromPreset } from "../src/engine/presets.ts";
import {
  APP_DESCRIPTION,
  APP_NAME,
  APP_VERSION,
  MANIFEST_ACTIVE_ICON,
  MANIFEST_ICON,
  REPO_URL
} from "../src/shared/meta.ts";
import { humanSize, walkFiles, type WalkFile } from "./lib.ts";
import { ensureAssets } from "./make-assets.ts";

const ROOT = join(import.meta.dir, "..");
export const DIST = join(ROOT, "dist");
const APP_DIR = join(DIST, "CustomApps", "spiceforge");
const EXTENSION_DIR = join(DIST, "Extensions");
const THEMES_DIR = join(DIST, "Themes");

export interface BuildSummary {
  dist: string;
  files: WalkFile[];
  bytes: number;
  themes: number;
}

const APP_README = `# SpiceForge (custom app)

This folder is a Spicetify custom app. Spicetify reads \`manifest.json\`, then
loads \`index.js\` and calls the global \`render()\` function when you open the
SpiceForge route.

- Open it from the paintbrush button SpiceForge adds to the top bar.
- Or open it from the sidebar entry Spicetify creates for custom apps.
- The companion extension (\`Extensions/spiceforge.js\`) boots your saved theme
  when Spotify starts, before the dashboard is opened.

Settings live in Spotify's localStorage. The only outbound requests are images
you choose and, when the artwork backdrop is enabled, the current cover art.

Source and issues: ${REPO_URL}
`;

function installText(): string {
  return `SpiceForge ${APP_VERSION} - manual installation
================================================

SpiceForge is a Spicetify custom app plus a small extension. It needs the
Spotify desktop client (Windows) and Spicetify 2.30 or newer.

1. Install Spotify from https://www.spotify.com/download/windows/
2. Install Spicetify and patch Spotify once:
   https://spicetify.app/docs/getting-started
   Run "spicetify backup apply" in a terminal if you have not patched yet.
3. Quit Spotify completely (including the tray icon).
4. Copy these folders into your Spicetify data folder (%APPDATA%\\spicetify):
   - CustomApps\\spiceforge
   - Extensions\\spiceforge.js
   - Themes\\spiceforge-*        (optional: native theme exports)
5. Register the app and extension, then patch again:
   spicetify config custom_apps spiceforge
   spicetify config extensions spiceforge.js
   spicetify apply
6. Start Spotify. Click the paintbrush in the top bar, or use the SpiceForge
   sidebar entry, to open the dashboard.

If Spicetify reports that Spotify is running, close Spotify from the tray and
run "spicetify apply" again.

Updating
--------
Run the new installer, or repeat steps 4-5 with the new files. Your saved
themes and settings are kept in Spotify's local storage.

Uninstalling
------------
1. Quit Spotify.
2. Remove CustomApps\\spiceforge and Extensions\\spiceforge.js. If you copied
   the optional Themes\\spiceforge-* folders, remove those too.
3. Remove only SpiceForge's list entries (keep every other app/extension):
   spicetify config custom_apps spiceforge-
   spicetify config extensions spiceforge.js-
4. Run "spicetify apply".

The installer writes a spiceforge-ownership.json manifest and a
spiceforge-transaction recovery folder. Never edit or delete those while an
install is running.

To undo every Spicetify patch and return Spotify to its original appearance,
run "spicetify restore".

SpiceForge never modifies Spotify binaries directly, never reads account
credentials and never sends telemetry.
`;
}

export async function buildAll(): Promise<BuildSummary> {
  console.log(`[build] SpiceForge ${APP_VERSION}`);
  await ensureAssets();

  await rm(DIST, { recursive: true, force: true });
  await mkdir(APP_DIR, { recursive: true });
  await mkdir(EXTENSION_DIR, { recursive: true });
  await mkdir(THEMES_DIR, { recursive: true });

  const banner = `/*! ${APP_NAME} ${APP_VERSION} | MIT | ${REPO_URL} */`;

  // Custom app: IIFE + a classic top-level render() for Spicetify's loader.
  // Spicetify calls render() and mounts the returned React element itself.
  await build({
    entryPoints: [join(ROOT, "src/app/main.tsx")],
    outfile: join(APP_DIR, "index.js"),
    bundle: true,
    format: "iife",
    globalName: "SpiceForgeApp",
    platform: "browser",
    target: ["chrome100", "firefox115"],
    jsx: "transform",
    loader: { ".css": "text" },
    minify: true,
    legalComments: "none",
    banner: { js: banner },
    logLevel: "warning"
  });
  const bundle = await Bun.file(join(APP_DIR, "index.js")).text();
  await writeFile(
    join(APP_DIR, "index.js"),
    `${bundle}
/* Spicetify custom-app entry point. */
var render = SpiceForgeApp.render;
window.render = render;
`
  );

  // Extension: runs at Spotify startup and adds the top-bar button.
  await build({
    entryPoints: [join(ROOT, "src/extension/index.ts")],
    outfile: join(EXTENSION_DIR, "spiceforge.js"),
    bundle: true,
    format: "iife",
    globalName: "SpiceForgeExtension",
    platform: "browser",
    target: ["chrome100", "firefox115"],
    minify: true,
    legalComments: "none",
    banner: { js: banner },
    logLevel: "warning"
  });

  const manifest = {
    name: APP_NAME,
    description: APP_DESCRIPTION,
    icon: MANIFEST_ICON,
    "active-icon": MANIFEST_ACTIVE_ICON,
    preview: "preview.png",
    main: "index.js",
    readme: "README.md",
    authors: [{ name: "SpiceForge", url: REPO_URL }],
    tags: ["theme", "customization", "appearance", "ui", "spicetify"]
  };
  await writeFile(join(APP_DIR, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  await writeFile(join(APP_DIR, "README.md"), APP_README);

  const preview = join(ROOT, "assets/preview.png");
  if (!(await Bun.file(preview).exists())) {
    throw new Error("assets/preview.png is missing; run `bun run assets` first");
  }
  await copyFile(preview, join(APP_DIR, "preview.png"));

  // Native theme exports, one folder per preset, all with a [Base] scheme.
  for (const preset of PRESETS) {
    const folder = join(THEMES_DIR, `spiceforge-${preset.id}`);
    await mkdir(folder, { recursive: true });
    const files = buildThemeFolder(themeFromPreset(preset), DEFAULT_MODS, "Base");
    await writeFile(join(folder, "color.ini"), files["color.ini"]);
    await writeFile(join(folder, "user.css"), files["user.css"]);
  }

  await writeFile(join(DIST, "INSTALL.txt"), installText());

  const files = await walkFiles(DIST);
  const bytes = files.reduce((total, file) => total + file.size, 0);
  const themes = PRESETS.length;
  console.log(
    `[build] ${files.length} files, ${humanSize(bytes)}, ${themes} native theme exports -> dist/`
  );
  return { dist: DIST, files, bytes, themes };
}

if (import.meta.main) {
  await buildAll();
}
