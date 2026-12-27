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
  /** the icon's dark field, kept as a deep tone rather than the primary */
  deep?: string;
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
  if (!fams.length) {
    return { primary: '#0f4c5c', primarySoft: hsl(0.52, 0.55, 0.42), pastel: hsl(0.52, 0.6, 0.9), ink: INK, muted: MUTED };
  }
  // What a person calls "the icon's colour" is its vivid colour, not the field
  // behind it: his icon is 19% dark teal and 7% green, and leading with the
  // largest area gave a murky #10404c. The primary is now the most saturated
  // representative family, and the biggest dark family is kept as the deep tone.
  // A brand colour is vivid and mid-toned: a dark field and a white glyph are
  // both far from what the eye calls the icon's colour, so lightness weights the
  // score towards the gradient's own tones while area keeps it representative.
  const weight = (f: { l: number }) => Math.max(0.15, 1 - Math.abs(f.l - 0.4) / 0.4);
  const vivid = [...fams]
    .filter((f) => f.share >= 0.03)
    .sort((a, b) => b.s * weight(b) * (0.55 + Math.min(1, b.share * 5)) - a.s * weight(a) * (0.55 + Math.min(1, a.share * 5)))[0] ?? fams[0];
  const biggest = [...fams].sort((a, b) => b.share - a.share)[0];
  const h = vivid.h;
  const s = Math.min(0.9, Math.max(0.45, vivid.s));
  const l = Math.min(0.52, Math.max(0.3, vivid.l));
  const other = fams.find((f) => f !== vivid && f.share >= 0.05 && Math.abs(f.h - h) > 0.03);
  const deepFam = biggest.l < vivid.l - 0.02 ? biggest : fams.filter((f) => f.l < vivid.l - 0.02).sort((a, b) => b.share - a.share)[0];
  return {
    primary: hsl(h, s, l),
    primarySoft: hsl(h, s * 0.95, Math.min(0.66, l + 0.16)),
    // the background carries the icon's hue instead of sitting near white
    pastel: hsl(h, Math.min(0.42, s * 0.62), 0.9),
    ink: INK,
    muted: MUTED,
    accent: other ? hsl(other.h, Math.min(0.85, Math.max(0.35, other.s)), Math.min(0.52, Math.max(0.26, other.l))) : undefined,
    deep: deepFam ? hsl(deepFam.h, Math.min(0.6, Math.max(0.22, deepFam.s)), Math.min(0.3, Math.max(0.12, deepFam.l))) : undefined,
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

/**
 * The colour the headline is actually painted with.
 *
 * On a plain backdrop the composer swaps the palette's ink for the one that
 * reads against the pastel field; without a background it keeps the palette's
 * own ink. The editing layer has to make the same choice, or the text a finger
 * types over is not the text that was drawn.
 */
export function headlineInk(palette: Palette, hasBackground: boolean): string {
  return hasBackground ? palette.ink : readableInk(palette.pastel);
}
