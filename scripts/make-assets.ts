/**
 * Procedural brand assets: PNG, ICO and BMP.
 *
 * The project intentionally ships no binary art in source. Every asset is
 * generated deterministically by this script, which keeps the repository
 * text-only and makes the mark easy to tweak:
 *
 *   bun run assets          # create only what is missing
 *   bun run assets --force  # regenerate everything
 */
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { crc32 } from "./zip.ts";

type Color = [number, number, number];
type Point = [number, number];

const ROOT = join(import.meta.dir, "..");
const ASSET_DIR = join(ROOT, "assets");

const INK: Color = [8, 10, 13];
const INK_MID: Color = [23, 29, 36];
const EMERALD: Color = [30, 215, 96];
const MINT: Color = [110, 231, 168];
const DEEP_GREEN: Color = [10, 122, 57];
const WHITE: Color = [246, 249, 247];

function clamp(value: number, min = 0, max = 255): number {
  return Math.max(min, Math.min(max, value));
}

function mix(a: Color, b: Color, t: number): Color {
  const n = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * n, a[1] + (b[1] - a[1]) * n, a[2] + (b[2] - a[2]) * n];
}

class Surface {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;

  constructor(width: number, height: number, fill?: Color) {
    this.width = width;
    this.height = height;
    this.data = new Uint8Array(width * height * 4);
    if (fill) {
      for (let index = 0; index < width * height; index += 1) {
        this.data[index * 4] = fill[0];
        this.data[index * 4 + 1] = fill[1];
        this.data[index * 4 + 2] = fill[2];
        this.data[index * 4 + 3] = 255;
      }
    }
  }

  blend(x: number, y: number, color: Color, alpha: number): void {
    const a = Math.max(0, Math.min(1, alpha));
    if (a <= 0) return;
    const offset = (y * this.width + x) * 4;
    const dstA = this.data[offset + 3]! / 255;
    const outA = a + dstA * (1 - a);
    if (outA <= 0) return;
    for (let channel = 0; channel < 3; channel += 1) {
      const dst = this.data[offset + channel]!;
      this.data[offset + channel] = clamp(
        (color[channel]! * a + dst * dstA * (1 - a)) / outA
      );
    }
    this.data[offset + 3] = clamp(outA * 255);
  }

  paint(
    inside: (x: number, y: number) => boolean,
    colorAt: (x: number, y: number) => Color,
    alpha = 1,
    bbox: { x0: number; y0: number; x1: number; y1: number } = { x0: 0, y0: 0, x1: 1, y1: 1 },
    alphaAt?: (x: number, y: number) => number
  ): void {
    const samples = 4;
    const startX = Math.max(0, Math.floor(bbox.x0 * this.width));
    const endX = Math.min(this.width - 1, Math.ceil(bbox.x1 * this.width));
    const startY = Math.max(0, Math.floor(bbox.y0 * this.height));
    const endY = Math.min(this.height - 1, Math.ceil(bbox.y1 * this.height));

    for (let y = startY; y <= endY; y += 1) {
      for (let x = startX; x <= endX; x += 1) {
        let hits = 0;
        let r = 0;
        let g = 0;
        let b = 0;
        let a = 0;
        for (let sy = 0; sy < samples; sy += 1) {
          const ny = (y + (sy + 0.5) / samples) / this.height;
          for (let sx = 0; sx < samples; sx += 1) {
            const nx = (x + (sx + 0.5) / samples) / this.width;
            if (!inside(nx, ny)) continue;
            const color = colorAt(nx, ny);
            r += color[0];
            g += color[1];
            b += color[2];
            a += alphaAt ? alphaAt(nx, ny) : 1;
            hits += 1;
          }
        }
        if (!hits) continue;
        const coverage = (hits / (samples * samples)) * alpha * (a / hits);
        this.blend(x, y, [r / hits, g / hits, b / hits], coverage);
      }
    }
  }

