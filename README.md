# SpiceForge

**Forge Spotify into your own.**

> **v1.0.3 is an experimental prerelease.** The production bundle and installer
> are tested, but real Spotify/Spicetify integration has not been verified on a
> live client in this build environment. Read the verification status below
> before installing.

SpiceForge is a theme studio and mod manager for the Spotify desktop client,
built as a [Spicetify](https://spicetify.app) custom app with a companion
extension. It adds a paintbrush button to Spotify's top bar that opens a full
design dashboard: ten complete themes, live controls for colour, type, shape and
glass, fourteen interface mods, rebindable shortcuts, and a library of saved
looks you can export or share.

Everything is CSS and local preferences. SpiceForge does not patch Spotify,
touch audio or DRM, read your account, or send telemetry.

[![CI](https://github.com/jock1111/spiceforge/actions/workflows/ci.yml/badge.svg)](https://github.com/jock1111/spiceforge/actions/workflows/ci.yml)
[![Release](https://github.com/jock1111/spiceforge/actions/workflows/release.yml/badge.svg)](https://github.com/jock1111/spiceforge/actions/workflows/release.yml)
![Platform](https://img.shields.io/badge/platform-Windows%2010%2F11-0078D4)
![Spicetify](https://img.shields.io/badge/Spicetify-2.30%2B-1ed760)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

![SpiceForge theme studio](docs/screenshots/studio.png)

*The studio running in the bundled browser harness at a compact preview width.
The same bundle loads as a Spicetify custom app; the harness only replaces the
Spotify shell around it.*

## Why this exists

Most Spicetify themes are a `color.ini` and a hand-written `user.css`. They are
beautiful, but changing one means editing files and restarting Spotify.
SpiceForge turns that into a live studio:

- **See it before you commit.** A miniature Spotify surface updates on every
  keystroke, and the real client previews edits live while styling is on.
- **Draft, then apply.** Edits preview immediately; **Apply changes** persists
  them, **Revert** returns to the last applied state. Nothing is written until
  you say so.
- **Start from a finished design.** Ten presets pair dark and light variants so
  following the Windows theme never drops you into a half-built palette.
- **Change the interface, not the audio.** Mods are scoped CSS layers with
  honest compatibility notes, not binary patches.
- **Take it with you.** Saved themes export as JSON or compact `SF1.` share
  codes; the build also emits ten native Spicetify theme folders.

## What's inside

### Theme studio

Ten presets, each a complete design rather than a colour swap:

| Preset | Mood | Character |
| --- | --- | --- |
| Midnight Forge | Dark | Graphite surfaces, emerald accent |
| Frost | Light | Cool daylight, azure accent |
| Obsidian | Dark | True black, square artwork, no blur |
| Porcelain | Light | Warm paper, burnt-orange accent |
| Aurora Glass | Dark | Polar gradient, mint accent, heavy glass |
| Daylight Glass | Light | Lavender wash, violet accent |
| Neon Grid | Dark | Cyan and magenta, monospace details |
| Sakura Neon | Light | Blush surfaces, hot-pink accent |
| Sunset Drive | Dark | Plum-to-amber gradient, pill play button |
| Meadow Dawn | Light | Sage paper, green accent |

Search by name, mood or tag; filter dark/light; apply a preset in one click or
open it in the designer.

![Preset gallery with Midnight Forge active](docs/screenshots/presets.png)

### Designer

- **Palette:** accent, background, text, secondary text, cards, sidebar, player
  bar and hover highlight, with curated accent swatches.
- **Typography:** curated interface font stacks, text scale from 85% to 130%,
  and letter spacing.
- **Shape:** corner radius, row density, panel transparency, backdrop blur,
  four artwork shapes and four play-button styles.
- **Canvas:** solid colour, a two-stop gradient with angle control, or your own
  image with dim and blur. Image URLs are restricted to http(s) and base64
  raster data; script and `file:` URLs are rejected.
- **Sidebar:** default, floating, flat or contrast, with width, opacity and tint.
- **Live coverage panel:** counts the Spicetify variables and Encore tokens the
  theme repaints.

![Designer palette controls](docs/screenshots/designer.png)

### Mods & features

Fourteen switches in five groups: compact interface, refined sidebar, hide top
bar, hide right panel, hide now-playing bar, hide lyrics button, floating
mini-player, cinematic fullscreen, signature progress bar, artwork backdrop,
playlist glow-up, artwork glow, subtle motion and custom shortcuts.

Each mod documents what it targets and where it can break. The About page probes
Spotify's DOM and reports missing surfaces instead of pretending an inert style
is working. Motion respects Windows' reduced-motion preference.

![Mods and features with three switches on](docs/screenshots/mods.png)

### Shortcuts

| Action | Default chord |
| --- | --- |
| Open SpiceForge | `Ctrl+Alt+F` |
| Play / pause | `Ctrl+Alt+Space` |
| Next track | `Ctrl+Alt+ArrowRight` |
| Previous track | `Ctrl+Alt+ArrowLeft` |
| Toggle shuffle | `Ctrl+Alt+S` |
| Cycle repeat | `Ctrl+Alt+R` |
| Save / unsave track | `Ctrl+Alt+L` |

Record a new chord, get conflict warnings, and reset to defaults. Shortcuts are
ignored while typing in Spotify inputs and dialogs. Playback actions use
Spotify's own controls; where a control is unavailable the dashboard says so.

### Your themes

- Save the current look under a name; up to 60 saved themes.
- Apply, share, export or delete saved themes.
- Export the current theme, a saved theme or all saved themes as JSON.
- Import a JSON export, a bare theme object, a saved-theme array or a share
  code.
- Share codes carry the theme only — no identifiers, no image URLs, no account
  data.

![Saved themes with one stored look](docs/screenshots/themes.png)

## Install

Requirements: **Windows 10/11**, **Spotify for Windows** and **Spicetify 2.30+**
with Spotify patched once (`spicetify backup apply`). No administrator rights
are needed.

1. Download `SpiceForge-Setup.exe` from
   [Releases](https://github.com/jock1111/spiceforge/releases).
2. Run it. If SmartScreen warns about an unsigned installer, choose
   **More info → Run anyway** (checksums are published with each release).
3. The installer detects Spotify, the Spicetify CLI and `config-xpui.ini`,
   explains anything missing and asks before continuing.
4. It copies the app, extension and native themes into your Spicetify folder
   through a rollback transaction, backs up your config, preserves existing
   custom apps and extensions, and runs `spicetify apply` when Spotify is
   closed. A failed install restores the previous config and files.
5. Start Spotify and click the **paintbrush** in the top bar, open **SpiceForge**
   from the sidebar, or press `Ctrl+Alt+F`.

If Spotify is running, the installer deliberately does not kill it. Quit Spotify
from the tray and run `spicetify apply`.

Full instructions, manual ZIP install, update, uninstall and troubleshooting:
**[docs/INSTALL.md](docs/INSTALL.md)**.

### Uninstall

Use **Settings → Apps → Installed apps → SpiceForge → Uninstall**. By default
the uninstaller surgically removes only SpiceForge entries and owned files,
re-applies the client, and keeps changes you made to other Spicetify settings.
It can optionally restore the config snapshot taken at install time; a safety
copy of your current config is kept first. Recovery snapshots stay until the
re-apply succeeds. To undo every Spicetify patch, run `spicetify restore`.

## Build from source

You need [Bun](https://bun.sh) 1.2+ and, for the installer, Inno Setup 6. Spotify
is not required for development.

```bash
bun install
bun run dev        # dashboard + harness at http://127.0.0.1:5178
bun run check      # typecheck, tests and production build
bun run package    # release/SpiceForge-<version>-portable.zip
bun run installer  # release/SpiceForge-Setup.exe (needs Inno Setup 6)
```

`bun run dev` bundles `dev/harness.tsx`, installs a small demo Spicetify host
(React, ReactDOM, Config, Player, History, Topbar) and then imports the real
`src/app/main.tsx`. The browser runs the production component tree; edits reload
over server-sent events. `bun run build` writes a Spicetify-shaped payload:

```text
dist/
  CustomApps/spiceforge/{index.js,manifest.json,preview.png,README.md}
  Extensions/spiceforge.js
  Themes/spiceforge-<preset>/{color.ini,user.css}
  INSTALL.txt
```

## How it works

- **No bundled React and no competing root.** `src/app/compat/react.ts` reads
  `Spicetify.React`. The custom app's `render()` returns a React element and
  Spicetify mounts it; sharing Spotify's React instance is what makes hooks
  work, and a second root would fight Spicetify's lifecycle.
- **Runtime theme compiler.** `src/engine/css.ts` turns a `ThemeConfig` into one
  stylesheet that emits both classic `--spice-*` variables and current Encore
  tokens (`--background-*`, `--text-*`, …), plus layout rules and only the mods
  that are enabled. The stylesheet is injected into a single
  `<style id="spiceforge-theme-style">` element.
- **Two entry points.** Spicetify mounts the dashboard returned by the custom
  app's `render()` at `/spiceforge`. The extension boots the styling runtime at
  Spotify startup and adds the top-bar button, so your theme is applied before
  you open the dashboard.
- **Local persistence.** Settings live in Spotify's localStorage under
  `spiceforge.settings.v1`; saved themes under `spiceforge.saved-themes.v1`.
  Every value is validated and clamped on read, so a tampered share code cannot
  inject CSS or script.
- **Installer as a thin wrapper.** The Inno Setup package installs per-user,
  checks dependencies in Pascal, and hands file work to PowerShell scripts that
  use a rollback transaction, edit only the two Spicetify config lists under
  `[AdditionalOptions]`, keep timestamped backups, and log every `spicetify`
  invocation.

| Path | Purpose |
| --- | --- |
| `src/engine/` | Pure logic: colour, presets, CSS compiler, storage, shortcuts, environment detection |
| `src/app/` | React dashboard, pages, controls and preview |
| `src/extension/` | Startup extension and top-bar button |
| `src/shared/meta.ts` | App identity, route, storage keys, links |
| `dev/` | Browser harness (not shipped) |
| `scripts/` | Build, package, procedural assets, installer, dev server |
| `installer/` | Inno Setup definition and PowerShell activation/restore |
| `tests/` | Bun tests for engine, storage, CSS, ZIP and installer safety |

## Privacy and boundaries

SpiceForge is appearance-only, on purpose:

- No ad blocking, sponsored-content removal, DRM or audio manipulation.
- No Premium unlocking, account changes, credentials or cookies.
- No telemetry, analytics, remote config or update pings.
- No administrator rights, machine-wide changes or Spotify binary edits outside
  Spicetify.
- The only network requests the app itself can make are loading a background
  image URL **you** paste and, when **Artwork backdrop** is enabled, the current
  track's cover art. Both go directly from your browser to the image host; no
  SpiceForge server is involved.

Share codes and exports contain theme values only. The installer logs stay on
your machine under `%LOCALAPPDATA%\SpiceForge\logs`.

## Compatibility and known limitations

- SpiceForge 1.0 targets the current Spotify desktop line (1.2.x) and Spicetify
  2.30+. Spotify changes its DOM regularly; the About page probes for the
  surfaces SpiceForge needs and reports what it cannot find. A future Spotify
  redesign may require selector updates.
- The Microsoft Store build of Spotify is sandboxed and is not supported by
  Spicetify.
- Some mods are intentionally light-touch (fullscreen, lyrics button) because
  those internals change more often. Their cards say so.
- Image backgrounds follow the host's CORS and hotlink rules; a blocked image
  simply does not appear.
- The browser harness verifies the dashboard's behaviour and layout, not the
  final rendering inside a specific Spotify build. The About page and the
  installer logs are the fastest way to diagnose a client-specific problem.
- The installer is unsigned. Verify the SHA-256 checksum published with each
  release if that matters to you.
- The native theme folders under `dist/Themes` are build-time snapshots of the
  ten presets. Re-run the build after changing a preset rather than editing the
  generated `user.css`.

## Verification status

Checked in this repository:

- `bun run check` — TypeScript typecheck, **142 Bun tests** across 14 files, and the production build.
- `bun run package` — portable ZIP and all **10 native Spicetify theme folders** generated.
- `bun run installer` — the Inno Setup script compiles; the PowerShell activation, detection and restore scripts are included and covered by functional temporary-directory tests.
- The production `dist/CustomApps/spiceforge/index.js` bundle is executed in a test and its exported `render()` is checked for a React element with no competing root; its manifest is checked for both icons.
- PowerShell tests cover clean, Marketplace, existing-theme, repeat, upgrade, failed-apply, interrupted, surgical, full and retry-uninstall paths against a mock Spicetify CLI. They do not patch a real Spotify client.
- The browser harness was run at 431×820 and the five screenshots in `docs/screenshots/` were visually reviewed. The harness imports the source entry point, not the packaged `dist` bundle.
- A source scan found no credentials, tokens, `.env` files or telemetry in the project sources.

Still requires verification in a real Spotify client:

- Installing and running `SpiceForge-Setup.exe` end-to-end, including the Inno Setup UI and the real Spicetify CLI (the tests use a mock CLI).
- Loading the custom app and extension in a real Spicetify 2.30+ installation on Windows 10/11.
- Confirming selector coverage for all 14 mods, the top-bar paintbrush button, shortcuts, live preview and theme application against Spotify 1.2.x.
- Verifying light/dark Windows theme following and image-background CORS behavior in the desktop client.

No Spotify client or Spicetify installation was available in the build environment, so
the items in the second list are explicitly **unverified** rather than assumed working.

## Contributing

Bug reports, selector fixes and new presets are welcome. Read
[CONTRIBUTING.md](CONTRIBUTING.md) for the dev setup, checks and the rules that
keep SpiceForge appearance-only. Changes are listed in
[CHANGELOG.md](CHANGELOG.md) and versioned with [SemVer](https://semver.org).

## Credits and license

SpiceForge is MIT licensed — see [LICENSE](LICENSE).

It builds on [Spicetify](https://spicetify.app) (LGPL-2.1) and uses the React
instance Spicetify exposes. Spotify is a trademark of Spotify AB. This project
is not affiliated with or endorsed by Spotify. All artwork placeholders are
rendered with CSS; no Spotify assets are included.
