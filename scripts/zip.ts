/**
 * Minimal, dependency-free ZIP writer/reader.
 *
 * Release archives only contain a few hundred kilobytes of text, so entries are
 * stored (method 0) instead of deflated: no native module, no compression
 * dependency, and every Windows/macOS unzip tool reads them.
 */
export interface ZipEntry {
  name: string;
  data: Uint8Array;
  modified?: Date;
}

export interface ReadZipEntry {
  name: string;
  data: Uint8Array;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[index] = value >>> 0;
  }
  return table;
})();

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let index = 0; index < data.length; index += 1) {
    crc = CRC_TABLE[(crc ^ data[index]!) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function u16(value: number): Uint8Array {
  const bytes = new Uint8Array(2);
  new DataView(bytes.buffer).setUint16(0, value & 0xffff, true);
  return bytes;
}

function u32(value: number): Uint8Array {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0, value >>> 0, true);
  return bytes;
}

function concat(parts: Uint8Array[], total: number): Uint8Array {
  const output = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }
  return output;
}

function dosDateTime(date: Date): { time: number; date: number } {
  const year = Math.min(2107, Math.max(1980, date.getFullYear()));
  const time =
    ((date.getHours() & 0x1f) << 11) |
    ((date.getMinutes() & 0x3f) << 5) |
    (Math.floor(date.getSeconds() / 2) & 0x1f);
  const day =
    (((year - 1980) & 0x7f) << 9) |
    (((date.getMonth() + 1) & 0x0f) << 5) |
    (date.getDate() & 0x1f);
  return { time, date: day };
}

export function createZip(entries: ZipEntry[]): Uint8Array {
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  const encoder = new TextEncoder();
  let offset = 0;

  for (const entry of entries) {
    if (!entry.name || entry.name.startsWith("/") || entry.name.includes("\\")) {
      throw new Error(`Invalid ZIP entry name: ${entry.name}`);
    }
    if (entry.name.includes("..")) {
      throw new Error(`Refusing unsafe ZIP entry name: ${entry.name}`);
    }
    const name = encoder.encode(entry.name);
    const data = entry.data;
    const checksum = crc32(data);
    const stamp = dosDateTime(entry.modified ?? new Date());
    const flags = 0x0800; // UTF-8 names

    const localHeader = concat(
      [
        u32(0x04034b50),
        u16(20),
        u16(flags),
        u16(0),
        u16(stamp.time),
        u16(stamp.date),
        u32(checksum),
        u32(data.length),
        u32(data.length),
        u16(name.length),
        u16(0)
      ],
      30
    );

    localParts.push(localHeader, name, data);

    const centralHeader = concat(
      [
        u32(0x02014b50),
        u16(20),
        u16(20),
        u16(flags),
        u16(0),
        u16(stamp.time),
        u16(stamp.date),
        u32(checksum),
        u32(data.length),
        u32(data.length),
        u16(name.length),
        u16(0),
        u16(0),
        u16(0),
        u16(0),
        u32(0),
        u32(offset)
      ],
      46
    );
    centralParts.push(centralHeader, name);

    offset += localHeader.length + name.length + data.length;
  }

  const centralSize = centralParts.reduce((total, part) => total + part.length, 0);
  const localSize = localParts.reduce((total, part) => total + part.length, 0);
  const end = concat(
    [
      u32(0x06054b50),
      u16(0),
      u16(0),
      u16(entries.length),
      u16(entries.length),
      u32(centralSize),
      u32(localSize),
      u16(0)
    ],
    22
  );

  return concat([...localParts, ...centralParts, end], localSize + centralSize + end.length);
}

/** Reads a ZIP made by `createZip` (stored entries only). Used by tests. */
export function readZipEntries(data: Uint8Array): ReadZipEntry[] {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let eocd = -1;
  for (let index = data.length - 22; index >= Math.max(0, data.length - 22 - 0xffff); index -= 1) {
    if (view.getUint32(index, true) === 0x06054b50) {
      eocd = index;
      break;
    }
  }
  if (eocd < 0) throw new Error("Not a ZIP file: end-of-central-directory record missing");

  const count = view.getUint16(eocd + 10, true);
  const centralOffset = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder();
  const entries: ReadZipEntry[] = [];
  let cursor = centralOffset;

  for (let index = 0; index < count; index += 1) {
    if (view.getUint32(cursor, true) !== 0x02014b50) {
      throw new Error("Corrupt ZIP central directory");
    }
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const name = decoder.decode(data.subarray(cursor + 46, cursor + 46 + nameLength));

    if (method !== 0) throw new Error(`Unsupported ZIP compression method ${method} for ${name}`);
    if (view.getUint32(localOffset, true) !== 0x04034b50) {
      throw new Error(`Corrupt ZIP local header for ${name}`);
    }
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const start = localOffset + 30 + localNameLength + localExtraLength;
    entries.push({ name, data: data.slice(start, start + compressedSize) });

    cursor += 46 + nameLength + extraLength + commentLength;
  }

  return entries;
}
