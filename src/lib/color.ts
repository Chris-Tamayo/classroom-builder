/** Helpers for the "H S% L%" color strings used by CLASS_COLORS (e.g. "220 90% 56%"). */

export function parseHsl(value: string): { h: number; s: number; l: number } | null {
  const m = /^(\d{1,3}) (\d{1,3})% (\d{1,3})%$/.exec(value.trim());
  if (!m) return null;
  return { h: Number(m[1]), s: Number(m[2]) / 100, l: Number(m[3]) / 100 };
}

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}

/** WCAG relative luminance, 0 (black) to 1 (white). */
export function luminance([r, g, b]: [number, number, number]): number {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrastRatio(l1: number, l2: number): number {
  const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Picks white or near-black text, whichever has the higher WCAG contrast on the class color.
 * Class blocks are drawn solid, so the check uses the color itself. The old grid always used white,
 * which fails contrast on light colors such as Peach, Mint and Apricot.
 */
export function textColorOn(colorValue: string): '#ffffff' | '#111827' {
  const hsl = parseHsl(colorValue);
  if (!hsl) return '#ffffff';
  const bg = luminance(hslToRgb(hsl.h, hsl.s, hsl.l));
  return contrastRatio(bg, luminance([255, 255, 255])) >= contrastRatio(bg, luminance([17, 24, 39])) ? '#ffffff' : '#111827';
}
