/** Shared colours. Ink and violet echo the portfolio palette. */
export const INK = '#1f1636';
export const VIOLET = '#7b5cff';
export const LIME = '#d4f06a';
export const PAPER = '#faf8fe';

type Rgb = [number, number, number];

export function hexToRgb(hex: string): Rgb {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export function rgbToHex([r, g, b]: Rgb) {
  return '#' + [r, g, b].map((part) => Math.round(part).toString(16).padStart(2, '0')).join('');
}

export function mixHex(a: string, b: string, t: number) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return rgbToHex([
    ca[0] + (cb[0] - ca[0]) * t,
    ca[1] + (cb[1] - ca[1]) * t,
    ca[2] + (cb[2] - ca[2]) * t,
  ]);
}

/** Sky tint keyframes across the fair day. */
const SKY: [number, string, string][] = [
  [8, '#ffe8c7', '#bfe7ff'],
  [11, '#9fd8ff', '#d9f1ff'],
  [15, '#8fd0ff', '#d4eeff'],
  [17.5, '#ffb38a', '#ffe1b0'],
  [19, '#8a5cc9', '#ff9e7a'],
  [20, '#2d2459', '#7b5cff'],
];

export function skyAt(hour: number): { top: string; bottom: string } {
  for (let i = 0; i < SKY.length - 1; i++) {
    const [h0, top0, bottom0] = SKY[i];
    const [h1, top1, bottom1] = SKY[i + 1];
    if (hour <= h1) {
      const t = Math.max(0, (hour - h0) / (h1 - h0));
      return { top: mixHex(top0, top1, t), bottom: mixHex(bottom0, bottom1, t) };
    }
  }
  const last = SKY[SKY.length - 1];
  return { top: last[1], bottom: last[2] };
}

/** 0 by day, up to ~0.45 at 20:00. */
export const nightAt = (hour: number) => Math.max(0, Math.min(0.45, (hour - 17.5) * 0.18));

export const BALLOON_COLOURS = ['#c9c4d6', '#ff6fa8', '#ff9f1c', '#ffe45e', '#7bd3ff'];
