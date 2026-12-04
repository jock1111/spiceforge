import { describe, expect, test } from "bun:test";
import { createZip, crc32, readZipEntries } from "../scripts/zip.ts";

const encoder = new TextEncoder();

describe("crc32", () => {
  test("matches the standard check value", () => {
    expect(crc32(encoder.encode("123456789"))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array(0))).toBe(0);
  });
});

describe("createZip", () => {
  test("round-trips text and binary entries", () => {
    const binary = new Uint8Array([0, 1, 2, 255, 128, 64]);
    const zip = createZip([
      { name: "CustomApps/spiceforge/index.js", data: encoder.encode("console.log('hi')") },
      { name: "Themes/spiceforge-midnight-forge/color.ini", data: encoder.encode("[Base]\nmain = #121316\n") },
      { name: "screens/naïve-✓.bin", data: binary }
    ]);

    const entries = readZipEntries(zip);
    expect(entries.map((entry) => entry.name)).toEqual([
      "CustomApps/spiceforge/index.js",
      "Themes/spiceforge-midnight-forge/color.ini",
      "screens/naïve-✓.bin"
    ]);
    expect(new TextDecoder().decode(entries[0]!.data)).toBe("console.log('hi')");
    expect(Array.from(entries[2]!.data)).toEqual([0, 1, 2, 255, 128, 64]);
  });

  test("supports an empty archive", () => {
    const zip = createZip([]);
    expect(readZipEntries(zip)).toEqual([]);
  });

  test("rejects unsafe paths", () => {
    expect(() => createZip([{ name: "../escape.txt", data: new Uint8Array(1) }])).toThrow();
    expect(() => createZip([{ name: "/absolute.txt", data: new Uint8Array(1) }])).toThrow();
    expect(() => createZip([{ name: "back\\slash.txt", data: new Uint8Array(1) }])).toThrow();
  });

  test("reader rejects non-zip input", () => {
    expect(() => readZipEntries(encoder.encode("definitely not a zip file"))).toThrow();
  });
});
