from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent.parent


def read(path):
    return (ROOT / path).read_text(encoding="utf-8")


def write(path, text):
    (ROOT / path).write_text(text, encoding="utf-8", newline="")


def replace(path, old, new):
    text = read(path)
    assert old in text, f"missing snippet in {path}: {old[:100]!r}"
    write(path, text.replace(old, new, 1))


# 1. Keep committed shortcuts separate from live draft previews.
apply_path = "src/engine/apply.ts"
text = read(apply_path)
text = text.replace(
    "let currentSettings: Settings | null = null;\n",
    "let currentSettings: Settings | null = null;\nlet committedSettings: Settings | null = null;\n",
    1,
)
old_runtime = "export function getRuntimeSettings(): Settings {"
new_runtime = '''export interface SettingsBroadcast {
  settings: Settings;
  preview?: boolean;
}

/** The last saved/applied state; draft previews never change this. */
export function getCommittedSettings(): Settings {
  if (!committedSettings) committedSettings = loadSettings();
  return committedSettings;
}

export function markCommittedSettings(settings: Settings): void {
  committedSettings = settings;
}

export function getRuntimeSettings(): Settings {'''
assert old_runtime in text
text = text.replace(old_runtime, new_runtime, 1)
text = text.replace(
    "export function updateRuntimeSettings(next: Settings, options: { persist?: boolean } = {}): void {\n  currentSettings = next;\n  applySettings(next);\n  if (options.persist) saveSettings(next);\n  emit(next);\n}",
    "export function updateRuntimeSettings(next: Settings, options: { persist?: boolean; commit?: boolean } = {}): void {\n  currentSettings = next;\n  applySettings(next);\n  if (options.persist) saveSettings(next);\n  if (options.commit) committedSettings = next;\n  emit(next);\n}",
    1,
)
text = text.replace(
    "  currentSettings = loadSettings();\n  applySettings(currentSettings);",
    "  currentSettings = loadSettings();\n  committedSettings = currentSettings;\n  applySettings(currentSettings);",
    1,
)
old_sync = '''  const syncFromWindow = (event: Event) => {
    const detail = (event as CustomEvent<Settings>).detail;
    if (!detail) return;
    currentSettings = detail;
    applySettings(detail);
    emit(detail);
    syncShortcutOwner();
  };'''
new_sync = '''  const syncFromWindow = (event: Event) => {
    const payload = (event as CustomEvent<Settings | SettingsBroadcast>).detail;
    if (!payload) return;
    const broadcast =
      typeof payload === "object" && payload !== null && "settings" in payload
        ? (payload as SettingsBroadcast)
        : null;
    const detail = broadcast ? broadcast.settings : (payload as Settings);
    const preview = broadcast?.preview === true;
    currentSettings = detail;
    if (!preview) committedSettings = detail;
    applySettings(detail);
    emit(detail);
    // Draft previews must not activate or remap the global shortcuts.
    if (!preview) syncShortcutOwner();
  };'''
assert old_sync in text
text = text.replace(old_sync, new_sync, 1)
text = text.replace(
    "    currentSettings = loadSettings();\n    applySettings(currentSettings);",
    "    currentSettings = loadSettings();\n    committedSettings = currentSettings;\n    applySettings(currentSettings);",
    1,
)
old_broadcast = '''export function broadcastSettings(settings: Settings): void {
  globalThis.dispatchEvent?.(new CustomEvent("spiceforge:settings", { detail: settings }));
}'''
new_broadcast = '''export function broadcastSettings(settings: Settings, options: { preview?: boolean } = {}): void {
  globalThis.dispatchEvent?.(
    new CustomEvent("spiceforge:settings", {
      detail: { settings, preview: options.preview === true }
    })
  );
}'''
assert old_broadcast in text
text = text.replace(old_broadcast, new_broadcast, 1)
write(apply_path, text)

runtime_path = "src/engine/runtime.ts"
replace(runtime_path, "  getRuntimeSettings,\n  getRuntimeTheme,", "  getCommittedSettings,\n  getRuntimeSettings,\n  getRuntimeTheme,")
replace(
    runtime_path,
    'import type { Settings, ShortcutId } from "./types.ts";',
    'import type { Settings, ShortcutId, ShortcutMap } from "./types.ts";',
)
replace(
    runtime_path,
    "function syncShortcuts(): void {\n  const settings = getRuntimeSettings();",
    '''export function getActiveShortcutMap(): ShortcutMap {
  return getCommittedSettings().shortcuts;
}

function syncShortcuts(): void {
  const settings = getCommittedSettings();''',
)
replace(runtime_path, "      getMap: () => getRuntimeSettings().shortcuts,", "      getMap: () => getActiveShortcutMap(),")
replace(
    runtime_path,
    "  updateRuntimeSettings(clean);\n  broadcastSettings(clean);",
    "  updateRuntimeSettings(clean, { commit: true });\n  broadcastSettings(clean);",
)

