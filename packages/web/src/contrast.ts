export type ThemeTokens = {
  ink: string;
  paper: string;
  surface: string;
  muted: string;
  error: string;
  focus: string;
  field: string;
  border: string;
  flare: string;
  chip: string;
  citrus?: string;
};

export const LIGHT: ThemeTokens = {
  ink: "#0b1f1c",
  paper: "#f3faf6",
  surface: "#f7fcf9",
  muted: "#2a4741",
  error: "#8f1d10",
  focus: "#0b1f1c",
  field: "#6b8780",
  border: "#5d7a73",
  flare: "#ff6b4a",
  chip: "#eef8f3",
};

export const DARK: ThemeTokens = {
  ink: "#e7f7f0",
  paper: "#10211c",
  surface: "#17342c",
  muted: "#c5e6d8",
  error: "#ffb4a4",
  focus: "#d6ff3f",
  field: "#6f958a",
  border: "#7ea196",
  flare: "#ff7d5e",
  chip: "#1a3a32",
};

export const FESTIVE: ThemeTokens & { citrus: string } = {
  ink: "#f7efe6",
  paper: "#1a1210",
  surface: "#2a1c18",
  muted: "#e4d3c4",
  error: "#ffb4a4",
  focus: "#e8c36a",
  field: "#c4a574",
  border: "#c4a574",
  flare: "#ff7d5e",
  chip: "#3a2420",
  citrus: "#e8c36a",
};

function channel(hex: string, start: number): number {
  const value = parseInt(hex.slice(start, start + 2), 16) / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const h = hex.replace("#", "");
  const r = channel(h, 0);
  const g = channel(h, 2);
  const b = channel(h, 4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = luminance(hexA);
  const l2 = luminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}