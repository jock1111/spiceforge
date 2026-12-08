import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");
const ACTIVATE = join(ROOT, "installer", "scripts", "activate.ps1");
const RESTORE = join(ROOT, "installer", "scripts", "restore.ps1");
const MOCK_CLI = join(ROOT, "tests", "fixtures", "mock-spicetify.ps1");
const COMMON = join(ROOT, "installer", "scripts", "common.ps1");

const BASE_CONFIG = [
  "[Setting]",
  "current_theme = base",
  "inject_css = 1",
  "theme_js = 1",
  "",
  "[AdditionalOptions]",
  "custom_apps = marketplace|other-app",
  "extensions = other.js",
  ""
].join("\r\n");

const INSTALLED_APP = join("CustomApps", "spiceforge", "index.js");
const INSTALLED_EXTENSION = join("Extensions", "spiceforge.js");

interface Scenario {
  root: string;
  appData: string;
  spicetify: string;
  payload: string;
  logs: string;
  mockLog: string;
}

interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}

let pwsh = "";
let testRoot = "";

function findPowerShell(): string {
  const candidates: string[] = [];
  if (process.env.SPICEFORGE_PWSH) candidates.push(process.env.SPICEFORGE_PWSH);
  // Prefer the engine the shipped installer uses (Windows PowerShell 5.1) on
  // CI, where it is launchable. Locked-down hosts fall through to pwsh.
  for (const name of ["powershell.exe", "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe", "pwsh"]) {
    const found = name.includes("\\") ? name : Bun.which(name);
    if (found) candidates.push(found);
  }
  if (process.env.TEMP) candidates.push(join(process.env.TEMP, "spiceforge-pwsh", "pwsh", "pwsh.exe"));

  for (const candidate of candidates) {
    try {
      if (!existsSync(candidate)) continue;
      const result = Bun.spawnSync([candidate, "-NoProfile", "-NonInteractive", "-Command", "exit 0"], {
        stdout: "ignore",
        stderr: "ignore",
        timeout: 10_000
      });
      if (result.exitCode === 0) return candidate;
    } catch {
      // Try the next candidate. Some locked-down hosts block powershell.exe.
    }
  }
  throw new Error(
    "No usable PowerShell found. Set SPICEFORGE_PWSH to a pwsh.exe path; the installer tests execute the real .ps1 scripts."
  );
}

async function setup(name: string, options: { config?: string; marketplace?: boolean } = {}): Promise<Scenario> {
  const root = join(testRoot, name);
  const appData = join(root, "AppData");
  const spicetify = join(appData, "spicetify");
  const localAppData = join(root, "LocalAppData");
  const temp = join(root, "Temp");
  const payload = join(root, "payload");
  const logs = join(root, "logs");
  const mockLog = join(root, "mock.log");
  await mkdir(spicetify, { recursive: true });
  await mkdir(localAppData, { recursive: true });
  await mkdir(temp, { recursive: true });
  await mkdir(join(payload, "CustomApps", "spiceforge"), { recursive: true });
  await mkdir(join(payload, "Extensions"), { recursive: true });
  await mkdir(join(payload, "Themes", "spiceforge-alpha"), { recursive: true });
  await mkdir(join(payload, "Themes", "spiceforge-beta"), { recursive: true });
  await mkdir(logs, { recursive: true });

  await writeFile(join(spicetify, "config-xpui.ini"), options.config ?? BASE_CONFIG, "utf8");
  await writeFile(join(payload, "CustomApps", "spiceforge", "index.js"), "window.render = function () { return null; };\n");
  await writeFile(
    join(payload, "CustomApps", "spiceforge", "manifest.json"),
    JSON.stringify({ name: "SpiceForge", main: "index.js" })
  );
  await writeFile(join(payload, "Extensions", "spiceforge.js"), "// test extension\n");
  await writeFile(join(payload, "Themes", "spiceforge-alpha", "color.ini"), "[Base]\nmain = #111111\n");
  await writeFile(join(payload, "Themes", "spiceforge-alpha", "user.css"), "/* alpha */\n");
  await writeFile(join(payload, "Themes", "spiceforge-beta", "color.ini"), "[Base]\nmain = #222222\n");
  await writeFile(join(payload, "Themes", "spiceforge-beta", "user.css"), "/* beta */\n");

  if (options.marketplace) {
    await mkdir(join(spicetify, "CustomApps", "spiceforge"), { recursive: true });
    await writeFile(join(spicetify, "CustomApps", "spiceforge", "marketplace.txt"), "marketplace copy\n");
  }

  return { root, appData, spicetify, payload, logs, mockLog };
}