replace("src/app/store.ts", "        broadcastSettings(settings);", "        broadcastSettings(settings, { preview: true });")
replace(
    "src/app/store.ts",
    "      updateRuntimeSettings(restored, { persist: false });\n      broadcastSettings(restored);",
    "      updateRuntimeSettings(restored, { persist: false, commit: true });\n      broadcastSettings(restored);",
)

# 2. Preserve the original pre-install theme across upgrades.
activate_path = "installer/scripts/activate.ps1"
text = read(activate_path)
pattern = re.compile(
    r"(?m)^([ \t]*)\$originalCurrentTheme = Get-IniValue -ConfigPath \$config -Key 'current_theme' -Section 'Setting'\r?$"
)
match = pattern.search(text)
assert match, "originalCurrentTheme line not found"
indent = match.group(1)
replacement = (
    f"{indent}$originalCurrentTheme = Get-IniValue -ConfigPath $config -Key 'current_theme' -Section 'Setting'\n"
    f"{indent}# An upgrade may find a SpiceForge theme selected. Keep the theme the\n"
    f"{indent}# user had before the first install instead of recording our own.\n"
    f"{indent}if ($oldManifest -and $oldManifest.originalCurrentTheme) {{\n"
    f"{indent}    $previousOriginal = [string]$oldManifest.originalCurrentTheme\n"
    f"{indent}    if ($previousOriginal -and $oldThemeNames -notcontains $previousOriginal) {{\n"
    f"{indent}        $originalCurrentTheme = $previousOriginal\n"
    f"{indent}    }}\n"
    f"{indent}}}"
)
text = text[: match.start()] + replacement + text[match.end():]
write(activate_path, text)

# 3. Validate the fallback theme before selecting it during uninstall.
restore_path = "installer/scripts/restore.ps1"
text = read(restore_path)
pattern = re.compile(r"(?m)^([ \t]*)\$ownershipPath =")
match = pattern.search(text)
assert match, "ownershipPath line not found"
indent = match.group(1)
themes_root = (
    f"{indent}$themesRoot = if ($settingsDir) {{ Join-Path $settingsDir 'Themes' }} else {{ '' }}\n"
)
text = text[: match.start()] + themes_root + text[match.start():]
pattern = re.compile(
    r"(?ms)^([ \t]*)\$fallback = 'base'\r?\n.*?(?=^[ \t]*Set-SpicetifyConfigValue)"
)
match = pattern.search(text)
assert match, "fallback block not found"
indent = match.group(1)
fallback = (
    f"{indent}$fallback = 'base'\n"
    f"{indent}if ($manifest -and $manifest.originalCurrentTheme) {{\n"
    f"{indent}    $candidate = [string]$manifest.originalCurrentTheme\n"
    f"{indent}    $candidateDir = if ($themesRoot -and $candidate) {{ Join-Path $themesRoot $candidate }} else {{ '' }}\n"
    f"{indent}    $candidateExists = $candidate -eq 'base' -or (\n"
    f"{indent}        $candidateDir -and\n"
    f"{indent}        (Test-Path -LiteralPath $candidateDir -PathType Container) -and\n"
    f"{indent}        (Test-Path -LiteralPath (Join-Path $candidateDir 'color.ini') -PathType Leaf)\n"
    f"{indent}    )\n"
    f"{indent}    if ($candidate -and $ownedThemes -notcontains $candidate -and $candidateExists) {{\n"
    f"{indent}        $fallback = $candidate\n"
    f"{indent}    }} elseif ($candidate) {{\n"
    f"{indent}        Write-Warning \"The recorded pre-install theme '$candidate' was not found; using Spicetify's base theme.\"\n"
    f"{indent}    }}\n"
    f"{indent}}}\n"
)
text = text[: match.start()] + fallback + text[match.end():]
write(restore_path, text)

