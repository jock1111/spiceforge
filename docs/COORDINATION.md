# QA and Spotify coordination

This file defines who may change what while the v1.0.3 QA pass is running. It exists so the
release owner and the independent QA agent never patch the same Spotify installation at the
same time.

## Ownership

| Area | Owner |
| --- | --- |
| `src/`, `installer/`, `.github/workflows/`, release tags and release notes | SpiceForge release owner |
| Browser/UI automation, performance benchmarks, compatibility fixtures, regression tests | QA agent (`agent2/qa-performance`) |
| Final review and merge of QA findings | Release owner |

The QA agent submits findings and tests in one pull request from `agent2/qa-performance`.
CI (`.github/workflows/ci.yml`) runs typecheck, the Bun suite, build, packaging, the
installer compile and the 22 PowerShell installer scenarios on every pull request.

## Canonical channel

Claim and release the lock in [issue #1](https://github.com/jock1111/spiceforge/issues/1).
The issue is the single shared place both agents can see; a claim in a branch or
local note does not count.

## Spotify patch lock

Real Spotify/Spicetify changes are exclusive. "Changes" means installing or updating
Spotify or Spicetify, running `spicetify backup/apply/restore`, running the SpiceForge
installer against the real client, or editing files under the Spicetify config folder.

1. Before the first such action, claim the lock in the active pull request or issue with:
   `SPOTIFY LOCK: <agent> <UTC timestamp> <purpose>`.
2. Hold the lock for the whole session, including theme applies and restarts.
3. Release it with `SPOTIFY LOCK RELEASED: <agent> <UTC timestamp>` after restoring the
   client and confirming Spotify starts normally.
4. Never take a lock that another agent holds. A lock older than 120 minutes may be taken
   over only after a comment naming the stale holder.
5. The release owner does not touch Spotify while QA holds the lock, and QA does not patch
   while the release owner holds it.

## Current status (2026-12-04)

- No lock is held.
- The QA worktree is on branch `agent2/qa-performance` but is based on `16cca28`
  (v1.0.2), not current `main`. Rebase onto `main` before opening the pull
  request, or open it as a draft so only the harness and test changes are
  ported. Do not merge stale production files over the v1.0.3 fixes.
- This machine has only the Microsoft Store stub at
  `%LOCALAPPDATA%\Microsoft\WindowsApps\Spotify.exe`. The Store build is sandboxed and is
  not supported by Spicetify. There is no `%APPDATA%\Spotify` install, no `spicetify` CLI
  and no Spicetify config folder.
- Real-client testing therefore cannot start until the desktop build of Spotify and
  Spicetify 2.30+ are installed. Installing or patching either requires explicit user
  approval; no agent may install them on its own.
- Until then, QA runs against the bundled browser harness (`bun run dev`) and the
  PowerShell mock-Spicetify fixtures. Results must be labeled as harness/mock results, not
  real-client verification.

## Release gate

v1.0.3 stays an experimental prerelease. A stable release requires
`SPOTIFY_INTEGRATION_VERIFIED=true` and the checks in README's "Verification status" to be
completed on a real Spotify 1.2.x + Spicetify 2.30+ install.
