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
 * Reads the icon's pixels and keeps its own colour, not a brighter cousin of it.
 * The first version picked the single most vivid hue bucket and clamped every
 * channel into a bright mid-tone, which turned a deep teal icon into a lighter
 * cyan and dropped the green half of its gradient. This keeps the icon's own
 * lightness and up to two hue families: the dominant one is the primary, the
 * other becomes the accent.
 */
export interface Palette {
  primary: string;
  primarySoft: string;
  pastel: string;
  ink: string;
  muted: string;
  /** the icon's second colour family, when it has one */
  accent?: string;
}

interface Family {
  h: number;
  s: number;
  l: number;
  share: number;
  score: number;
}

function families(data: Uint8ClampedArray): Family[] {
  const buckets = new Map<number, { n: number; h: number; s: number; l: number }>();
  let total = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 180) continue;
    total += 1;
    const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
    // near-white and near-black pixels carry no hue worth keeping
    if (l > 0.95 || l < 0.05) continue;
    const key = Math.round(h * 24) % 24;
    const b = buckets.get(key) ?? { n: 0, h: 0, s: 0, l: 0 };
    b.n += 1;
    b.h += h;
    b.s += s;
    b.l += l;
    buckets.set(key, b);
  }
  const all = [...buckets.values()].map((b) => ({
    h: b.h / b.n,
    s: b.s / b.n,
    l: b.l / b.n,
    share: total ? b.n / total : 0,
    score: 0,
  }));
  for (const f of all) f.score = f.share * (0.35 + Math.min(1, f.s));
  return all.sort((a, b) => b.score - a.score);
}

export function paletteFromPixels(data: Uint8ClampedArray): Palette {
  const fams = families(data);
  const first = fams[0];
  if (!first || first.share < 0.02) {
    return { primary: '#0f4c5c', primarySoft: hsl(0.52, 0.55, 0.42), pastel: hsl(0.52, 0.6, 0.9), ink: INK, muted: MUTED };
  }
  // the icon's own lightness, only pulled in far enough to stay readable
  const l = Math.min(0.46, Math.max(0.18, first.l));
  const s = Math.min(0.88, Math.max(0.34, first.s));
  const h = first.h;
  const second = fams.find((f) => f.share >= 0.06 && Math.abs(f.h - first.h) > 0.03);
  const accent = second
    ? hsl(second.h, Math.min(0.85, Math.max(0.35, second.s)), Math.min(0.5, Math.max(0.22, second.l)))
    : hsl(h, s * 0.9, Math.min(0.58, l + 0.14));
  return {
    primary: hsl(h, s, l),
    primarySoft: hsl(h, s * 0.92, Math.min(0.62, l + 0.17)),
    pastel: hsl(h, Math.min(0.34, s * 0.5), 0.92),
    ink: INK,
    muted: MUTED,
    accent,
  };
}

/** The same colour as a hex string, for showing the user what was picked. */
export function toHex(color: string): string {
  const [r, g, b] = resolveRgb(color);
  return `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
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
  // hsl() is parsed directly: the swatches and the tests must work without a DOM
  const m = color.match(/hsl\(\s*(-?[\d.]+)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%\s*\)/);
  if (m) {
    const h = (((Number(m[1]) / 360) % 1) + 1) % 1;
    const s = Number(m[2]) / 100;
    const l = Number(m[3]) / 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h * 6) % 2) - 1));
    const mm = l - c / 2;
    const rgb = h < 1 / 6 ? [c, x, 0] : h < 2 / 6 ? [x, c, 0] : h < 3 / 6 ? [0, c, x] : h < 4 / 6 ? [0, x, c] : h < 5 / 6 ? [x, 0, c] : [c, 0, x];
    return rgb.map((v) => Math.round((v + mm) * 255)) as [number, number, number];
  }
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
