import { describe, expect, test } from "bun:test";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");

async function read(relativePath: string): Promise<string> {
  return Bun.file(join(ROOT, relativePath)).text();
}

describe("installer definition", () => {
  test("installs per-user with a stable identity", async () => {
    const iss = await read("installer/SpiceForge.iss");
    expect(iss).toContain("PrivilegesRequired=lowest");
    expect(iss).toContain("DefaultDirName={localappdata}\\SpiceForge");
    expect(iss).toContain("OutputBaseFilename=SpiceForge-Setup");
    expect(iss).toContain("AppId={{9C5F2B71-");
    expect(iss).toContain("MinVersion=10.0");
  });

  test("the default installer version tracks package.json", async () => {
    const iss = await read("installer/SpiceForge.iss");
    const pkg = JSON.parse(await read("package.json")) as { version: string };
    const match = /#define MyAppVersion "([^"]+)"/.exec(iss);
    expect(match?.[1]).toBe(pkg.version);
  });

  test("detects both dependencies and asks before continuing", async () => {
    const iss = await read("installer/SpiceForge.iss");
    expect(iss).toContain("SpotifyPath()");
    expect(iss).toContain("SpicetifyPath()");
    expect(iss).toContain("SpicetifyConfigPath()");
    expect(iss).toContain("Continue installing SpiceForge without");
    expect(iss).toContain("spicetify backup apply");
    expect(iss).toContain("Open the official installation guide");
  });

  test("activates and restores through PowerShell", async () => {
    const iss = await read("installer/SpiceForge.iss");
    expect(iss).toContain("activate.ps1");
    expect(iss).toContain("restore.ps1");
    expect(iss).toContain("-PayloadDir");
    expect(iss).toContain("-AppVersion");
    expect(iss).toContain("-Full");
    expect(iss).toContain("logs\\activate.log");
    expect(iss).toContain("logs\\restore.log");
  });

  test("ships the payload, scripts and help files", async () => {
    const iss = await read("installer/SpiceForge.iss");
    expect(iss).toContain("{#PayloadDir}\\*");
    expect(iss).toContain("scripts\\*.ps1");
    expect(iss).toContain("INSTALL.md");
    expect(iss).toContain("CHANGELOG.md");
    expect(iss).toContain("WizardSmallImageFile");
  });

  test("makes surgical uninstall the default button", async () => {
    const iss = await read("installer/SpiceForge.iss");
    expect(iss).toContain("MB_YESNO or MB_DEFBUTTON2");
    expect(iss).toContain("No (recommended)");
  });
});

describe("PowerShell scripts", () => {
  test("activation is transactional and tracks ownership", async () => {
    const activate = await read("installer/scripts/activate.ps1");
    const common = await read("installer/scripts/common.ps1");
    expect(activate).toContain("Backup-SpicetifyConfig");
    expect(activate).toContain("Add-SpicetifyArrayItem");
    expect(activate).toContain("Invoke-SpicetifyApply");
    expect(activate).toContain("spiceforge-ownership.json");
    expect(activate).toContain("spiceforge-transaction");
    expect(activate).toContain("Restore-SpiceForgeTransaction");
    expect(activate).toContain("install.json");
    expect(activate).toContain("spiceforge-original.ini");
    expect(activate).toContain("spiceforge-original.json");
    expect(common).toContain("AdditionalOptions");
    expect(common).toContain("Invoke-SpiceCli");
    expect(common).toContain("Select-Object -Unique");
    expect(common).toContain("ReadAllText");
    expect(common).toContain("UTF8Encoding");
  });

  test("restoration removes owned entries and supports -Full", async () => {
    const restore = await read("installer/scripts/restore.ps1");
    expect(restore).toContain("Remove-SpicetifyArrayItem");
    expect(restore).toContain("-Full");
    expect(restore).toContain("spiceforge-*");
    expect(restore).toContain("Test-ThemeFileHashes");
    expect(restore).toContain("spiceforge-ownership.json");
    expect(restore).toContain("Backup-SpicetifyConfig");
    expect(restore).toContain("spiceforge-original.ini");
    expect(restore).toContain("spiceforge-original.json");
    expect(restore).toContain("spicetify apply");
    expect(restore).toContain("Recovery snapshots");
  });

  test("scripts never elevate or download", async () => {
    for (const file of ["common.ps1", "activate.ps1", "restore.ps1", "detect.ps1"]) {
      const text = await read(`installer/scripts/${file}`);
      expect(text.toLowerCase()).not.toContain("runas");
      expect(text).not.toContain("Start-Process -Verb RunAs");
      expect(text).not.toContain("Invoke-WebRequest");
      expect(text).not.toContain("Invoke-RestMethod");
      expect(text).not.toContain("sudo");
    }
  });

  test("detection reports versions and JSON for support", async () => {
    const detect = await read("installer/scripts/detect.ps1");
    expect(detect).toContain("[switch]$Json");
    expect(detect).toContain("ConvertTo-Json");
    expect(detect).toContain("spiceforge.js");
    expect(detect).toContain("Get-SpotifyVersion");
    expect(detect).toContain("Get-SpicetifyVersion");
  });
});

describe("single React root contract", () => {
  test("the custom app returns an element and never creates a root", async () => {
    const main = await read("src/app/main.tsx");
    const compat = await read("src/app/compat/react.ts");
    expect(main).toContain("React.createElement(DashboardProvider");
    expect(main).toContain("host.render = render");
    expect(main).not.toContain("createRoot");
    expect(main).not.toContain("mountDashboard");
    expect(compat).not.toContain("createRoot");
    expect(compat).not.toContain("ReactDOM");
  });
});

describe("privacy and docs", () => {
  test("README documents the safety boundaries", async () => {
    const readme = await read("README.md");
    expect(readme.toLowerCase()).toContain("telemetry");
    expect(readme.toLowerCase()).toContain("no administrator");
  });

  test("license is MIT", async () => {
    const license = await read("LICENSE");
    expect(license).toContain("MIT License");
    expect(license).toContain("THE SOFTWARE IS PROVIDED");
  });

  test("changelog starts with the current release", async () => {
    const changelog = await read("CHANGELOG.md");
    expect(changelog).toContain("## [1.0.2]");
    expect(changelog).toContain("## [1.0.1]");
    expect(changelog).toContain("## [1.0.0]");
  });

  test("manual uninstall removes only SpiceForge entries", async () => {
    const build = await read("scripts/build.ts");
    expect(build).toContain("spicetify config custom_apps spiceforge-");
    expect(build).toContain("spicetify config extensions spiceforge.js-");
    expect(build).not.toContain('spicetify config custom_apps ""');
    expect(build).not.toContain('spicetify config extensions ""');
  });

  test("privacy text discloses the artwork request", async () => {
    for (const file of [
      "README.md",
      "CHANGELOG.md",
      "src/app/pages/studio.tsx",
      "src/app/pages/about.tsx",
      "src/shared/meta.ts",
      "scripts/build.ts"
    ]) {
      const text = (await read(file)).toLowerCase();
      expect(text).not.toContain("nothing leaves this computer");
      expect(text).not.toContain("never sends data anywhere");
      expect(text).not.toContain("nothing here talks to the network");
      expect(text).not.toContain("no data leaves the machine");
    }
    expect(await read("scripts/build.ts")).toContain("cover art");
  });
});
