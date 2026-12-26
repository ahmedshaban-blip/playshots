/**
 * The colour the leftover band under a short capture continues.
 *
 * The band is fit leftover, so it has to read as the app's own surface. Two
 * rules, in order:
 *  1. If the capture's bottom edge is one colour edge-to-edge across its whole
 *     width, that is the app's chrome (a tab bar, a bottom sheet, a dark system
 *     bar) and the band continues it.
 *  2. Otherwise the bottom of the screen is ordinary content — a button, a card,
 *     a row — and continuing it would paint a copy of that element under the
 *     screen. The band takes the capture's own page background instead.
 *
 * Pure: pixels in, #rrggbb out. No canvas, no DOM.
 */

const TRANSPARENT = 8;
/** A colour has to cover this share of the bottom rows to count as edge-to-edge chrome. */
const EDGE_SHARE = 0.9;

function key(r: number, g: number, b: number): number {
  return ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);
}

function toHex(k: number): string {
  const hex = (v: number) => v.toString(16).padStart(2, '0');
  return `#${hex(((k >> 12) & 63) << 2)}${hex(((k >> 6) & 63) << 2)}${hex((k & 63) << 2)}`;
}

function modal(data: Uint8ClampedArray, w: number, y0: number, y1: number, step = 1) {
  const counts = new Map<number, number>();
  let seen = 0;
  for (let y = y0; y < y1; y += step) {
    for (let x = 0; x < w; x += step) {
      const i = (y * w + x) * 4;
      if (data[i + 3] < TRANSPARENT) continue;
      const k = key(data[i], data[i + 1], data[i + 2]);
      counts.set(k, (counts.get(k) ?? 0) + 1);
      seen++;
    }
  }
  let best = -1;
  let bestCount = 0;
  for (const [k, n] of counts) if (n > bestCount) { best = k; bestCount = n; }
  return { best, share: seen ? bestCount / seen : 0 };
}

/** The bottom edge, when one colour runs edge to edge across it: the app's own chrome. */
function edgeBand(data: Uint8ClampedArray, w: number, h: number): string | null {
  const rows = Math.max(2, Math.round(h * 0.006));
  const { best, share } = modal(data, w, Math.max(0, h - rows), h);
  if (best < 0 || share < EDGE_SHARE) return null;
  return toHex(best);
}

/** The capture's page background: its dominant colour over the whole image. */
function pageBackground(data: Uint8ClampedArray, w: number, h: number): string | null {
  const step = Math.max(1, Math.round(Math.sqrt((w * h) / 60000)));
  const { best } = modal(data, w, 0, h, step);
  return best < 0 ? null : toHex(best);
}

export function bandColor(data: Uint8ClampedArray, w: number, h: number): string {
  if (!w || !h) return '#04060a';
  return edgeBand(data, w, h) ?? pageBackground(data, w, h) ?? '#04060a';
}