function environment(scenario: Scenario, extra: Record<string, string> = {}): Record<string, string> {
  return {
    ...process.env,
    APPDATA: scenario.appData,
    LOCALAPPDATA: join(scenario.root, "LocalAppData"),
    TEMP: join(scenario.root, "Temp"),
    TMP: join(scenario.root, "Temp"),
    SPICEFORGE_SPICETIFY_CLI: MOCK_CLI,
    SPICEFORGE_MOCK_LOG: scenario.mockLog,
    SPICEFORGE_SPOTIFY_RUNNING: "0",
    ...extra
  } as Record<string, string>;
}

async function runScript(
  script: string,
  args: string[],
  scenario: Scenario,
  extraEnv: Record<string, string> = {}
): Promise<RunResult> {
  const child = Bun.spawn(
    [pwsh, "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", script, ...args],
    {
      env: environment(scenario, extraEnv),
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe"
    }
  );
  const timer = setTimeout(() => child.kill(), 30_000);
  const code = await child.exited;
  clearTimeout(timer);
  return {
    code,
    stdout: await new Response(child.stdout).text(),
    stderr: await new Response(child.stderr).text()
  };
}

function install(scenario: Scenario, extraEnv: Record<string, string> = {}, version = "1.0.2"): Promise<RunResult> {
  return runScript(
    ACTIVATE,
    ["-PayloadDir", scenario.payload, "-LogDir", scenario.logs, "-AppVersion", version],
    scenario,
    extraEnv
  );
}

function uninstall(scenario: Scenario, extraEnv: Record<string, string> = {}, full = false): Promise<RunResult> {
  const args = ["-LogDir", scenario.logs];
  if (full) args.push("-Full");
  return runScript(RESTORE, args, scenario, extraEnv);
}

function iniValue(text: string, section: string, key: string): string {
  let current = "";
  for (const line of text.split(/\r?\n/)) {
    const header = /^\s*\[([^\]]+)\]/.exec(line);
    if (header) {
      current = header[1]!;
      continue;
    }
    if (current !== section) continue;
    const value = new RegExp(`^\\s*${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*=\\s*(.*)$`).exec(line);
    if (value) return value[1]!.trim();
  }
  return "";
}

function arrayValue(text: string, key: string): string[] {
  return iniValue(text, "AdditionalOptions", key)
    .split("|")
    .map((item) => item.trim())
    .filter(Boolean);
}

function readJson(text: string): unknown {
  return JSON.parse(text.replace(/^\uFEFF/, ""));
}

async function configText(scenario: Scenario): Promise<string> {
  return readFile(join(scenario.spicetify, "config-xpui.ini"), "utf8");
}

function exists(scenario: Scenario, relative: string): boolean {
  return existsSync(join(scenario.spicetify, relative));
}

async function readMockLog(scenario: Scenario): Promise<string> {
  if (!existsSync(scenario.mockLog)) return "";
  return readFile(scenario.mockLog, "utf8");
}

beforeAll(async () => {
  pwsh = findPowerShell();
  testRoot = await mkdtemp(join(tmpdir(), "spiceforge-installer-"));
}, { timeout: 120_000 });

afterAll(async () => {
  if (testRoot) await rm(testRoot, { recursive: true, force: true });
}, { timeout: 60_000 });

