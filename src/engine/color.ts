export interface Rgb {
  r: number;
  g: number;
  b: number;
}

const HEX3 = /^#?[0-9a-f]{3}$/i;
const HEX6 = /^#?[0-9a-f]{6}$/i;
const HEX8 = /^#?[0-9a-f]{8}$/i;

export function normalizeHex(value: unknown, fallback = "#121212"): string {
  if (typeof value !== "string") return fallback;
  const raw = value.trim();
  if (!HEX3.test(raw) && !HEX6.test(raw) && !HEX8.test(raw)) return fallback;
  let hex = raw.replace(/^#/, "").toLowerCase();
  if (hex.length === 3) {
    hex = hex
      .split("")
      .map((char) => char + char)
      .join("");
  }
  if (hex.length === 8) hex = hex.slice(0, 6);
  return `#${hex}`;
}

export function isValidHex(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const raw = value.trim();
  return HEX3.test(raw) || HEX6.test(raw) || HEX8.test(raw);
}

export function hexToRgb(hex: string): Rgb {
  const normalized = normalizeHex(hex).slice(1);
  return {
    r: Number.parseInt(normalized.slice(0, 2), 16),
    g: Number.parseInt(normalized.slice(2, 4), 16),
    b: Number.parseInt(normalized.slice(4, 6), 16)
  };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${[r, g, b]
    .map((n) => clamp(n).toString(16).padStart(2, "0"))
    .join("")}`;
}

export function rgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(3))})`;
}

export function rgbTriplet(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  return `${r}, ${g}, ${b}`;
}

export function mix(a: string, b: string, weight: number): string {
  const first = hexToRgb(a);
  const second = hexToRgb(b);
  const w = Math.max(0, Math.min(1, weight));
  return rgbToHex({
    r: first.r + (second.r - first.r) * w,
    g: first.g + (second.g - first.g) * w,
    b: first.b + (second.b - first.b) * w
  });
}

export function lighten(hex: string, amount: number): string {
  return mix(hex, "#ffffff", amount);
}

export function darken(hex: string, amount: number): string {
  return mix(hex, "#000000", amount);
}

export function luminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const channel = (value: number) => {
    const normalized = value / 255;
    return normalized <= 0.03928
      ? normalized / 12.92
      : Math.pow((normalized + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const light = Math.max(la, lb);
  const dark = Math.min(la, lb);
  return (light + 0.05) / (dark + 0.05);
}

export function readableInk(background: string): "#000000" | "#ffffff" {
  return contrastRatio(background, "#000000") >= contrastRatio(background, "#ffffff")
    ? "#000000"
    : "#ffffff";
}

export function isDarkColor(hex: string): boolean {
  return luminance(hex) < 0.28;
}
