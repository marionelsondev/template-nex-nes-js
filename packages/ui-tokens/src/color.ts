import type { HexColor } from './palette.js';

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** Converts `#RGGBB' into 0–255 channels. */
export function parseHex(hex: string): Rgb {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) throw new RangeError(`Invalid hex color: ${hex}`);
  const [, r, g, b] = match;
  return { r: parseInt(r!, 16), g: parseInt(g!, 16), b: parseInt(b!, 16) };
}

export function toHex({ r, g, b }: Rgb): HexColor {
  const channel = (value: number) =>
    Math.round(Math.min(255, Math.max(0, value)))
      .toString(16)
      .padStart(2, '0');
  return `#${channel(r)}${channel(g)}${channel(b)}`.toUpperCase() as HexColor;
}

/** Relative luminance (WCAG 2.x). */
export function relativeLuminance(hex: string): number {
  const { r, g, b } = parseHex(hex);
  const linear = (channel: number) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** Contrast ratio (WCAG 2.x) from 1 to 21. */
export function contrastRatio(foreground: string, background: string): number {
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Opaque color resulting from `foreground` with 'alpha' opacity over 'background'. */
export function blend(foreground: string, background: string, alpha: number): HexColor {
  const fg = parseHex(foreground);
  const bg = parseHex(background);
  return toHex({
    r: fg.r * alpha + bg.r * (1 - alpha),
    g: fg.g * alpha + bg.g * (1 - alpha),
    b: fg.b * alpha + bg.b * (1 - alpha),
  });
}

/** CSS `rgb(r g b / alpha)` notation for shades and veils derived from a palette color. */
export function withAlpha(hex: string, alpha: number): string {
  const { r, g, b } = parseHex(hex);
  return `rgb(${r} ${g} ${b} / ${alpha})`;
}
