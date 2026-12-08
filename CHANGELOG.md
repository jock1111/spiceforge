# Changelog

All notable changes to SpiceForge are documented here. The project follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html): `MAJOR` for broken
settings or APIs, `MINOR` for new themes, mods or controls, `PATCH` for fixes.

## [Unreleased]

### Fixed
- Draft previews paint the stylesheet once instead of compiling and injecting it
  twice when the runtime listener is active, and the dashboard records the
  painter that actually published each state.
- A styling-runtime boot that fails midway now tears down any listeners it
  already registered and clears its global painter flag, so a later retry still
  paints instead of silently leaving Spotify unthemed or painting twice.
- Uninstall ignores a traversal-shaped `originalCurrentTheme` value instead of
  joining it into the `Themes` path.
- An upgrade validates the recorded pre-install theme before carrying it into
  the new ownership manifest, and never records a SpiceForge-owned theme as the
  pre-install theme, so an edited or stale value cannot reach uninstall.
- Spicetify CLI timeouts terminate the whole process tree, including `.cmd`
  shim children, instead of only the direct process.
- The Inno Setup default version now matches 1.0.3 when compiled without an
  explicit `MyAppVersion`.
- Apply and Revert rebuild the stylesheet once instead of twice when the runtime
  listener is active.
- A Spicetify CLI that exits while a descendant still holds its output pipes now
  fails after a bounded wait instead of hanging the installer, and the error
  reports the detached child instead of claiming it was stopped.
- Timeout cleanup no longer runs `taskkill` against a process that has already
  exited.
- Uninstall accepts real pre-install theme names such as `My Theme (Light)`;
  only path-unsafe names are rejected.
- `spiceforge:settings` events are sanitized at the window boundary, so a
  partial payload from an older bundle or another extension cannot throw out
  of the painter and leave the runtime holding an invalid object.
- Dialogs take focus on open, move and trap Tab in both directions so every
  rendered control stays keyboard reachable (hidden file inputs are skipped and
  native `summary` disclosure is included), restore the previous focus on
  close, and block global shortcuts while any dashboard dialog is mounted.
- The Designer sizes itself from its mounted main view, so its control column
  keeps a usable width when Spotify's right sidebar narrows the app.

### Changed
- Dashboard mount cycles keep no SpiceForge listener on a live target; the one
  net listener per cycle is React's root delegation recreated by Spicetify's
  `createRoot`, with a flat heap.

### Added
- Regression tests for single preview painting, a directly booted style
  runtime, a failed style-runtime boot (including a partial listener
  registration) that retries cleanly, artwork refresh without a stylesheet
  rebuild, single-paint Apply, malformed settings events, dialog shortcut
  blocking, dialog focus trapping, the container-aware Designer layout,
  traversal-shaped fallback themes, a parenthesised fallback theme, a stale
  recorded theme during upgrade, and process-tree termination.
- A guard test keeps the Inno Setup default version equal to `package.json`.

## [1.0.3] - 2026-12-04

**Experimental prerelease:** available tests pass, but real Spotify client integration
has not been verified yet.

### Fixed
- Draft theme and shortcut previews no longer update the committed shortcut map;
  shortcuts only change after Apply.
- Upgrades preserve the theme selected before the first SpiceForge install instead of
  recording the currently selected SpiceForge theme.
- Uninstall validates that the recorded fallback theme exists before selecting it,
  otherwise it uses Spicetify's base theme.
- The Spicetify CLI runner drains stdout and stderr concurrently, enforces a timeout,
  kills and disposes child processes, and reports failures without leaking processes.
- The release workflow uses an explicit `release_channel`; unverified builds default to
  experimental and only a stable channel clears the prerelease flag.

### Changed
- Artwork track changes refresh only the backdrop element instead of rebuilding the
  entire theme stylesheet, so song changes no longer recalculate every theme token.

### Added
- Regression tests for draft/committed shortcut separation, upgrade theme preservation,
  missing fallback themes, CLI timeout/stream draining, and release-channel policy.

## [1.0.2] - 2026-12-04

**Experimental prerelease:** installer and bundle tests pass, but real
Spotify/Spicetify client integration has not been verified.

### Fixed

- Spicetify config arrays now live under `[AdditionalOptions]`; installation
  uses the supported `spicetify config` add/remove syntax and preserves all
  other custom apps and extensions. Legacy `[Setting]` entries are migrated.