# 4. Drain both CLI streams concurrently, time out and dispose.
common_path = "installer/scripts/common.ps1"
text = read(common_path)
pattern = re.compile(
    r"(?m)^([ \t]*)\[string\[\]\]\$Arguments = @\(\)\r?\n([ \t]*)\)"
)
match = pattern.search(text)
assert match, "Arguments parameter not found"
indent = match.group(1)
text = text[: match.start()] + (
    f"{indent}[string[]]$Arguments = @(),\n"
    f"{indent}[int]$TimeoutSeconds = 120\n"
    f"{match.group(2)})"
) + text[match.end():]
start = text.index("    $process = [System.Diagnostics.Process]::Start($info)")
end = text.index("\n}\n\nfunction Get-SpicetifyConfigPath", start)
new_process = '''    $process = $null
    try {
        $process = [System.Diagnostics.Process]::Start($info)
        if (-not $process) {
            throw "Could not start the Spicetify CLI at $CliPath."
        }
        # Read both pipes concurrently. Reading one to completion first
        # deadlocks when the child fills the other pipe buffer.
        $stdoutTask = $process.StandardOutput.ReadToEndAsync()
        $stderrTask = $process.StandardError.ReadToEndAsync()
        $timeoutMs = [Math]::Max(1, $TimeoutSeconds) * 1000
        if (-not $process.WaitForExit($timeoutMs)) {
            try { $process.Kill() } catch { }
            try { [void]$process.WaitForExit(5000) } catch { }
            throw "The Spicetify CLI did not finish within $TimeoutSeconds seconds. Close Spotify and retry."
        }
        $stdout = $stdoutTask.GetAwaiter().GetResult()
        $stderr = $stderrTask.GetAwaiter().GetResult()
        $text = $stdout
        if ($stderr) {
            $text = $text + $stderr
        }
        return [pscustomobject]@{
            ExitCode = $process.ExitCode
            Text     = $text
        }
    } catch {
        if ($process) {
            try { if (-not $process.HasExited) { $process.Kill() } } catch { }
        }
        throw
    } finally {
        if ($process) { $process.Dispose() }
    }'''
text = text[:start] + new_process + text[end:]
write(common_path, text)

# 5. Explicit release channel; unverified builds stay experimental.
replace(
    ".github/workflows/release.yml",
    '        default: "1.0.2"',
    '''        default: "1.0.3"
      release_channel:
        description: "experimental keeps the prerelease flag; stable requires real Spotify verification"
        required: true
        default: "experimental"
        type: choice
        options:
          - experimental
          - stable''',
)
text = read(".github/workflows/release.yml")
pattern = re.compile(r"(?ms)^env:\n  RELEASE_TAG:.*?(?=\n\njobs:)")
match = pattern.search(text)
assert match, "env block not found"
replacements = '''env:
  RELEASE_TAG: ${{ github.event_name == 'workflow_dispatch' && format('v{0}', inputs.version) || github.ref_name }}
  RELEASE_CHANNEL: ${{ github.event_name == 'workflow_dispatch' && inputs.release_channel || 'experimental' }}'''
text = text[: match.start()] + replacements + text[match.end():]
write(".github/workflows/release.yml", text)
replace(
    ".github/workflows/release.yml",
    "          prerelease: ${{ env.RELEASE_TAG == 'v1.0.2' }}",
    "          prerelease: ${{ env.RELEASE_CHANNEL != 'stable' }}",
)
replace(
    ".github/workflows/release.yml",
    "          make_latest: false",
    "          make_latest: ${{ env.RELEASE_CHANNEL == 'stable' }}",
)

# Version and changelog.
replace("package.json", '"version": "1.0.2"', '"version": "1.0.3"')
replace("src/shared/meta.ts", 'export const APP_VERSION = "1.0.2";', 'export const APP_VERSION = "1.0.3";')
replace("installer/scripts/activate.ps1", "[string]$AppVersion = '1.0.2'", "[string]$AppVersion = '1.0.3'")
replace(
    "CHANGELOG.md",
    "## [Unreleased]\n\nNothing yet.\n",
    '''## [Unreleased]

Nothing yet.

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

### Added
- Regression tests for draft/committed shortcut separation, upgrade theme preservation,
  missing fallback themes, CLI timeout/stream draining, and release-channel policy.
''',
)
replace(
    "CHANGELOG.md",
    "[Unreleased]: https://github.com/jock1111/spiceforge/compare/v1.0.0...HEAD",
    "[Unreleased]: https://github.com/jock1111/spiceforge/compare/v1.0.3...HEAD\n[1.0.3]: https://github.com/jock1111/spiceforge/releases/tag/v1.0.3",
)

