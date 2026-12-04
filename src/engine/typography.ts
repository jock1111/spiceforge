export interface FontPreset {
  id: string;
  label: string;
  stack: string;
  note?: string;
}

export const FONT_PRESETS: FontPreset[] = [
  {
    id: "segoe",
    label: "Segoe UI Variable",
    stack: '"Segoe UI Variable Display", "Segoe UI Variable", "Segoe UI", system-ui, sans-serif',
    note: "Windows 11 native"
  },
  {
    id: "inter",
    label: "Inter",
    stack: '"Inter", "Segoe UI Variable", "Segoe UI", system-ui, sans-serif',
    note: "Used if installed"
  },
  {
    id: "aptos",
    label: "Aptos",
    stack: '"Aptos", "Aptos Display", "Segoe UI", system-ui, sans-serif'
  },
  {
    id: "poppins",
    label: "Poppins",
    stack: '"Poppins", "Segoe UI", system-ui, sans-serif',
    note: "Used if installed"
  },
  {
    id: "montserrat",
    label: "Montserrat",
    stack: '"Montserrat", "Segoe UI", system-ui, sans-serif'
  },
  {
    id: "georgia",
    label: "Georgia",
    stack: '"Georgia", "Times New Roman", serif'
  },
  {
    id: "cascadia",
    label: "Cascadia Code",
    stack: '"Cascadia Code", "Cascadia Mono", "Consolas", monospace'
  },
  {
    id: "system",
    label: "System UI",
    stack: 'system-ui, "Segoe UI", "Helvetica Neue", Arial, sans-serif'
  }
];

export const DEFAULT_FONT_STACK = FONT_PRESETS[0]!.stack;

export function sanitizeFontFamily(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_FONT_STACK;
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  if (!cleaned) return DEFAULT_FONT_STACK;
  if (cleaned.length > 160) return DEFAULT_FONT_STACK;
  // Font stacks only need letters, numbers, spaces, commas, quotes, hyphens and underscores.
  if (!/^[a-zA-Z0-9\s,'"_-]+$/.test(cleaned)) return DEFAULT_FONT_STACK;
  return cleaned;
}