describe("transactional Spicetify installation", () => {
  test("clean install writes [AdditionalOptions], preserves existing entries and applies", async () => {
    const scenario = await setup("clean");
    const result = await install(scenario);
    if (result.code !== 0) { console.log("STDOUT:\n" + result.stdout + "\nSTDERR:\n" + result.stderr); }
    expect(result.code).toBe(0);
    const config = await configText(scenario);
    expect(arrayValue(config, "custom_apps")).toEqual(["marketplace", "other-app", "spiceforge"]);
    expect(arrayValue(config, "extensions")).toEqual(["other.js", "spiceforge.js"]);
    expect(iniValue(config, "Setting", "custom_apps")).toBe("");
    expect(iniValue(config, "Setting", "extensions")).toBe("");
    expect(exists(scenario, INSTALLED_APP)).toBe(true);
    expect(exists(scenario, INSTALLED_EXTENSION)).toBe(true);
    expect(exists(scenario, join("Themes", "spiceforge-alpha", "user.css"))).toBe(true);
    expect(exists(scenario, join("Themes", "spiceforge-beta", "user.css"))).toBe(true);
    expect(exists(scenario, "spiceforge-ownership.json")).toBe(true);
    expect(exists(scenario, "spiceforge-original.ini")).toBe(true);
    expect(exists(scenario, "spiceforge-transaction")).toBe(false);
    const log = await readMockLog(scenario);
    expect(log).toContain("config custom_apps spiceforge");
    expect(log).toContain("config extensions spiceforge.js");
    expect(log).toContain("apply");
  }, 30_000);

  test("installs over an existing Marketplace copy without duplicating config entries", async () => {
    const scenario = await setup("marketplace", {
      marketplace: true,
      config: BASE_CONFIG.replace("custom_apps = marketplace|other-app", "custom_apps = marketplace|other-app|spiceforge")
    });
    const result = await install(scenario);
    if (result.code !== 0) { console.log("STDOUT:\n" + result.stdout + "\nSTDERR:\n" + result.stderr); }
    expect(result.code).toBe(0);
    const config = await configText(scenario);
    expect(arrayValue(config, "custom_apps").filter((item) => item === "spiceforge")).toHaveLength(1);
    expect(exists(scenario, join("CustomApps", "spiceforge", "marketplace.txt"))).toBe(false);
    expect(exists(scenario, INSTALLED_APP)).toBe(true);
    const log = await readMockLog(scenario);
    expect(log).not.toContain("config custom_apps spiceforge");
  }, 30_000);

  test("leaves a pre-existing user theme in place and still installs the app", async () => {
    const scenario = await setup("existing-theme");
    await mkdir(join(scenario.spicetify, "Themes", "spiceforge-alpha"), { recursive: true });
    await writeFile(join(scenario.spicetify, "Themes", "spiceforge-alpha", "user.css"), "/* user edit */\n");
    const result = await install(scenario);
    if (result.code !== 0) { console.log("STDOUT:\n" + result.stdout + "\nSTDERR:\n" + result.stderr); }
    expect(result.code).toBe(0);
    expect(result.stdout).toContain("Leaving existing theme folder 'spiceforge-alpha'");
    expect(await readFile(join(scenario.spicetify, "Themes", "spiceforge-alpha", "user.css"), "utf8")).toBe(
      "/* user edit */\n"
    );
    expect(exists(scenario, join("Themes", "spiceforge-beta", "user.css"))).toBe(true);
    const manifest = readJson(
      await readFile(join(scenario.spicetify, "spiceforge-ownership.json"), "utf8")
    ) as { themes: Record<string, unknown> };
    expect(manifest.themes["spiceforge-alpha"]).toBeUndefined();
    expect(manifest.themes["spiceforge-beta"]).toBeDefined();
  }, 30_000);

  test("repeated installation is idempotent and upgrades an owned theme", async () => {
    const scenario = await setup("upgrade");
    expect((await install(scenario, {}, "1.0.1")).code).toBe(0);
    await writeFile(join(scenario.payload, "Themes", "spiceforge-alpha", "user.css"), "/* upgraded */\n");
    const result = await install(scenario, {}, "1.0.2");
    if (result.code !== 0) { console.log("STDOUT:\n" + result.stdout + "\nSTDERR:\n" + result.stderr); }
    expect(result.code).toBe(0);
    const config = await configText(scenario);
    expect(arrayValue(config, "custom_apps").filter((item) => item === "spiceforge")).toHaveLength(1);
    expect(arrayValue(config, "extensions").filter((item) => item === "spiceforge.js")).toHaveLength(1);
    expect(await readFile(join(scenario.spicetify, "Themes", "spiceforge-alpha", "user.css"), "utf8")).toBe(
      "/* upgraded */\n"
    );
    const ownership = readJson(
      await readFile(join(scenario.spicetify, "spiceforge-ownership.json"), "utf8")
    ) as { version: string };
    expect(ownership.version).toBe("1.0.2");
  }, 30_000);

  test("legacy [Setting] array entries are migrated without losing other entries", async () => {
    const scenario = await setup("legacy-ini", {
      config: ["[Setting]", "current_theme = base", "custom_apps = legacy-app", "extensions = legacy.js", ""].join("\r\n")
    });
    const result = await install(scenario);
    if (result.code !== 0) { console.log("STDOUT:\n" + result.stdout + "\nSTDERR:\n" + result.stderr); }
    expect(result.code).toBe(0);
    const config = await configText(scenario);
    expect(arrayValue(config, "custom_apps")).toEqual(["legacy-app", "spiceforge"]);
    expect(arrayValue(config, "extensions")).toEqual(["legacy.js", "spiceforge.js"]);
    expect(iniValue(config, "Setting", "custom_apps")).toBe("");
    expect(iniValue(config, "Setting", "extensions")).toBe("");
  }, 30_000);

  test("falls back to direct config writing when the CLI refuses a config command", async () => {
    const scenario = await setup("cli-noop");
    const result = await install(scenario, { SPICEFORGE_MOCK_CONFIG_NOOP: "1" });
    if (result.code !== 0) { console.log("STDOUT:\n" + result.stdout + "\nSTDERR:\n" + result.stderr); }
    expect(result.code).toBe(0);
    const config = await configText(scenario);
    expect(arrayValue(config, "custom_apps")).toContain("spiceforge");
    expect(arrayValue(config, "extensions")).toContain("spiceforge.js");
  }, 30_000);

  test("rejects an unsupported Spicetify version before changing anything", async () => {
    const scenario = await setup("old-spicetify");
    const before = await configText(scenario);
    const result = await install(scenario, { SPICEFORGE_MOCK_VERSION: "2.20.1" });
    expect(result.code).toBe(1);
    expect(result.stdout).toContain("too old");
    expect(await configText(scenario)).toBe(before);
    expect(exists(scenario, INSTALLED_APP)).toBe(false);
    expect(exists(scenario, "spiceforge-transaction")).toBe(false);
  }, 30_000);

  test("failed apply rolls config and files back to the previous state", async () => {
    const scenario = await setup("failed-apply");
    const before = await configText(scenario);
    const result = await install(scenario, { SPICEFORGE_MOCK_APPLY_FAIL_ONCE: "1" });
    expect(result.code).toBe(1);
    expect(result.stdout).toContain("Rollback complete");
    expect(result.stdout).toContain("Re-applying the restored Spicetify state");
    expect(await configText(scenario)).toBe(before);
    expect(exists(scenario, INSTALLED_APP)).toBe(false);
    expect(exists(scenario, INSTALLED_EXTENSION)).toBe(false);
    expect(exists(scenario, join("Themes", "spiceforge-alpha"))).toBe(false);
    expect(exists(scenario, "spiceforge-ownership.json")).toBe(false);
    expect(exists(scenario, "spiceforge-original.ini")).toBe(false);
    expect(exists(scenario, "spiceforge-transaction")).toBe(false);
    const calls = await readMockLog(scenario);
    expect(calls.match(/^apply /gm)?.length).toBe(2);
  }, 30_000);

  test("an interrupted install is recovered before uninstall runs", async () => {
    const scenario = await setup("interrupted");
    const before = await configText(scenario);
    const child = Bun.spawn(
      [pwsh, "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", ACTIVATE,
        "-PayloadDir", scenario.payload, "-LogDir", scenario.logs, "-AppVersion", "1.0.2"],
      {
        env: environment(scenario, { SPICEFORGE_MOCK_APPLY_SLEEP_MS: "10000" }),
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe"
      }
    );

    const deadline = Date.now() + 10_000;
    while (Date.now() < deadline) {
      if (exists(scenario, "spiceforge-transaction")) {
        const log = await readMockLog(scenario).catch(() => "");
        if (log.includes("apply")) break;
      }
      await Bun.sleep(100);
    }
    expect(exists(scenario, "spiceforge-transaction")).toBe(true);
    child.kill();
    await child.exited;
    expect(exists(scenario, "spiceforge-transaction")).toBe(true);

    const result = await uninstall(scenario);
    if (result.code !== 0) { console.log("STDOUT:\n" + result.stdout + "\nSTDERR:\n" + result.stderr); }
    expect(result.code).toBe(0);
    expect(await configText(scenario)).toBe(before);
    expect(exists(scenario, INSTALLED_APP)).toBe(false);
    expect(exists(scenario, "spiceforge-transaction")).toBe(false);
  }, 40_000);

  test("skips apply while Spotify is running and keeps recovery data until a successful retry", async () => {
    const scenario = await setup("spotify-running");
    const installed = await install(scenario, { SPICEFORGE_SPOTIFY_RUNNING: "1" });
    expect(installed.code).toBe(2);
    expect(installed.stdout).toContain("Spotify is running");
    expect(exists(scenario, INSTALLED_APP)).toBe(true);
    expect(exists(scenario, "spiceforge-ownership.json")).toBe(true);
    expect(exists(scenario, "spiceforge-original.ini")).toBe(true);
    expect(exists(scenario, "spiceforge-transaction")).toBe(false);

    const removed = await uninstall(scenario, { SPICEFORGE_SPOTIFY_RUNNING: "1" });
    expect(removed.code).toBe(2);
    expect(exists(scenario, INSTALLED_APP)).toBe(false);
    expect(exists(scenario, "spiceforge-ownership.json")).toBe(true);
    expect(exists(scenario, "spiceforge-original.ini")).toBe(true);

    const retry = await uninstall(scenario);
    expect(retry.code).toBe(0);
    expect(exists(scenario, "spiceforge-ownership.json")).toBe(false);
    expect(exists(scenario, "spiceforge-original.ini")).toBe(false);
    expect(exists(scenario, "spiceforge-original.json")).toBe(false);
  }, 40_000);

  test("refuses to delete a live app when the transaction snapshot is missing", async () => {
    const scenario = await setup("missing-snapshot");
    await mkdir(join(scenario.spicetify, "spiceforge-transaction"), { recursive: true });
    await mkdir(join(scenario.spicetify, "CustomApps", "spiceforge"), { recursive: true });
    await writeFile(join(scenario.spicetify, "CustomApps", "spiceforge", "index.js"), "// live copy\n");
    const config = await configText(scenario);
    await writeFile(join(scenario.spicetify, "spiceforge-transaction", "config-xpui.ini"), config);
    await writeFile(
      join(scenario.spicetify, "spiceforge-transaction", "state.json"),
      JSON.stringify({
        status: "active",
        settingsDir: scenario.spicetify,
        configPath: join(scenario.spicetify, "config-xpui.ini"),
        appTarget: join(scenario.spicetify, "CustomApps", "spiceforge"),
        extensionTarget: join(scenario.spicetify, "Extensions", "spiceforge.js"),
        themesDir: join(scenario.spicetify, "Themes"),
        ownershipPath: join(scenario.spicetify, "spiceforge-ownership.json"),
        originalConfig: join(scenario.spicetify, "spiceforge-original.ini"),
        originalMarker: join(scenario.spicetify, "spiceforge-original.json"),
        appExisted: true,
        extensionExisted: false,
        ownershipExisted: false,
        originalConfigCreated: false,
        themes: {}
      })
    );

    const result = await uninstall(scenario);
    expect(result.code).toBe(1);
    expect(result.stdout).toContain("missing the previous app snapshot");
    expect(await readFile(join(scenario.spicetify, "CustomApps", "spiceforge", "index.js"), "utf8")).toBe(
      "// live copy\n"
    );
    expect(exists(scenario, "spiceforge-transaction")).toBe(true);
  }, 30_000);
});