- The custom app's `render()` now returns a React element and lets Spicetify
  mount it. SpiceForge no longer creates a competing React root inside the
  existing main view.
- The generated custom-app manifest includes escaped `icon` and `active-icon`
  SVGs, so the sidebar entry has the intended SpiceForge marks.
- Activation is transactional. A config snapshot, previous files, themes and
  ownership manifest are restored automatically if copying or `spicetify
  apply` fails; an interrupted install is recovered on the next run.
- Theme removal is driven by a hash-checked ownership manifest. Unrelated or
  user-modified theme folders are left in place with a warning, and uninstall
  handles a currently selected SpiceForge native theme.
- Surgical uninstall is the default. Recovery snapshots are retained until a
  successful `spicetify apply`, and the manual uninstall instructions now use
  `spiceforge-` / `spiceforge.js-` instead of clearing every list entry.
- The installer and detector read actual Spotify and Spicetify versions and
  reject Spicetify older than 2.30.0.

### Added

- Functional PowerShell tests with temporary Spicetify folders, representative
  INI files and a mock CLI cover clean, Marketplace, existing-theme, repeat,
  upgrade, failed-apply, interrupted, surgical, full and retry scenarios.
- A production-bundle test executes the generated `index.js` and verifies that
  `render()` returns a React element without a competing root.

## [1.0.1] - 2026-12-04

### Fixed

- Privacy wording in the dashboard, About page and generated README now
  discloses that the optional artwork backdrop loads the current cover art.
- The Shortcuts page now says when draft shortcut changes still require
  **Apply changes**, instead of claiming the listener is already active.
- The Designer's **Reset** button now opens the existing confirmation dialog
  instead of discarding the draft immediately.
- The About page no longer implies that uninstalling always restores the
  Spicetify config backup.

## [1.0.0] - 2026-12-03

### Added

- Spicetify custom app at `/spiceforge` with a companion extension that adds a
  paintbrush button to the Spotify top bar and applies the saved theme at
  startup.
- Theme studio with ten paired dark/light presets: Midnight Forge, Frost,
  Obsidian, Porcelain, Aurora Glass, Daylight Glass, Neon Grid, Sakura Neon,
  Sunset Drive and Meadow Dawn.
- Design controls for all 18 Spicetify colour tokens, accent swatches, eight
  font stacks, type scale, letter spacing, corner radius, density,
  transparency, blur, artwork shape, play-button shape, sidebar style and width.
- Backgrounds: solid colour, angled gradient, or a dimmed/blurred image from a
  URL (validated; only http(s) and base64 raster images are accepted).
- Live Spotify preview that reflects every control before applying.
- Fourteen mods across Interface, Player, Library, Motion and Input, each with
  a compatibility note and runtime selector probes.
- Rebindable playback and dashboard shortcuts with conflict detection and
  recording.
- Saved themes, JSON export/import, compact `SF1.` share codes, and ten native
  Spicetify preset folders (`color.ini` + `user.css`) generated by the build.
- Draft/applied model: changes preview live, "Apply changes" persists them, and
  Revert restores the last applied state.
- Per-user Windows installer (Inno Setup 6) with Spotify/Spicetify detection,
  config backup, preservation of existing custom apps and extensions, update
  support, optional config restore on uninstall, and meaningful logs.
- Portable ZIP release and CI workflows for build, test and tagged releases.
- Development harness that boots the real dashboard in a browser with a demo
  Spicetify host, so UI work does not require Spotify.

### Notes

- SpiceForge never bundles React; it uses the React instance Spicetify exposes
  so hooks share Spotify's dispatcher.
- Settings are stored in Spotify's localStorage under `spiceforge.settings.v1`
  and `spiceforge.saved-themes.v1`; settings and themes are never uploaded.
  The only outbound requests are user-provided background images and, when
  Artwork backdrop is enabled, the current cover art.

[Unreleased]: https://github.com/jock1111/spiceforge/compare/v1.0.3...HEAD
[1.0.3]: https://github.com/jock1111/spiceforge/releases/tag/v1.0.3
[1.0.2]: https://github.com/jock1111/spiceforge/releases/tag/v1.0.2
[1.0.1]: https://github.com/jock1111/spiceforge/releases/tag/v1.0.1
[1.0.0]: https://github.com/jock1111/spiceforge/releases/tag/v1.0.0
