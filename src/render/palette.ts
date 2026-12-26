export interface Palette {
  primary: string;
  primarySoft: string;
  pastel: string;
  ink: string;
  muted: string;
}

const INK = '#0f172a';
const MUTED = '#64748b';

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rr = r / 255;
  const gg = g / 255;
  const bb = b / 255;
  const max = Math.max(rr, gg, bb);
  const min = Math.min(rr, gg, bb);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rr) h = ((gg - bb) / d + (gg < bb ? 6 : 0)) / 6;
  else if (max === gg) h = ((bb - rr) / d + 2) / 6;
  else h = ((rr - gg) / d + 4) / 6;
  return [h, s, l];
}

export function hsl(h: number, s: number, l: number): string {
  return `hsl(${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;
}

/**
 * Reads the icon's pixels and picks its dominant vivid colour, then derives the
 * pastel and soft variants. Real pixel analysis, not a guess from the model.
 */
export function paletteFromPixels(data: Uint8ClampedArray): Palette {
  const buckets = new Map<number, { n: number; h: number; s: number; l: number; score: number }>();
  for (let i = 0; i < data.length; i += 4 * 3) {
    const a = data[i + 3];
    if (a < 180) continue;
    const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
    if (s < 0.18 || l < 0.12 || l > 0.92) continue;
    const key = Math.round(h * 24);
    const weight = s * (1 - Math.abs(l - 0.5));
    const bucket = buckets.get(key) ?? { n: 0, h: 0, s: 0, l: 0, score: 0 };
    bucket.n += 1;
    bucket.h += h;
    bucket.s += s;
    bucket.l += l;
    bucket.score += weight;
    buckets.set(key, bucket);
  }

  let best: { h: number; s: number; l: number; score: number } | null = null;
  for (const bucket of buckets.values()) {
    const score = bucket.score / Math.sqrt(bucket.n);
    if (!best || score > best.score) {
      best = { h: bucket.h / bucket.n, s: bucket.s / bucket.n, l: bucket.l / bucket.n, score };
    }
  }

  if (!best) {
    return { primary: '#0f4c5c', primarySoft: hsl(0.52, 0.55, 0.42), pastel: hsl(0.52, 0.6, 0.9), ink: INK, muted: MUTED };
  }

  const h = best.h;
  const s = Math.min(0.9, Math.max(0.45, best.s));
  const l = Math.min(0.55, Math.max(0.34, best.l));
  return {
    primary: hsl(h, s, l),
    primarySoft: hsl(h, s * 0.85, Math.min(0.68, l + 0.16)),
    pastel: hsl(h, Math.min(0.55, s * 0.7), 0.92),
    ink: INK,
    muted: MUTED,
  };
}

export function paletteFromImage(img: HTMLImageElement): Palette {
  const size = 48;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return paletteFromPixels(new Uint8ClampedArray(0));
  ctx.drawImage(img, 0, 0, size, size);
  return paletteFromPixels(ctx.getImageData(0, 0, size, size).data);
}

function hexToRgb(color: string): [number, number, number] {
  const s = color.replace('#', '');
  const n = s.length === 3 ? s.split('').map((c) => c + c).join('') : s;
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
}

function mixHex(a: string, b: string, t: number): string {
  const pa = hexToRgb(a);
  const pb = hexToRgb(b);
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `#${c.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('')}`;
}

/** Preset or hand-picked colours expressed as the same palette the icon produces. */
export function paletteFromColors(bg1: string, bg2: string, accent: string, textColor: string): Palette {
  return {
    primary: accent,
    primarySoft: bg2,
    pastel: mixHex(accent, '#ffffff', 0.74),
    ink: textColor,
    muted: mixHex(textColor, bg1, 0.42),
  };
}

/**
 * Where the colours come from is a choice, not a guess: the icon's pixels, the
 * chosen preset, or the four colours typed by hand.
 */
export function paletteFor(
  theme: { paletteSource: string; bg1: string; bg2: string; accent: string; textColor: string },
  icon: HTMLImageElement | null,
): Palette {
  if (theme.paletteSource === 'icon' && icon) return paletteFromImage(icon);
  return paletteFromColors(theme.bg1, theme.bg2, theme.accent, theme.textColor);
}

/** Any CSS colour as RGB: hex, hsl() or a named colour. */
function resolveRgb(color: string): [number, number, number] {
  if (color.trim().startsWith('#')) return hexToRgb(color);
  const probe = document.createElement('canvas').getContext('2d');
  if (probe) {
    probe.fillStyle = '#000000';
    probe.fillStyle = color;
    const resolved = probe.fillStyle as string;
    if (resolved.startsWith('#')) return hexToRgb(resolved);
  }
  return hexToRgb(color);
}

export function luminanceOf(color: string): number {
  const [r, g, b] = resolveRgb(color).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const la = luminanceOf(a);
  const lb = luminanceOf(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export const INK_DARK = '#0f172a';
export const INK_LIGHT = '#f8fafc';

/** Ink that actually reads on the colour behind it, instead of a preset's guess. */
/** Bright brand colours are fills, not text: darken until the ink reads. */
export function accentInk(color: string): string {
  const [r, g, b] = resolveRgb(color);
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (lum <= 0.42) return color;
  const k = 0.42 / Math.max(0.05, lum);
  const c = [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v * k))));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export function readableInk(background: string): string {
  return contrastRatio(INK_DARK, background) >= contrastRatio(INK_LIGHT, background) ? INK_DARK : INK_LIGHT;
}