describe("surgical and full removal", () => {
  test("default uninstall removes SpiceForge, restores a selected theme and keeps other settings", async () => {
    const scenario = await setup("uninstall");
    expect((await install(scenario)).code).toBe(0);
    const installed = (await configText(scenario)).replace("inject_css = 1", "inject_css = 0");
    await writeFile(
      join(scenario.spicetify, "config-xpui.ini"),
      installed.replace("current_theme = base", "current_theme = spiceforge-alpha"),
      "utf8"
    );

    const result = await uninstall(scenario);
    if (result.code !== 0) { console.log("STDOUT:\n" + result.stdout + "\nSTDERR:\n" + result.stderr); }
    expect(result.code).toBe(0);
    const config = await configText(scenario);
    expect(arrayValue(config, "custom_apps")).toEqual(["marketplace", "other-app"]);
    expect(arrayValue(config, "extensions")).toEqual(["other.js"]);
    expect(iniValue(config, "Setting", "current_theme")).toBe("base");
    expect(iniValue(config, "Setting", "inject_css")).toBe("0");
    expect(exists(scenario, INSTALLED_APP)).toBe(false);
    expect(exists(scenario, INSTALLED_EXTENSION)).toBe(false);
    expect(exists(scenario, join("Themes", "spiceforge-alpha"))).toBe(false);
    expect(exists(scenario, "spiceforge-ownership.json")).toBe(false);
    expect(exists(scenario, "spiceforge-original.ini")).toBe(false);
    expect(exists(scenario, "spiceforge-original.json")).toBe(false);
  }, 30_000);

  test("a modified native theme is never deleted by uninstall", async () => {
    const scenario = await setup("modified-theme");
    expect((await install(scenario)).code).toBe(0);
    await writeFile(join(scenario.spicetify, "Themes", "spiceforge-alpha", "user.css"), "/* edited after install */\n");
    const result = await uninstall(scenario);
    if (result.code !== 0) { console.log("STDOUT:\n" + result.stdout + "\nSTDERR:\n" + result.stderr); }
    expect(result.code).toBe(0);
    expect(result.stdout).toContain("Leaving theme 'spiceforge-alpha'");
    expect(await readFile(join(scenario.spicetify, "Themes", "spiceforge-alpha", "user.css"), "utf8")).toBe(
      "/* edited after install */\n"
    );
    expect(exists(scenario, join("Themes", "spiceforge-beta"))).toBe(false);
  }, 30_000);

  test("ignores a traversal-shaped theme name in the ownership manifest", async () => {
    const scenario = await setup("manifest-traversal");
    expect((await install(scenario)).code).toBe(0);
    const manifestPath = join(scenario.spicetify, "spiceforge-ownership.json");
    const manifest = readJson(await readFile(manifestPath, "utf8")) as {
      themes: Record<string, unknown>;
    };
    manifest.themes["..\\outside"] = { files: {} };
    await writeFile(manifestPath, JSON.stringify(manifest));
    const outside = join(scenario.root, "outside.txt");
    await writeFile(outside, "must survive\n");

    const result = await uninstall(scenario);
    if (result.code !== 0) { console.log("STDOUT:\n" + result.stdout + "\nSTDERR:\n" + result.stderr); }
    expect(result.code).toBe(0);
    expect(result.stdout).toContain("Ignoring an invalid theme entry");
    expect(await readFile(outside, "utf8")).toBe("must survive\n");
  }, 30_000);

  test("failed restore keeps recovery snapshots, and a retry succeeds", async () => {
    const scenario = await setup("restore-retry");
    expect((await install(scenario)).code).toBe(0);
    const failed = await uninstall(scenario, { SPICEFORGE_MOCK_APPLY_FAIL: "1" });
    expect(failed.code).toBe(1);
    expect(exists(scenario, "spiceforge-ownership.json")).toBe(true);
    expect(exists(scenario, "spiceforge-original.ini")).toBe(true);
    expect(exists(scenario, INSTALLED_APP)).toBe(false);

    const retry = await uninstall(scenario);
    expect(retry.code).toBe(0);
    expect(exists(scenario, "spiceforge-ownership.json")).toBe(false);
    expect(exists(scenario, "spiceforge-original.ini")).toBe(false);
    expect(exists(scenario, "spiceforge-original.json")).toBe(false);
  }, 30_000);

  test("full restore returns the original config and removes snapshots after apply", async () => {
    const scenario = await setup("full-restore");
    expect((await install(scenario)).code).toBe(0);
    const changed = (await configText(scenario)).replace("inject_css = 1", "inject_css = 0");
    await writeFile(join(scenario.spicetify, "config-xpui.ini"), changed, "utf8");

    const result = await uninstall(scenario, {}, true);
    if (result.code !== 0) { console.log("STDOUT:\n" + result.stdout + "\nSTDERR:\n" + result.stderr); }
    expect(result.code).toBe(0);
    const config = await configText(scenario);
    expect(arrayValue(config, "custom_apps")).toEqual(["marketplace", "other-app"]);
    expect(arrayValue(config, "extensions")).toEqual(["other.js"]);
    expect(iniValue(config, "Setting", "current_theme")).toBe("base");
    expect(iniValue(config, "Setting", "inject_css")).toBe("1");
    expect(exists(scenario, "spiceforge-original.ini")).toBe(false);
    expect(exists(scenario, "spiceforge-original.json")).toBe(false);
  }, 30_000);
});