  /** Nearest-neighbour blit. Only used for icon-sized images, so it is fine. */
  drawImage(source: Surface, dx: number, dy: number, width: number, height: number): void {
    for (let y = 0; y < height; y += 1) {
      const ty = dy + y;
      if (ty < 0 || ty >= this.height) continue;
      const sy = Math.min(source.height - 1, Math.floor((y + 0.5) * (source.height / height)));
      for (let x = 0; x < width; x += 1) {
        const tx = dx + x;
        if (tx < 0 || tx >= this.width) continue;
        const sx = Math.min(source.width - 1, Math.floor((x + 0.5) * (source.width / width)));
        const offset = (sy * source.width + sx) * 4;
        const alpha = source.data[offset + 3]! / 255;
        if (alpha <= 0) continue;
        this.blend(tx, ty, [source.data[offset]!, source.data[offset + 1]!, source.data[offset + 2]!], alpha);
      }
    }
  }

  /** RGB rows, top-down; used by the PNG encoder. */
  rgbRows(): Uint8Array {
    const rows = new Uint8Array(this.height * (1 + this.width * 3));
    let cursor = 0;
    for (let y = 0; y < this.height; y += 1) {
      rows[cursor] = 0; // filter: none
      cursor += 1;
      for (let x = 0; x < this.width; x += 1) {
        const offset = (y * this.width + x) * 4;
        rows[cursor] = this.data[offset]!;
        rows[cursor + 1] = this.data[offset + 1]!;
        rows[cursor + 2] = this.data[offset + 2]!;
        cursor += 3;
      }
    }
    return rows;
  }
}

function roundedRect(x0: number, y0: number, x1: number, y1: number, radius: number) {
  const r = Math.max(0, Math.min(radius, Math.min((x1 - x0) / 2, (y1 - y0) / 2)));
  return (x: number, y: number): boolean => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return false;
    const dx = Math.max(x0 + r - x, 0, x - (x1 - r));
    const dy = Math.max(y0 + r - y, 0, y - (y1 - r));
    return Math.hypot(dx, dy) <= r;
  };
}

function polygon(points: Point[]) {
  return (x: number, y: number): boolean => {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
      const [xi, yi] = points[i]!;
      const [xj, yj] = points[j]!;
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
        inside = !inside;
      }
    }
    return inside;
  };
}

function sparkle(cx: number, cy: number, outer: number, inner: number) {
  return (x: number, y: number): boolean => {
    const dx = x - cx;
    const dy = y - cy;
    const angle = Math.atan2(dy, dx);
    const radius = Math.hypot(dx, dy);
    const lobe = Math.pow(Math.abs(Math.sin(2 * angle)), 3);
    return radius <= inner + (outer - inner) * lobe;
  };
}

const ANVIL: Point[] = [
  [0.15, 0.35],
  [0.85, 0.35],
  [0.89, 0.445],
  [0.65, 0.47],
  [0.61, 0.6],
  [0.68, 0.685],
  [0.73, 0.79],
  [0.27, 0.79],
  [0.32, 0.685],
  [0.39, 0.6],
  [0.35, 0.47],
  [0.11, 0.445]
];

/** Glow, hammer-and-anvil silhouette and sparks, in 0..1 canvas coordinates. */
function drawGlyph(surface: Surface): void {
  const anvil = polygon(ANVIL);

  // Emerald light pooling under the anvil.
  surface.paint(
    (x, y) => Math.hypot(x - 0.5, y - 0.78) < 0.52,
    () => EMERALD,
    0.34,
    { x0: 0, y0: 0.24, x1: 1, y1: 1 },
    (x, y) => Math.pow(Math.max(0, 1 - Math.hypot(x - 0.5, y - 0.78) / 0.52), 2)
  );

  // Drop shadow under the anvil.
  surface.paint(
    (x, y) => anvil(x, y - 0.012),
    () => [0, 0, 0],
    0.45,
    { x0: 0.08, y0: 0.32, x1: 0.92, y1: 0.83 }
  );

  // Anvil body: mint at the face, deep green at the base.
  surface.paint(
    anvil,
    (x, y) => mix(MINT, DEEP_GREEN, Math.max(0, Math.min(1, (y - 0.35) / 0.44))),
    1,
    { x0: 0.09, y0: 0.33, x1: 0.91, y1: 0.81 }
  );

  // Lit top face.
  surface.paint(
    polygon([
      [0.15, 0.35],
      [0.85, 0.35],
      [0.89, 0.405],
      [0.11, 0.405]
    ]),
    (x, y) => mix(WHITE, MINT, Math.min(1, y * 1.4)),
    0.85,
    { x0: 0.09, y0: 0.33, x1: 0.91, y1: 0.42 }
  );

  // Hammer sparks.
  surface.paint(sparkle(0.76, 0.2, 0.095, 0.024), () => WHITE, 1, {
    x0: 0.63,
    y0: 0.07,
    x1: 0.9,
    y1: 0.34
  });
  surface.paint(sparkle(0.62, 0.13, 0.04, 0.01), () => MINT, 0.95, {
    x0: 0.55,
    y0: 0.06,
    x1: 0.69,
    y1: 0.2
  });
  surface.paint((x, y) => Math.hypot(x - 0.86, y - 0.29) < 0.014, () => EMERALD, 1, {
    x0: 0.83,
    y0: 0.26,
    x1: 0.89,
    y1: 0.32
  });
}

