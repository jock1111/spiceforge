/**
 * Portable release archive.
 *
 * Contains the same folder layout the installer deploys, so it can be
 * extracted into %APPDATA%\spicetify by hand. No compression dependency:
 * entries are stored, see scripts/zip.ts.
 */
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { APP_VERSION } from "../src/shared/meta.ts";
import { buildAll, DIST } from "./build.ts";
import { humanSize, walkFiles } from "./lib.ts";
import { createZip, readZipEntries, type ZipEntry } from "./zip.ts";

const ROOT = join(import.meta.dir, "..");
const RELEASE_DIR = join(ROOT, "release");

export async function packagePortable(): Promise<string> {
  console.log("[package] building payload");
  await buildAll();

  const files = await walkFiles(DIST);
  const entries: ZipEntry[] = [];
  for (const file of files) {
    entries.push({
      name: file.relative,
      data: new Uint8Array(await Bun.file(file.path).arrayBuffer())
    });
  }

  const zip = createZip(entries);
  await mkdir(RELEASE_DIR, { recursive: true });
  const output = join(RELEASE_DIR, `SpiceForge-${APP_VERSION}-portable.zip`);
  await Bun.write(output, zip);

  // Read the archive back so a packaging bug cannot ship silently.
  const verified = readZipEntries(zip);
  if (verified.length !== entries.length) {
    throw new Error(`ZIP verification failed: expected ${entries.length} entries, found ${verified.length}`);
  }

  console.log(
    `[package] ${verified.length} entries, ${humanSize(zip.length)} -> ${output}`
  );
  return output;
}

if (import.meta.main) {
  await packagePortable();
}