describe("v1.0.3 installer regressions", () => {
  async function runCliProbe(scenario: Scenario, body: string, extraEnv: Record<string, string> = {}): Promise<RunResult> {
    const script = join(scenario.root, `probe-${Math.random().toString(36).slice(2)}.ps1`);
    await writeFile(script, `. '${COMMON}'
$ErrorActionPreference = 'Stop'
${body}
`);
    return runScript(script, [], scenario, extraEnv);
  }

  test("an upgrade preserves the theme selected before the first install", async () => {
    const scenario = await setup("upgrade-original-theme", {
      config: BASE_CONFIG.replace("current_theme = base", "current_theme = my-theme")
    });
    await mkdir(join(scenario.spicetify, "Themes", "my-theme"), { recursive: true });
    await writeFile(join(scenario.spicetify, "Themes", "my-theme", "color.ini"), "[Base]\nmain = #abcdef\n");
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

  test("uninstall restores a recorded theme whose name has parentheses", async () => {
    const scenario = await setup("fallback-user-name", {
      config: BASE_CONFIG.replace("current_theme = base", "current_theme = My Theme (Light)")
    });
    await mkdir(join(scenario.spicetify, "Themes", "My Theme (Light)"), { recursive: true });
    await writeFile(join(scenario.spicetify, "Themes", "My Theme (Light)", "color.ini"), "[Base]\nmain = #abcdef\n");
    expect((await install(scenario)).code).toBe(0);
    const selected = (await configText(scenario)).replace("current_theme = My Theme (Light)", "current_theme = spiceforge-alpha");
    await writeFile(join(scenario.spicetify, "config-xpui.ini"), selected, "utf8");

    const removed = await uninstall(scenario);
    const output = removed.stdout + removed.stderr;
    expect(removed.code).toBe(0);
    expect(output).not.toContain("Ignoring invalid recorded pre-install theme");
    expect(iniValue(await configText(scenario), "Setting", "current_theme")).toBe("My Theme (Light)");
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

  test("an upgrade does not carry a stale recorded theme into the new manifest", async () => {
    const scenario = await setup("upgrade-invalid-original", {
      config: BASE_CONFIG.replace("current_theme = base", "current_theme = my-theme")
    });
    await mkdir(join(scenario.spicetify, "Themes", "my-theme"), { recursive: true });
    await writeFile(join(scenario.spicetify, "Themes", "my-theme", "color.ini"), "[Base]\nmain = #abcdef\n");
    expect((await install(scenario, {}, "1.0.1")).code).toBe(0);

    const manifestPath = join(scenario.spicetify, "spiceforge-ownership.json");
    const manifest = readJson(await readFile(manifestPath, "utf8")) as Record<string, unknown>;
    expect(manifest.originalCurrentTheme).toBe("my-theme");
    // Simulate an edited or stale manifest value that resolves outside Themes.
    manifest.originalCurrentTheme = "..\\escape";
    await writeFile(manifestPath, JSON.stringify(manifest), "utf8");
    const selected = (await configText(scenario)).replace("current_theme = my-theme", "current_theme = spiceforge-alpha");
    await writeFile(join(scenario.spicetify, "config-xpui.ini"), selected, "utf8");

    expect((await install(scenario, {}, "1.0.2")).code).toBe(0);
    const upgraded = readJson(await readFile(manifestPath, "utf8")) as { originalCurrentTheme: string };
    // The stale traversal value is dropped, and an owned selected theme must
    // not become the recorded pre-install theme either.
    expect(upgraded.originalCurrentTheme).toBe("base");

    // A manifest written by the previous release could still contain an owned
    // theme. Uninstall must not claim that the existing folder is missing.
    upgraded.originalCurrentTheme = "spiceforge-alpha";
    await writeFile(manifestPath, JSON.stringify(upgraded), "utf8");
    const removed = await uninstall(scenario);
    const output = removed.stdout + removed.stderr;
    expect(removed.code).toBe(0);
    expect(output).not.toContain("was not found");
    expect(output).toContain("belongs to SpiceForge");
    expect(iniValue(await configText(scenario), "Setting", "current_theme")).toBe("base");
  }, 120_000);

  test("the CLI runner drains large stdout and stderr without deadlocking", async () => {
    const scenario = await setup("cli-large-streams");
    const result = await runCliProbe(scenario, `
$result = Invoke-SpiceCli -CliPath $env:SPICEFORGE_SPICETIFY_CLI -Arguments @('--version') -TimeoutSeconds 20
[pscustomobject]@{ ok = $true; exit = $result.ExitCode; length = $result.Text.Length } | ConvertTo-Json -Compress
`, { SPICEFORGE_MOCK_LARGE_STREAMS: "1" });
    if (result.code !== 0) { console.log("STDOUT:\n" + result.stdout + "\nSTDERR:\n" + result.stderr); }
    expect(result.code).toBe(0);
    const probe = readJson(result.stdout) as { ok: boolean; exit: number; length: number };
    expect(probe.ok).toBe(true);
    expect(probe.exit).toBe(0);
    expect(probe.length).toBeGreaterThan(400000);
  }, 30_000);

  test("uninstall ignores a traversal-shaped recorded original theme", async () => {
    const scenario = await setup("fallback-traversal");
    expect((await install(scenario)).code).toBe(0);
    // A candidate that resolves outside Themes and does exist would be picked
    // without the name check, so create it deliberately.
    await mkdir(join(scenario.spicetify, "escape"), { recursive: true });
    await writeFile(join(scenario.spicetify, "escape", "color.ini"), "[Base]\nmain = #000000\n");
    const manifestPath = join(scenario.spicetify, "spiceforge-ownership.json");
    const manifest = readJson(await readFile(manifestPath, "utf8")) as Record<string, unknown>;
    manifest.originalCurrentTheme = "..\\escape";
    await writeFile(manifestPath, JSON.stringify(manifest), "utf8");
    const selected = (await configText(scenario)).replace("current_theme = base", "current_theme = spiceforge-alpha");
    await writeFile(join(scenario.spicetify, "config-xpui.ini"), selected, "utf8");

    const removed = await uninstall(scenario);
    const output = removed.stdout + removed.stderr;
    expect(removed.code).toBe(0);
    expect(output).toContain("Ignoring invalid recorded pre-install theme");
    expect(iniValue(await configText(scenario), "Setting", "current_theme")).toBe("base");
  }, 60_000);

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
    if (result.code !== 0) { console.log("STDOUT:\n" + result.stdout + "\nSTDERR:\n" + result.stderr); }
    expect(result.code).toBe(0);
    const probe = readJson(result.stdout) as { ok: boolean; message: string; elapsedMs: number };
    expect(probe.ok).toBe(false);
    expect(probe.message).toContain("did not finish within 1 seconds");
    expect(probe.elapsedMs).toBeLessThan(8000);
  }, 30_000);

  test("the CLI runner kills the whole process tree on timeout", async () => {
    const scenario = await setup("cli-timeout-tree");
    const pidFile = join(scenario.root, "child.pid");
    const result = await runCliProbe(scenario, `
$start = Get-Date
try {
    Invoke-SpiceCli -CliPath $env:SPICEFORGE_SPICETIFY_CLI -Arguments @('apply') -TimeoutSeconds 15 | Out-Null
    [pscustomobject]@{ ok = $true } | ConvertTo-Json -Compress
} catch {
    [pscustomobject]@{ ok = $false; message = $_.Exception.Message; elapsedMs = [int]((Get-Date) - $start).TotalMilliseconds } | ConvertTo-Json -Compress
}
`, {
      SPICEFORGE_MOCK_APPLY_SLEEP_MS: "30000",
      SPICEFORGE_MOCK_SPAWN_CHILD: "1",
      SPICEFORGE_MOCK_CHILD_PID_FILE: pidFile
    });
    if (result.code !== 0) { console.log("STDOUT:\n" + result.stdout + "\nSTDERR:\n" + result.stderr); }
    expect(result.code).toBe(0);
    const probe = readJson(result.stdout) as { ok: boolean; message?: string; elapsedMs: number };
    expect(probe.ok).toBe(false);
    expect(probe.elapsedMs).toBeLessThan(25000);
    const childPid = Number((await readFile(pidFile, "utf8")).trim());
    expect(childPid).toBeGreaterThan(0);
    let alive = true;
    for (let attempt = 0; attempt < 20; attempt++) {
      try {
        process.kill(childPid, 0);
        await Bun.sleep(100);
      } catch {
        alive = false;
        break;
      }
    }
    expect(alive).toBe(false);
  }, 45_000);
});
