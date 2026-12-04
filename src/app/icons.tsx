import React from "./compat/react.ts";
import type { ReactNode } from "react";

const PATHS = {
  palette: (
    <>
      <path d="M12 3a9 9 0 1 0 0 18h1.6a2.1 2.1 0 0 0 .3-4.2 2 2 0 0 1 .3-4h2.9A4.9 4.9 0 0 0 21 8.5C20.9 5.2 16.8 3 12 3Z" />
      <circle cx="7.6" cy="11.4" r="1" />
      <circle cx="10" cy="7.8" r="1" />
      <circle cx="14.4" cy="7.4" r="1" />
      <circle cx="7.4" cy="15.6" r="1" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7h10M18 7h2M4 17h4M12 17h8M4 12h3M11 12h9" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="10" cy="17" r="2" />
      <circle cx="7.5" cy="12" r="2" />
    </>
  ),
  puzzle: (
    <path d="M9 4a2 2 0 1 1 4 0v1h3a1 1 0 0 1 1 1v3h1a2 2 0 1 1 0 4h-1v3a1 1 0 0 1-1 1h-3v-1a2 2 0 1 0-4 0v1H6a1 1 0 0 1-1-1v-3H4a2 2 0 1 1 0-4h1V6a1 1 0 0 1 1-1h3V4Z" />
  ),
  keyboard: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="3" />
      <path d="M7 10h.01M11 10h.01M15 10h.01M17.5 10h.01M7.5 13.5h.01M12 13.5h5" />
    </>
  ),
  bookmark: <path d="M6 4h12a1 1 0 0 1 1 1v15l-7-4.4L5 20V5a1 1 0 0 1 1-1Z" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6M12 7.6h.01" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  check: <path d="m4.5 12.5 5 5L20 7" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  undo: (
    <>
      <path d="M4 9h10a5 5 0 0 1 0 10H8" />
      <path d="m8 5-4 4 4 4" />
    </>
  ),
  download: (
    <>
      <path d="M12 3v11" />
      <path d="m7.5 10 4.5 4.5 4.5-4.5" />
      <path d="M4 19h16" />
    </>
  ),
  upload: (
    <>
      <path d="M12 15V4" />
      <path d="m7.5 8 4.5-4.5L16.5 8" />
      <path d="M4 19h16" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M15 5.5A1.5 1.5 0 0 0 13.5 4H6a2 2 0 0 0-2 2v7.5A1.5 1.5 0 0 0 5.5 15" />
    </>
  ),
  trash: (
    <>
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
      <path d="M10 11v6M14 11v6" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4" />
    </>
  ),
  moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />,
  monitor: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </>
  ),
  chevronDown: <path d="m6 9 6 6 6-6" />,
  chevronRight: <path d="m9 5 7 7-7 7" />,
  chevronLeft: <path d="m15 5-7 7 7 7" />,
  sparkles: (
    <>
      <path d="M12 3.5 13.7 9l5.5 1.7L13.7 12.5 12 18l-1.7-5.5L4.8 10.7 10.3 9 12 3.5Z" />
      <path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" />
    </>
  ),
  external: (
    <>
      <path d="M14 4h6v6" />
      <path d="M20 4 10.5 13.5" />
      <path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" />
    </>
  ),
  github: (
    <path d="M9 19.2c-4.3 1.3-4.3-2.1-6-2.6m12 5.2v-3.6c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 3.1 5.4 3.4 5.4 3.4a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.8c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2v3.6" />
  ),
  shield: (
    <>
      <path d="M12 3 5 6v6c0 4.2 3 7.5 7 9 4-1.5 7-4.8 7-9V6l-7-3Z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  play: <path d="M8 5.5v13l11-6.5-11-6.5Z" />,
  pause: <path d="M9 5v14M15 5v14" />,
  skipBack: (
    <>
      <path d="M19 6v12L9 12l10-6Z" />
      <path d="M5 5v14" />
    </>
  ),
  skipForward: (
    <>
      <path d="M5 6v12l10-6L5 6Z" />
      <path d="M19 5v14" />
    </>
  ),
  shuffle: (
    <>
      <path d="M4 7h3.5L16 17h4" />
      <path d="M4 17h3.5L16 7h4" />
      <path d="m17 4 3 3-3 3M17 14l3 3-3 3" />
    </>
  ),
  repeat: (
    <>
      <path d="M4 9V8a3 3 0 0 1 3-3h13" />
      <path d="m17 2 3 3-3 3" />
      <path d="M20 15v1a3 3 0 0 1-3 3H4" />
      <path d="m7 22-3-3 3-3" />
    </>
  ),
  heart: <path d="M12 20s-7.5-4.6-7.5-9.4A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.5 3C19.5 15.4 12 20 12 20Z" />,
  volume: (
    <>
      <path d="M4 9.5h3L12 5v14L7 14.5H4v-5Z" />
      <path d="M16 9a4 4 0 0 1 0 6" />
      <path d="M18.5 6.5a8 8 0 0 1 0 11" />
    </>
  ),
  home: <path d="m3.5 10.5 8.5-7 8.5 7V19a1.5 1.5 0 0 1-1.5 1.5h-4.5V14h-5v6.5H5A1.5 1.5 0 0 1 3.5 19v-8.5Z" />,
  library: (
    <>
      <path d="M4 4.5v15M9 4.5v15" />
      <path d="m14 5 4.5 14" />
    </>
  ),
  arrowRight: <path d="M4 12h15m-5.5-6 6 6-6 6" />,
  alert: (
    <>
      <path d="M12 3.5 21 20H3l9-16.5Z" />
      <path d="M12 9v5M12 17h.01" />
    </>
  ),
  wand: <path d="m15.5 3.5 5 5L8 21H3v-5L15.5 3.5ZM13 6l5 5" />,
  brush: (
    <>
      <path d="M20.5 3.5a2.1 2.1 0 0 0-3 0L8 13l3 3L20.5 6.5a2.1 2.1 0 0 0 0-3Z" />
      <path d="M8 13c-2.2 0-3.5 1.6-3.5 3.5 0 1.2-.6 2.2-1.5 3 1.6.7 3.3.7 5 0 1.6-.7 2.5-2 2.5-3.5" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3 9 4.5-9 4.5L3 7.5 12 3Z" />
      <path d="m3 12 9 4.5 9-4.5" />
      <path d="m3 16.5 9 4.5 9-4.5" />
    </>
  ),
  eyeOff: (
    <>
      <path d="M3 3l18 18" />
      <path d="M10.6 6.2A9.7 9.7 0 0 1 12 6c5 0 9 6 9 6a17 17 0 0 1-2.4 3.1M6.3 7.8A16.4 16.4 0 0 0 3 12s4 6 9 6a9.4 9.4 0 0 0 4-.9" />
      <path d="M9.9 10a3 3 0 0 0 4.2 4.2" />
    </>
  ),
  panelRight: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M15 4v16" />
    </>
  ),
  image: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="9" cy="9.5" r="1.6" />
      <path d="m4 18 5-5 4 4 3-3 4 4" />
    </>
  ),
  music: (
    <>
      <path d="M9 18V6l11-2v12" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="17.5" cy="16" r="2.5" />
    </>
  ),
  list: <path d="M4 6h16M4 12h16M4 18h10" />,
  zap: <path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" />,
  grid: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 11a8 8 0 0 0-13.7-4.6L3 9" />
      <path d="M3 4v5h5" />
      <path d="M4 13a8 8 0 0 0 13.7 4.6L21 15" />
      <path d="M21 20v-5h-5" />
    </>
  ),
  link: (
    <>
      <path d="M10 13.5a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 0 0-5.7-5.7L11 6.8" />
      <path d="M14 10.5a4 4 0 0 0-5.7 0L5.5 13.3a4 4 0 0 0 5.7 5.7l1.8-1.8" />
    </>
  ),
  fileJson: (
    <>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" />
      <path d="M14 3v5h5" />
      <path d="M10 12c-1 0-1 .6-1 1.5S8.5 15 8 15m0 0c.5 0 1 .6 1 1.5S10 18 11 18M14 12c1 0 1 .6 1 1.5s.5 1.5 1 1.5m0 0c-.5 0-1 .6-1 1.5S14 18 13 18" />
    </>
  ),
  lock: (
    <>
      <rect x="4.5" y="10" width="15" height="10.5" rx="2" />
      <path d="M8 10V7.5a4 4 0 0 1 8 0V10" />
    </>
  ),
  more: (
    <>
      <circle cx="5.5" cy="12" r="1.2" />
      <circle cx="12" cy="12" r="1.2" />
      <circle cx="18.5" cy="12" r="1.2" />
    </>
  ),
  dot: <circle cx="12" cy="12" r="4" />,
  power: (
    <>
      <path d="M12 3v8" />
      <path d="M7 6.4a8 8 0 1 0 10 0" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5.5l3.5 2" />
    </>
  )
} as const;

export type IconName = keyof typeof PATHS;

export const ICON_NAMES = Object.keys(PATHS) as IconName[];

export function isIconName(value: string): value is IconName {
  return (ICON_NAMES as string[]).includes(value);
}

export interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
  strokeWidth?: number;
  filled?: boolean;
  title?: string;
}

export function Icon({ name, size = 18, className, strokeWidth = 1.7, filled, title }: IconProps): ReactNode {
  return React.createElement(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: filled ? "currentColor" : "none",
      stroke: filled ? "none" : "currentColor",
      strokeWidth,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      className,
      role: title ? "img" : undefined,
      "aria-hidden": title ? undefined : true,
      focusable: "false"
    },
    title ? React.createElement("title", null, title) : null,
    PATHS[name]
  );
}