# Mock large streams and slow apply for the CLI runner tests.
replace(
    "tests/fixtures/mock-spicetify.ps1",
    "$logPath = $env:SPICEFORGE_MOCK_LOG\n",
    '''$logPath = $env:SPICEFORGE_MOCK_LOG

if ($env:SPICEFORGE_MOCK_LARGE_STREAMS -eq '1') {
    $blob = ('x' * 262144)
    [Console]::Error.WriteLine($blob)
    [Console]::Out.WriteLine($blob)
    exit 0
}
''',
)

# New runtime and release-policy regressions.
write(
    "tests/v103-regressions.test.ts",
    '''import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  broadcastSettings,
  getCommittedSettings,
  markCommittedSettings,
  updateRuntimeSettings
} from "../src/engine/apply.ts";
import { createDefaultSettings } from "../src/engine/defaults.ts";
import { getActiveShortcutMap } from "../src/engine/runtime.ts";

const ROOT = join(import.meta.dir, "..");

describe("draft and committed shortcut settings", () => {
  test("a draft preview changes visuals without activating its shortcuts", () => {
    const committed = createDefaultSettings();
    committed.shortcuts.next = "Ctrl+Alt+N";
    markCommittedSettings(committed);

    const draft = {
      ...committed,
      shortcuts: { ...committed.shortcuts, next: "Ctrl+Alt+M" }
    };
    updateRuntimeSettings(draft, { persist: false });

    expect(getCommittedSettings().shortcuts.next).toBe("Ctrl+Alt+N");
    expect(getActiveShortcutMap().next).toBe("Ctrl+Alt+N");
  });

  test("an explicit commit updates the active shortcut map", () => {
    const committed = createDefaultSettings();
    committed.shortcuts.next = "Ctrl+Alt+N";
    markCommittedSettings(committed);
    const next = { ...committed, shortcuts: { ...committed.shortcuts, next: "Ctrl+Alt+M" } };

    updateRuntimeSettings(next, { commit: true });
    expect(getActiveShortcutMap().next).toBe("Ctrl+Alt+M");
  });

  test("broadcasts mark draft previews", () => {
    const received: { preview?: boolean }[] = [];
    const handler = (event: Event) => {
      received.push((event as CustomEvent<{ preview?: boolean }>).detail);
    };
    globalThis.addEventListener("spiceforge:settings", handler);
    try {
      const settings = createDefaultSettings();
      broadcastSettings(settings, { preview: true });
      broadcastSettings(settings);
      expect(received.map((entry) => entry.preview)).toEqual([true, false]);
    } finally {
      globalThis.removeEventListener("spiceforge:settings", handler);
    }
  });
});

describe("release channel policy", () => {
  test("the workflow defaults to experimental and does not pin v1.0.2", () => {
    const workflow = readFileSync(join(ROOT, ".github", "workflows", "release.yml"), "utf8");
    expect(workflow).toContain("release_channel");
    expect(workflow).toContain('default: "experimental"');
    expect(workflow).toContain("RELEASE_CHANNEL");
    expect(workflow).not.toContain("RELEASE_TAG == 'v1.0.2'");
    expect(workflow).toContain("prerelease: " + "${{ env.RELEASE_CHANNEL != 'stable' }}");
  });
});
''',
)

# Installer regressions.
test_path = "tests/powershell-installer.test.ts"
text = read(test_path)
marker = 'const MOCK_CLI = join(ROOT, "tests", "fixtures", "mock-spicetify.ps1");'
assert marker in text
if 'const COMMON =' not in text:
    text = text.replace(marker, marker + '\nconst COMMON = join(ROOT, "installer", "scripts", "common.ps1");', 1)
