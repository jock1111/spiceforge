import { darken, isDarkColor, mix } from "./color.ts";
import { DEFAULT_FONT_STACK } from "./typography.ts";
import type {
  BackgroundKind,
  ThemeColors,
  ThemeConfig,
  ThemePreset,
  ThemeStyle
} from "./types.ts";

interface ColorInput {
  main: string;
  text: string;
  button: string;
  mainElevated?: string;
  highlight?: string;
  highlightElevated?: string;
  sidebar?: string;
  player?: string;
  card?: string;
  subtext?: string;
  buttonActive?: string;
  tabActive?: string;
  misc?: string;
  selectedRow?: string;
}

export function baseColors(input: ColorInput): ThemeColors {
  const isLight = !isDarkColor(input.main);
  const surface = input.card ?? mix(input.main, "#ffffff", isLight ? 0.62 : 0.06);
  return {
    text: input.text,
    subtext: input.subtext ?? mix(input.text, input.main, 0.4),
    main: input.main,
    mainElevated: input.mainElevated ?? mix(input.main, "#ffffff", isLight ? 0.4 : 0.05),
    highlight: input.highlight ?? mix(input.main, input.text, 0.08),
    highlightElevated: input.highlightElevated ?? mix(input.main, input.text, 0.13),
    sidebar: input.sidebar ?? darken(input.main, 0.12),
    player: input.player ?? mix(input.main, isLight ? "#ffffff" : "#000000", 0.04),
    card: surface,
    shadow: "#000000",
    selectedRow: input.selectedRow ?? input.button,
    button: input.button,
    buttonActive: input.buttonActive ?? mix(input.button, "#ffffff", 0.16),
    buttonDisabled: mix(input.text, input.main, 0.55),
    tabActive: input.tabActive ?? mix(input.main, input.button, 0.16),
    notification: input.button,
    notificationError: "#e22134",
    misc: input.misc ?? mix(input.text, input.main, 0.45)
  };
}

interface StyleInput {
  fontFamily?: string;
  fontScale?: number;
  radius?: number;
  transparency?: number;
  blur?: number;
  density?: number;
  letterSpacing?: number;
  background?: Partial<ThemeStyle["background"]>;
  artStyle?: ThemeStyle["artStyle"];
  playButton?: ThemeStyle["playButton"];
  sidebar?: Partial<ThemeStyle["sidebar"]>;
}

function baseStyle(input: StyleInput = {}): ThemeStyle {
  return {
    fontFamily: input.fontFamily ?? DEFAULT_FONT_STACK,
    fontScale: input.fontScale ?? 1,
    radius: input.radius ?? 10,
    transparency: input.transparency ?? 0,
    blur: input.blur ?? 0,
    density: input.density ?? 1,
    letterSpacing: input.letterSpacing ?? 0,
    background: {
      kind: (input.background?.kind ?? "solid") as BackgroundKind,
      color: input.background?.color ?? "#121212",
      from: input.background?.from ?? "#121212",
      to: input.background?.to ?? "#1f1f1f",
      angle: input.background?.angle ?? 150,
      imageUrl: input.background?.imageUrl ?? "",
      dim: input.background?.dim ?? 42,
      blur: input.background?.blur ?? 0
    },
    artStyle: input.artStyle ?? "rounded",
    playButton: input.playButton ?? "circle",
    sidebar: {
      style: input.sidebar?.style ?? "default",
      width: input.sidebar?.width ?? 280,
      opacity: input.sidebar?.opacity ?? 100,
      tint: input.sidebar?.tint ?? true
    }
  };
}