function renderIcon(size: number): Surface {
  const surface = new Surface(size, size);
  const margin = size <= 32 ? 0.03 : 0.045;
  const rect = roundedRect(margin, margin, 1 - margin, 1 - margin, 0.22);

  surface.paint(
    rect,
    (x, y) => mix(INK, INK_MID, Math.pow((x + y) / 2, 1.1)),
    1,
    { x0: margin, y0: margin, x1: 1 - margin, y1: 1 - margin }
  );

  // Cool rim light along the top-left edge.
  surface.paint(
    (x, y) =>
      rect(x, y) &&
      !roundedRect(margin + 0.008, margin + 0.008, 1 - margin - 0.008, 1 - margin - 0.008, 0.205)(x, y),
    (x, y) => mix(WHITE, MINT, x),
    size <= 32 ? 0.2 : 0.14,
    { x0: margin, y0: margin, x1: 1 - margin, y1: 1 - margin }
  );

  drawGlyph(surface);
  return surface;
}

/* ------------------------------- encoders ------------------------------- */

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = new TextEncoder().encode(type);
  const payload = new Uint8Array(typeBytes.length + data.length);
  payload.set(typeBytes, 0);
  payload.set(data, typeBytes.length);
  const output = new Uint8Array(12 + data.length);
  const view = new DataView(output.buffer);
  view.setUint32(0, data.length, false);
  output.set(typeBytes, 4);
  output.set(data, 8);
  view.setUint32(8 + data.length, crc32(payload), false);
  return output;
}

function encodePng(surface: Surface): Uint8Array {
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, surface.width, false);
  view.setUint32(4, surface.height, false);
  header[8] = 8; // bit depth
  header[9] = 6; // RGBA
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;

  const chunks = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", new Uint8Array(deflateSync(surface.rgbRows(), { level: 9 }))),
    pngChunk("IEND", new Uint8Array(0))
  ];
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.length;
  }
  return output;
}

function encodeIco(surfaces: Surface[]): Uint8Array {
  const images = surfaces.map((surface) => ({ size: surface.width, png: encodePng(surface) }));
  const header = 6 + images.length * 16;
  const total = header + images.reduce((sum, image) => sum + image.png.length, 0);
  const output = new Uint8Array(total);
  const view = new DataView(output.buffer);
  view.setUint16(0, 0, true);
  view.setUint16(2, 1, true);
  view.setUint16(4, images.length, true);

  let dataOffset = header;
  images.forEach((image, index) => {
    const entry = 6 + index * 16;
    output[entry] = image.size >= 256 ? 0 : image.size;
    output[entry + 1] = image.size >= 256 ? 0 : image.size;
    output[entry + 2] = 0;
    output[entry + 3] = 0;
    view.setUint16(entry + 4, 1, true);
    view.setUint16(entry + 6, 32, true);
    view.setUint32(entry + 8, image.png.length, true);
    view.setUint32(entry + 12, dataOffset, true);
    output.set(image.png, dataOffset);
    dataOffset += image.png.length;
  });

  return output;
}

