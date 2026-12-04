/** Small filesystem helpers shared by the build, package and installer scripts. */
import { readdir, stat } from "node:fs/promises";
import { join, relative, sep } from "node:path";

export interface WalkFile {
  path: string;
  relative: string;
  size: number;
}

export async function walkFiles(
  root: string,
  directory: string = root,
  output: WalkFile[] = []
): Promise<WalkFile[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const full = join(directory, entry.name);
    if (entry.isDirectory()) {
      await walkFiles(root, full, output);
    } else if (entry.isFile()) {
      const info = await stat(full);
      output.push({
        path: full,
        relative: relative(root, full).split(sep).join("/"),
        size: info.size
      });
    }
  }
  return output;
}

export function humanSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function pathExists(path: string): Promise<boolean> {
  return Bun.file(path).exists();
}
