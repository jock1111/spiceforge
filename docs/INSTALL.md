# Installing SpiceForge

SpiceForge is a Spicetify custom app with a companion extension. It changes how
the Spotify desktop client looks by writing CSS through Spicetify. It does not
patch Spotify itself, does not need administrator rights, and does not touch
your account.

## Requirements

| Requirement | Notes |
| --- | --- |
| Windows 10 or 11 | The installer is a standard per-user Inno Setup package |
| Spotify for Windows | [Download](https://www.spotify.com/download/windows/) |
| Spicetify 2.30+ | [Install guide](https://spicetify.app/docs/getting-started). Run `spicetify backup apply` once if you have never patched Spotify |
| No administrator rights | Everything installs under `%LOCALAPPDATA%\SpiceForge` and `%APPDATA%\spicetify` |

SpiceForge does not work with the Microsoft Store version of Spotify unless
Spicetify itself supports it. The Microsoft Store package is sandboxed and
cannot be patched by Spicetify.

## Install with the installer (recommended)

1. Download `SpiceForge-Setup.exe` from the
   [releases page](https://github.com/jock1111/spiceforge/releases).
2. Run it. Windows SmartScreen may warn about an unsigned installer: choose
   **More info → Run anyway**. Release checksums are published as
   `SHA256SUMS.txt` next to the installer.
3. The **Requirements** page shows what the installer found:
   - Spotify path
   - Spicetify CLI path
   - Spicetify `config-xpui.ini` path
   If something is missing, the installer explains what to install and asks
   before continuing. It can open the official download pages for you.
4. Choose **Install**. The installer:
   - writes the app, extension and ten native theme exports into your Spicetify
     folder through a rollback transaction;
   - backs up `config-xpui.ini` to
     `%APPDATA%\spicetify\spiceforge-backup\<timestamp>\`;
   - adds `spiceforge` to `[AdditionalOptions] custom_apps` and
     `spiceforge.js` to `[AdditionalOptions] extensions`, using the official
     `spicetify config` syntax and keeping every existing entry;
   - records the installed theme files and their SHA-256 hashes in
     `spiceforge-ownership.json`;
   - runs `spicetify apply` when Spotify is closed. If copying or applying
     fails, it restores the previous config and files automatically.
5. If Spotify was running, the installer says so instead of killing it. Quit
   Spotify from the tray icon and run:

   ```powershell
   spicetify apply
   ```

6. Start Spotify. Open SpiceForge with the **paintbrush** button in the top bar,
   the **SpiceForge** sidebar entry, or `Ctrl+Alt+F`.

### Silent install

The installer accepts the standard Inno Setup switches:

```powershell
SpiceForge-Setup.exe /VERYSILENT /SUPPRESSMSGBOXES /NORESTART
```

Activation still refuses to patch a running Spotify. Close Spotify first for an
unattended install.

## Install manually (portable ZIP)

Use this if you prefer not to run an installer, or you are updating by hand.

1. Download `SpiceForge-<version>-portable.zip` and extract it.
2. Quit Spotify completely (including the tray icon).
3. Copy the folders into `%APPDATA%\spicetify`:
   - `CustomApps\spiceforge`
   - `Extensions\spiceforge.js`
   - `Themes\spiceforge-*` (optional native exports)
4. Register and apply:

   ```powershell
   spicetify config custom_apps spiceforge
   spicetify config extensions spiceforge.js
   spicetify apply
   ```

5. Start Spotify and open the dashboard.

The ZIP root is already laid out like a Spicetify data folder, so extracting it
into `%APPDATA%\spicetify` and choosing **Merge** is enough.

## First run

- The dashboard opens on the **Studio** page with **Apply SpiceForge styling**
  off. Nothing is changed until you turn it on.
- Choose a preset, tune it on the **Designer** page, then press **Apply
  changes**. Until you apply, edits are a draft shown in the live preview.
- **Revert** throws away the draft and returns to the last applied settings.
- Settings and saved themes are stored in Spotify's local storage, so they
  survive Spotify and Windows restarts.

## Updating

Run the new installer over the old one, or repeat the manual steps. The
installer replaces only SpiceForge's own folders and unmodified owned theme
exports, keeps your other Spicetify custom apps and extensions, and takes a
fresh config backup before changing anything. If you edited a native
`spiceforge-*` theme yourself, the installer leaves that folder alone rather
than overwriting it. Saved themes and settings are untouched.

## Uninstall

Open **Settings → Apps → Installed apps → SpiceForge → Uninstall**, or run
`uninstall.exe` from `%LOCALAPPDATA%\SpiceForge`.

The uninstaller asks whether to restore the config backup taken at install
time:

- **No** (the default button): removes only SpiceForge's files and config
  entries, keeping any other Spicetify changes you made since. This is the safe
  choice if you customized Spicetify after installing SpiceForge.
- **Yes**: also restores the `config-xpui.ini` snapshot recorded during the
  first SpiceForge install, returning Spicetify to its state before SpiceForge
  was installed. Updates and earlier restores never overwrite that snapshot. A
  safety copy of your current config is saved first.

If a SpiceForge native theme is currently selected, the uninstaller switches
back to the theme that was selected before installation (or Spicetify's base
theme) before deleting the folder. Theme folders that were modified after
installation are left in place with a warning. Only the entries in
`spiceforge-ownership.json` are considered owned.

Recovery snapshots and the ownership manifest are kept until `spicetify apply`
succeeds. If Spotify is running, quit it and run `spicetify apply`, then run
the uninstaller again to finish cleanup.

### Remove SpiceForge styling without uninstalling

Turn off **Apply SpiceForge styling** on the Studio page. Spotify returns to your
other Spicetify settings immediately; the app and your saved themes stay.

### Restore Spotify completely

To undo every Spicetify patch, not just SpiceForge:

```powershell
spicetify restore
```

This returns Spotify to its original binaries on the next launch. Your Spicetify
data folder is kept.

### Where things live

| Path | Contents |
| --- | --- |
| `%LOCALAPPDATA%\SpiceForge` | Installer-owned app, payload, scripts and logs |
| `%LOCALAPPDATA%\SpiceForge\logs` | `activate.log`, `restore.log` |
| `%APPDATA%\spicetify\CustomApps\spiceforge` | Dashboard bundle |
| `%APPDATA%\spicetify\Extensions\spiceforge.js` | Startup extension and top-bar button |
| `%APPDATA%\spicetify\Themes\spiceforge-*` | Native `color.ini` + `user.css` exports |
| `%APPDATA%\spicetify\spiceforge-backup` | Timestamped config backups, newest 10 kept |
| `%APPDATA%\spicetify\spiceforge-original.ini` | Durable first-install snapshot used by a full restore; removed only after a successful uninstall apply |
| `%APPDATA%\spicetify\spiceforge-ownership.json` | Hash-checked record of the app, extension and theme files SpiceForge owns |
| `%APPDATA%\spicetify\spiceforge-transaction` | In-progress install snapshot; automatically restored after an interruption |
| `%APPDATA%\spicetify\config-xpui.ini` | Spicetify config SpiceForge edits |

## Troubleshooting

### "Spicetify was not found"

Spicetify's CLI is not on `PATH` and is not in the usual locations. Install it
from [spicetify.app](https://spicetify.app/docs/getting-started), then run:

```powershell
spicetify backup apply
```

Re-run the installer.

### "Spicetify is not initialised"

`%APPDATA%\spicetify\config-xpui.ini` is missing. Run `spicetify backup apply`
once, confirm Spotify is patched, then re-run the installer.

### The installer finished but Spotify looks unchanged

- Spotify was probably running. Quit it from the tray icon and run
  `spicetify apply`.
- If activation failed, the installer should have restored your previous
  config. Check `activate.log` for the exact `spicetify` error and whether the
  rollback completed.
- Check that **Apply SpiceForge styling** is on in the Studio page.
- Open the **About** page: it lists which Spotify surfaces were found. Missing
  surfaces mean Spotify changed its DOM; update Spicetify and SpiceForge.

### The paintbrush button does not appear

Some Spotify builds hide the top bar or change its API. SpiceForge retries for
15 seconds at startup and then falls back gracefully. Open the dashboard from
the SpiceForge sidebar entry instead. The `Ctrl+Alt+F` shortcut also works when
shortcuts are enabled.

### A mod does nothing

Open **Mods** and read the compatibility note. Spotify redesigns parts of its
interface regularly; SpiceForge probes for the selectors it needs and reports
missing surfaces on the About page rather than failing silently.

### Reset SpiceForge settings

In Spotify, open DevTools (`Ctrl+Shift+I`), go to **Application → Local
Storage**, and delete:

- `spiceforge.settings.v1`
- `spiceforge.saved-themes.v1`

Then reload Spotify. This removes your settings and saved themes but not the
installation.

### Read the logs

`%LOCALAPPDATA%\SpiceForge\logs\activate.log` and `restore.log` contain the full
PowerShell transcript, including the exact `spicetify` output.

You can also run detection on its own:

```powershell
powershell -ExecutionPolicy Bypass -File "$env:LOCALAPPDATA\SpiceForge\scripts\detect.ps1"
```

Add `-Json` for machine-readable output when filing an issue.