function encodeBmp(surface: Surface): Uint8Array {
  const rowSize = Math.ceil((surface.width * 3) / 4) * 4;
  const pixelSize = rowSize * surface.height;
  const fileSize = 54 + pixelSize;
  const output = new Uint8Array(fileSize);
  const view = new DataView(output.buffer);

  output[0] = 0x42;
  output[1] = 0x4d;
  view.setUint32(2, fileSize, true);
  view.setUint32(10, 54, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, surface.width, true);
  view.setInt32(22, surface.height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, pixelSize, true);
  view.setInt32(38, 2835, true);
  view.setInt32(42, 2835, true);

  for (let y = 0; y < surface.height; y += 1) {
    const sourceY = surface.height - 1 - y;
    let cursor = 54 + y * rowSize;
    for (let x = 0; x < surface.width; x += 1) {
      const offset = (sourceY * surface.width + x) * 4;
      const alpha = surface.data[offset + 3]! / 255;
      // BMP has no alpha: composite against the icon ink so edges stay dark.
      output[cursor] = clamp(surface.data[offset + 2]! * alpha + INK[2] * (1 - alpha));
      output[cursor + 1] = clamp(surface.data[offset + 1]! * alpha + INK[1] * (1 - alpha));
      output[cursor + 2] = clamp(surface.data[offset]! * alpha + INK[0] * (1 - alpha));
      cursor += 3;
    }
  }
  return output;
}

/* -------------------------------- layouts -------------------------------- */

function wizardBackdrop(width: number, height: number): Surface {
  const surface = new Surface(width, height, INK);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const t = y / height;
      const base = mix(INK, [16, 24, 20], t);
      const diagonal = Math.sin((x + y * 0.7) / 11) * 0.5 + 0.5;
      const stripe = diagonal > 0.965 ? 0.05 : 0;
      const color = mix(base, EMERALD, 0.025 + stripe + Math.max(0, t - 0.7) * 0.12);
      surface.data[offset] = clamp(color[0]);
      surface.data[offset + 1] = clamp(color[1]);
      surface.data[offset + 2] = clamp(color[2]);
      surface.data[offset + 3] = 255;
    }
  }

  const iconSize = Math.round(Math.min(width * 0.78, 168));
  const icon = renderIcon(iconSize);
  surface.drawImage(icon, Math.round((width - iconSize) / 2), Math.round(height * 0.16), iconSize, iconSize);

  // A quiet baseline beneath the mark.
  surface.paint(
    (x, y) => x > 0.22 && x < 0.78 && Math.abs(y - 0.55) < 0.0016,
    () => MINT,
    0.5,
    { x0: 0.2, y0: 0.54, x1: 0.8, y1: 0.56 }
  );
  return surface;
}

/* --------------------------------- output -------------------------------- */

interface Asset {
  file: string;
  bytes: () => Uint8Array;
}

function assets(): Asset[] {
  return [
    { file: "preview.png", bytes: () => encodePng(renderIcon(512)) },
    {
      file: "icon.ico",
      bytes: () => encodeIco([16, 24, 32, 48, 64, 128, 256].map((size) => renderIcon(size)))
    },
    { file: "wizard.bmp", bytes: () => encodeBmp(wizardBackdrop(164, 314)) },
    { file: "wizard-small.bmp", bytes: () => encodeBmp(renderIcon(55)) }
  ];
}

export async function ensureAssets(force = false): Promise<string[]> {
  await mkdir(ASSET_DIR, { recursive: true });
  const written: string[] = [];
  for (const asset of assets()) {
    const path = join(ASSET_DIR, asset.file);
    if (!force && (await Bun.file(path).exists())) continue;
    await Bun.write(path, asset.bytes());
    written.push(asset.file);
  }
  return written;
}

if (import.meta.main) {
  const written = await ensureAssets(process.argv.includes("--force"));
  if (!written.length) {
    console.log("[assets] all brand assets already exist (pass --force to regenerate)");
  } else {
    for (const file of written) console.log(`[assets] wrote assets/${file}`);
  }
}
