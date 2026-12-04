# Contributing to SpiceForge

Thanks for helping. SpiceForge is a Spicetify custom app: a React dashboard plus
an extension that applies the theme at Spotify startup. Everything is
TypeScript and runs locally; there is no backend.

## Ground rules

- SpiceForge stays appearance-only. Do not add ad blocking, DRM or audio
  manipulation, Premium unlocking, credential access, telemetry, analytics or
  remote calls.
- Never request administrator rights. The installer is per-user by design.
- Do not bundle React. Import the host React through
  `src/app/compat/react.ts`; using a second copy breaks hooks inside Spotify.
- Keep user data local. Settings live in localStorage; share codes are the only
  way a theme travels between machines, and they contain no identifiers.

## Setup

Requirements: [Bun](https://bun.sh) 1.2+ and Node-compatible tooling. Spotify
and Spicetify are **not** required for UI work.

```bash
bun install
bun run dev        # http://127.0.0.1:5178
```

The dev server bundles `dev/harness.tsx`, which installs a small demo Spicetify
host (React, Config, Player, History, Topbar) and then imports the real
`src/app/main.tsx`. The harness mounts the element returned by `render()`, the
same contract Spicetify uses, so the browser runs the production component
tree, not a mock. CSS hot-reloads through the SSE endpoint.

## Checks

Run these before opening a pull request:

```bash
bun run typecheck  # tsc --noEmit
bun test           # engine, storage, CSS, ZIP and installer-safety tests
bun run build      # custom app + extension + 10 native themes
```

`bun run check` runs all three. For installer work:

```bash
bun run installer  # needs Inno Setup 6; writes release/SpiceForge-Setup.exe
bun run package    # writes release/SpiceForge-<version>-portable.zip
```

## Where things live

| Path | Purpose |
| --- | --- |
| `src/engine/` | Pure logic: colours, presets, CSS compiler, storage, shortcuts, environment detection |
| `src/app/` | React dashboard (pages, controls, preview, store) |
| `src/app/compat/react.ts` | Bridge to Spicetify's React (Spicetify mounts the returned element) |
| `src/extension/` | Extension entry: boots the runtime and adds the top-bar button |
| `src/shared/meta.ts` | App identity, routes, storage keys, URLs |
| `dev/` | Browser harness (not shipped) |
| `scripts/` | Build, package, asset and installer scripts |
| `installer/` | Inno Setup definition and PowerShell helpers |
| `tests/` | Bun tests |

## Adding a preset

1. Add an entry to `PRESETS` in `src/engine/presets.ts` using `baseColors` and
   `baseStyle`. Keep the `systemPair` reciprocal and the mood consistent with
   the background luminance.
2. Choose an accent with at least 3:1 contrast against the main background;
   body text should reach 4.5:1. `tests/presets.test.ts` enforces this.
3. The preset appears in the studio and is exported automatically by
   `bun run build`.

## Adding a mod

1. Add the id to `MOD_IDS` in `src/engine/types.ts`.
2. Add a `ModDefinition` with honest `caveat`/`probes` to `MODS` in
   `src/engine/mods.ts` and a default in `DEFAULT_MODS`.
3. Emit its CSS from `modCss` in `src/engine/css.ts`, scoped to Spotify's real
   selectors.
4. Add it to the switch map in `src/app/pages/mods.tsx` if it needs UI beyond the
   generic card.
5. If it changes the interface, verify it in the harness and note what could
   not be tested in the pull request.

## Style

- Match the existing TypeScript style: explicit return types on exported
  functions, small pure helpers, comments only where the reason is not obvious.
- CSS is scoped under `.sf-app` for dashboard styles; theme CSS targets
  `.Root`/Spotify selectors.
- Keep installer PowerShell 5.1-compatible and ASCII-only (Windows PowerShell
  reads BOM-less UTF-8 as ANSI).

## Pull requests

Include what changed, how you verified it, and what you could not verify
(especially anything that needs a real Spotify client). Screenshots are
welcome for visual changes. By contributing you agree your work is licensed
under the project's MIT license.