text += '''

describe("v1.0.3 installer regressions", () => {
  async function runCliProbe(scenario: Scenario, body: string, extraEnv: Record<string, string> = {}): Promise<RunResult> {
    const script = join(scenario.root, `probe-${Math.random().toString(36).slice(2)}.ps1`);
    await writeFile(script, `. '${COMMON}'\n$ErrorActionPreference = 'Stop'\n${body}\n`);
    return runScript(script, [], scenario, extraEnv);
  }

  test("an upgrade preserves the theme selected before the first install", async () => {
    const scenario = await setup("upgrade-original-theme", {
      config: BASE_CONFIG.replace("current_theme = base", "current_theme = my-theme")
    });
    await mkdir(join(scenario.spicetify, "Themes", "my-theme"), { recursive: true });
    await writeFile(join(scenario.spicetify, "Themes", "my-theme", "color.ini"), "[Base]\\nmain = #abcdef\\n");
    expect((await install(scenario, {}, "1.0.1")).code).toBe(0);
    const selected = (await configText(scenario)).replace("current_theme = my-theme", "current_theme = spiceforge-alpha");
    await writeFile(join(scenario.spicetify, "config-xpui.ini"), selected, "utf8");
    expect((await install(scenario, {}, "1.0.2")).code).toBe(0);

    const manifest = readJson(await readFile(join(scenario.spicetify, "spiceforge-ownership.json"), "utf8")) as {
      originalCurrentTheme: string;
    };
    expect(manifest.originalCurrentTheme).toBe("my-theme");

    const removed = await uninstall(scenario);
    expect(removed.code).toBe(0);
    expect(iniValue(await configText(scenario), "Setting", "current_theme")).toBe("my-theme");
    expect(exists(scenario, join("Themes", "my-theme", "color.ini"))).toBe(true);
  }, 30_000);

  test("uninstall falls back to base when the recorded theme is gone", async () => {
    const scenario = await setup("missing-fallback-theme", {
      config: BASE_CONFIG.replace("current_theme = base", "current_theme = ghost-theme")
    });
    expect((await install(scenario)).code).toBe(0);
    const selected = (await configText(scenario)).replace("current_theme = ghost-theme", "current_theme = spiceforge-alpha");
    await writeFile(join(scenario.spicetify, "config-xpui.ini"), selected, "utf8");

    const removed = await uninstall(scenario);
    const output = removed.stdout + removed.stderr;
    expect(removed.code).toBe(0);
    expect(output).toContain("recorded pre-install theme 'ghost-theme' was not found");
    expect(iniValue(await configText(scenario), "Setting", "current_theme")).toBe("base");
  }, 30_000);

  test("the CLI runner drains large stdout and stderr without deadlocking", async () => {
    const scenario = await setup("cli-large-streams");
    const result = await runCliProbe(scenario, `
$result = Invoke-SpiceCli -CliPath $env:SPICEFORGE_SPICETIFY_CLI -Arguments @('--version') -TimeoutSeconds 20
[pscustomobject]@{ ok = $true; exit = $result.ExitCode; length = $result.Text.Length } | ConvertTo-Json -Compress
`, { SPICEFORGE_MOCK_LARGE_STREAMS: "1" });
    if (result.code !== 0) { console.log("STDOUT:\\n" + result.stdout + "\\nSTDERR:\\n" + result.stderr); }
    expect(result.code).toBe(0);
    const probe = readJson(result.stdout) as { ok: boolean; exit: number; length: number };
    expect(probe.ok).toBe(true);
    expect(probe.exit).toBe(0);
    expect(probe.length).toBeGreaterThan(400000);
  }, 30_000);

  test("the CLI runner times out and kills a stuck process", async () => {
    const scenario = await setup("cli-timeout");
    const result = await runCliProbe(scenario, `
$start = Get-Date
try {
    Invoke-SpiceCli -CliPath $env:SPICEFORGE_SPICETIFY_CLI -Arguments @('apply') -TimeoutSeconds 1 | Out-Null
    [pscustomobject]@{ ok = $true } | ConvertTo-Json -Compress
} catch {
    [pscustomobject]@{ ok = $false; message = $_.Exception.Message; elapsedMs = [int]((Get-Date) - $start).TotalMilliseconds } | ConvertTo-Json -Compress
}
`, { SPICEFORGE_MOCK_APPLY_SLEEP_MS: "10000" });
    if (result.code !== 0) { console.log("STDOUT:\\n" + result.stdout + "\\nSTDERR:\\n" + result.stderr); }
    expect(result.code).toBe(0);
    const probe = readJson(result.stdout) as { ok: boolean; message: string; elapsedMs: number };
    expect(probe.ok).toBe(false);
    expect(probe.message).toContain("did not finish within 1 seconds");
    expect(probe.elapsedMs).toBeLessThan(8000);
  }, 30_000);
});
'''
write(test_path, text)

print("v1.0.3 patch applied")
