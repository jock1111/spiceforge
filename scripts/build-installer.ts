/**
 * Windows installer build.
 *
 * Requires Inno Setup 6 (https://jrsoftware.org/isdl.php). Finds ISCC in the
 * usual per-user and machine-wide locations, builds the payload, then compiles
 * installer/SpiceForge.iss into release/SpiceForge-Setup.exe.
 *
 *   bun run installer           # build payload + installer
 *   bun run installer --skip-build
 */
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { APP_VERSION } from "../src/shared/meta.ts";
import { buildAll, DIST } from "./build.ts";
import { humanSize, pathExists } from "./lib.ts";

const ROOT = join(import.meta.dir, "..");
const INSTALLER_DIR = join(ROOT, "installer");
const RELEASE_DIR = join(ROOT, "release");

function candidateIsccPaths(): string[] {
  const local = process.env.LOCALAPPDATA ?? "";
  const programFiles = process.env.ProgramFiles ?? "C:\\Program Files";
  const programFilesX86 = process.env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)";
  return [
    process.env.ISCC ?? "",
    local ? join(local, "Programs", "Inno Setup 6", "ISCC.exe") : "",
    join(programFilesX86, "Inno Setup 6", "ISCC.exe"),
    join(programFiles, "Inno Setup 6", "ISCC.exe")
  ].filter(Boolean);
}

async function findIscc(): Promise<string> {
  for (const candidate of candidateIsccPaths()) {
    if (await pathExists(candidate)) return candidate;
  }
  throw new Error(
    "Inno Setup 6 was not found. Install it from https://jrsoftware.org/isdl.php, " +
      "or set ISCC to the full path of ISCC.exe."
  );
}

export async function buildInstaller(options: { skipBuild?: boolean } = {}): Promise<string> {
  if (!options.skipBuild) await buildAll();

  const iscc = await findIscc();
  console.log(`[installer] compiler: ${iscc}`);

  for (const required of ["LICENSE", "installer/SpiceForge.iss", "installer/scripts/activate.ps1"]) {
    if (!(await pathExists(join(ROOT, required)))) {
      throw new Error(`Missing ${required}; the installer cannot be compiled.`);
    }
  }

  await mkdir(RELEASE_DIR, { recursive: true });
  const output = join(RELEASE_DIR, "SpiceForge-Setup.exe");

  const args = [
    iscc,
    "/Qp",
    `/DMyAppVersion=${APP_VERSION}`,
    `/DPayloadDir=${DIST}`,
    `/DOutDir=${RELEASE_DIR}`,
    `/DRepoRoot=${ROOT}`,
    "SpiceForge.iss"
  ];
  console.log(`[installer] ${args.slice(1).join(" ")}`);

  const process = Bun.spawn(args, {
    cwd: INSTALLER_DIR,
    stdout: "inherit",
    stderr: "inherit",
    stdin: "ignore"
  });
  const code = await process.exited;
  if (code !== 0) {
    throw new Error(`ISCC failed with exit code ${code}`);
  }
  if (!(await pathExists(output))) {
    throw new Error(`ISCC reported success but ${output} does not exist`);
  }

  const info = await Bun.file(output).stat();
  console.log(`[installer] ${output} (${humanSize(info.size)})`);
  return output;
}

if (import.meta.main) {
  await buildInstaller({ skipBuild: process.argv.includes("--skip-build") });
}