export const PRESETS: ThemePreset[] = [
  {
    id: "midnight-forge",
    name: "Midnight Forge",
    tagline: "The signature SpiceForge look",
    description:
      "Graphite surfaces, crisp white type and an emerald forge accent. Subtle enough for every day, polished enough to show off.",
    mood: "dark",
    tags: ["dark", "minimal", "signature", "green"],
    author: "SpiceForge",
    systemPair: "frost",
    colors: baseColors({
      main: "#121316",
      mainElevated: "#181a1f",
      sidebar: "#0b0c0f",
      player: "#0f1013",
      card: "#1a1c21",
      text: "#f5f6f8",
      subtext: "#a6adba",
      button: "#1ed760",
      buttonActive: "#3be57a",
      tabActive: "#25302a"
    }),
    style: baseStyle({
      radius: 12,
      transparency: 12,
      blur: 18,
      background: { kind: "solid", color: "#121316" }
    })
  },
  {
    id: "frost",
    name: "Frost",
    tagline: "Clean daylight, calm blues",
    description:
      "A bright, airy light theme with cool surfaces and a confident azure accent. Easy on the eyes for daytime listening.",
    mood: "light",
    tags: ["light", "minimal", "blue", "clean"],
    author: "SpiceForge",
    systemPair: "midnight-forge",
    colors: baseColors({
      main: "#f4f6f9",
      mainElevated: "#ffffff",
      highlight: "#e7ecf3",
      highlightElevated: "#dfe7f1",
      sidebar: "#e9edf3",
      player: "#ffffff",
      card: "#ffffff",
      text: "#14171c",
      subtext: "#5c6470",
      button: "#0b6cf0",
      buttonActive: "#2d8bff",
      tabActive: "#dbe7f7"
    }),
    style: baseStyle({
      radius: 14,
      transparency: 18,
      blur: 16,
      artStyle: "rounded",
      playButton: "rounded",
      background: { kind: "solid", color: "#f4f6f9" }
    })
  },
  {
    id: "obsidian",
    name: "Obsidian",
    tagline: "True black, zero distractions",
    description:
      "An AMOLED-first theme with inky blacks, crisp edges and no blur. Perfect for OLED displays and late-night sessions.",
    mood: "dark",
    tags: ["dark", "amoled", "minimal", "oled"],
    author: "SpiceForge",
    systemPair: "porcelain",
    colors: baseColors({
      main: "#000000",
      mainElevated: "#0a0a0a",
      highlight: "#141414",
      highlightElevated: "#1c1c1c",
      sidebar: "#000000",
      player: "#050505",
      card: "#101010",
      text: "#f2f2f2",
      subtext: "#8c8c8c",
      button: "#1ed760",
      buttonActive: "#3be57a",
      tabActive: "#1d2b22"
    }),
    style: baseStyle({
      radius: 4,
      transparency: 0,
      blur: 0,
      density: 0.95,
      artStyle: "square",
      playButton: "rounded",
      sidebar: { style: "flat" },
      background: { kind: "solid", color: "#000000" }
    })
  },
  {
    id: "porcelain",
    name: "Porcelain",
    tagline: "Quiet, editorial minimalism",
    description:
      "Warm off-white, ink-black type and a single burnt-orange accent. A restrained, gallery-like Spotify with square artwork.",
    mood: "light",
    tags: ["light", "minimal", "warm", "editorial"],
    author: "SpiceForge",
    systemPair: "obsidian",
    colors: baseColors({
      main: "#f7f5f1",
      mainElevated: "#fffdfa",
      highlight: "#eeeae2",
      highlightElevated: "#e7e1d5",
      sidebar: "#efeae2",
      player: "#fffdf8",
      card: "#fffdfa",
      text: "#1c1a17",
      subtext: "#6d675e",
      button: "#c05621",
      buttonActive: "#da6d2f",
      tabActive: "#f0e2d5"
    }),
    style: baseStyle({
      radius: 2,
      transparency: 0,
      blur: 0,
      density: 0.96,
      artStyle: "square",
      playButton: "rounded",
      sidebar: { style: "flat" },
      background: { kind: "solid", color: "#f7f5f1" }
    })
  },
  {
    id: "aurora-glass",
    name: "Aurora Glass",
    tagline: "Frosted panels, arctic light",
    description:
      "A deep polar gradient, translucent glass surfaces and a mint aurora accent. SpiceForge at its most cinematic.",
    mood: "dark",
    tags: ["dark", "glassmorphism", "gradient", "glow"],
    author: "SpiceForge",
    systemPair: "daylight-glass",
    colors: baseColors({
      main: "#0b1220",
      mainElevated: "#121c2e",
      highlight: "#17243a",
      highlightElevated: "#1d2d47",
      sidebar: "#0a1424",
      player: "#0d1828",
      card: "#162238",
      text: "#f0fbff",
      subtext: "#9bb4c8",
      button: "#6ee7d7",
      buttonActive: "#9af5e9",
      tabActive: "#183b3b"
    }),
    style: baseStyle({
      radius: 20,
      transparency: 46,
      blur: 34,
      artStyle: "rounded",
      playButton: "glow",
      sidebar: { style: "floating", width: 292, opacity: 72 },
      background: {
        kind: "gradient",
        color: "#0b1220",
        from: "#08111f",
        to: "#24113d",
        angle: 145
      }
    })
  },
  {
    id: "daylight-glass",
    name: "Daylight Glass",
    tagline: "Luminous, soft-focus light",
    description:
      "A lavender-washed light theme with frosted white panels and an electric-violet accent. Bright without being harsh.",
    mood: "light",
    tags: ["light", "glassmorphism", "gradient", "violet"],
    author: "SpiceForge",
    systemPair: "aurora-glass",
    colors: baseColors({
      main: "#eef3fb",
      mainElevated: "#ffffff",
      highlight: "#e6edf9",
      highlightElevated: "#dde7f7",
      sidebar: "#e4ecf8",
      player: "#f8fbff",
      card: "#ffffff",
      text: "#101a2c",
      subtext: "#5a6b82",
      button: "#6d5efc",
      buttonActive: "#8f83ff",
      tabActive: "#e3dfff"
    }),
    style: baseStyle({
      radius: 20,
      transparency: 38,
      blur: 24,
      artStyle: "rounded",
      playButton: "glow",
      sidebar: { style: "floating", width: 288, opacity: 82 },
      background: {
        kind: "gradient",
        from: "#eef4ff",
        to: "#fdf1ff",
        angle: 140
      }
    })
  },
  {
    id: "neon-grid",
    name: "Neon Grid",
    tagline: "Cyberpunk after hours",
    description:
      "Near-black chrome, electric cyan controls and a hot-magenta glow. Monospace details and thin edges give it a club-terminal feel.",
    mood: "dark",
    tags: ["dark", "neon", "cyberpunk", "monospace"],
    author: "SpiceForge",
    systemPair: "sakura-neon",
    colors: baseColors({
      main: "#05060a",
      mainElevated: "#0b0e16",
      highlight: "#0d1720",
      highlightElevated: "#122431",
      sidebar: "#040509",
      player: "#080b12",
      card: "#0e131d",
      text: "#e8fbff",
      subtext: "#7d9baa",
      button: "#00e5ff",
      buttonActive: "#ff2fd0",
      tabActive: "#0b2b33"
    }),
    style: baseStyle({
      fontFamily: '"Cascadia Code", "Cascadia Mono", "Consolas", monospace',
      letterSpacing: 0.012,
      radius: 6,
      transparency: 10,
      blur: 10,
      density: 0.98,
      artStyle: "soft",
      playButton: "glow",
      sidebar: { style: "contrast", width: 276 },
      background: { kind: "gradient", from: "#05060a", to: "#0b0316", angle: 160 }
    })
  },
  {
    id: "sakura-neon",
    name: "Sakura Neon",
    tagline: "Soft bloom, electric pink",
    description:
      "A light theme with blush surfaces and an unapologetic hot-pink accent. Rounded glass and playful glow, without the darkness.",
    mood: "light",
    tags: ["light", "neon", "pink", "playful"],
    author: "SpiceForge",
    systemPair: "neon-grid",
    colors: baseColors({
      main: "#fff4fa",
      mainElevated: "#ffffff",
      highlight: "#ffe9f4",
      highlightElevated: "#ffdcec",
      sidebar: "#ffe8f4",
      player: "#fff9fc",
      card: "#ffffff",
      text: "#2a1420",
      subtext: "#7a5568",
      button: "#ff2f8e",
      buttonActive: "#ff5fa8",
      tabActive: "#ffd6e8"
    }),
    style: baseStyle({
      radius: 16,
      transparency: 26,
      blur: 18,
      artStyle: "rounded",
      playButton: "glow",
      sidebar: { style: "default", width: 284, opacity: 88 },
      background: { kind: "gradient", from: "#fff4fa", to: "#ffeaf5", angle: 135 }
    })
  },
  {
    id: "sunset-drive",
    name: "Sunset Drive",
    tagline: "Dusk gradients and amber light",
    description:
      "Plum shadows melt into a burnt-orange horizon. Rounded cards, warm type and a pill play button for a late-night drive feel.",
    mood: "dark",
    tags: ["dark", "gradient", "warm", "sunset"],
    author: "SpiceForge",
    systemPair: "meadow-dawn",
    colors: baseColors({
      main: "#1b0f26",
      mainElevated: "#2a1333",
      highlight: "#351a3d",
      highlightElevated: "#3f2048",
      sidebar: "#170c20",
      player: "#1e0f28",
      card: "#2d1436",
      text: "#fff3e8",
      subtext: "#c9a9b8",
      button: "#ff9f43",
      buttonActive: "#ffbe6b",
      tabActive: "#4a2632"
    }),
    style: baseStyle({
      radius: 18,
      transparency: 24,
      blur: 20,
      density: 1.02,
      artStyle: "soft",
      playButton: "pill",
      sidebar: { style: "default", width: 286 },
      background: { kind: "gradient", from: "#2a0f2f", to: "#ff6a3d", angle: 155 }
    })
  },
  {
    id: "meadow-dawn",
    name: "Meadow Dawn",
    tagline: "Fresh air and morning light",
    description:
      "Sage-tinted paper, quiet green accents and a soft cream gradient. A natural, unhurried light theme for focus.",
    mood: "light",
    tags: ["light", "gradient", "green", "natural"],
    author: "SpiceForge",
    systemPair: "sunset-drive",
    colors: baseColors({
      main: "#f1f6ef",
      mainElevated: "#fbfdf9",
      highlight: "#e7f0e3",
      highlightElevated: "#dce9d7",
      sidebar: "#e6efe2",
      player: "#f9fcf7",
      card: "#fbfdf9",
      text: "#1b2a1d",
      subtext: "#5e6f5f",
      button: "#4f9d69",
      buttonActive: "#67bb82",
      tabActive: "#dcebdd"
    }),
    style: baseStyle({
      radius: 14,
      transparency: 0,
      blur: 0,
      artStyle: "rounded",
      playButton: "circle",
      sidebar: { style: "flat", width: 278 },
      background: { kind: "gradient", from: "#f1f7ef", to: "#fdf6e9", angle: 160 }
    })
  }
];

export const DEFAULT_THEME_ID = "midnight-forge";

export function getPreset(id: string): ThemePreset {
  return PRESETS.find((preset) => preset.id === id) ?? PRESETS[0]!;
}

export function themeFromPreset(preset: ThemePreset): ThemeConfig {
  return {
    presetId: preset.id,
    name: preset.name,
    mood: preset.mood,
    colors: { ...preset.colors },
    style: {
      ...preset.style,
      background: { ...preset.style.background },
      sidebar: { ...preset.style.sidebar }
    },
    updatedAt: 0
  };
}

export function cloneTheme(theme: ThemeConfig): ThemeConfig {
  return {
    ...theme,
    colors: { ...theme.colors },
    style: {
      ...theme.style,
      background: { ...theme.style.background },
      sidebar: { ...theme.style.sidebar }
    }
  };
}
