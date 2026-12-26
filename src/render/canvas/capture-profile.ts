import { bandColor } from './band-color.ts';
/**
 * One measurement pass over the uploaded capture, so the screen can be composed
 * as [band][capture][band] without guessing. Pure: pixels in, numbers out.
 */
export const INK_DEVIATION = 26;
export const ROW_INK = 0.015;
export const PHOTO_INK = 0.25;
export const PHOTO_MODAL = 0.45;
export const BAR_EDGE_INK = 0.02;
export const BAR_CENTRE_INK = 0.006;
export const BAR_EXTENT = 0.018;
const EDGE_EXCLUDE = 0.04;

export interface CaptureProfile {
  /** height in px of a status-bar-like band at the top, 0 when there is none */
  barPx: number;
  /** capture height / capture width */
  aspect: number;
  /** first row with ink, as a fraction of the capture height */
  contentTop: number;
  /** first row with ink inside the cutout's x-span only */
  contentTopInCutout: number;
  /** last row with ink */
  contentBottom: number;
  bottomFree: number;
  /** the top band is texture, not UI */
  photographic: boolean;
  /** the capture already carries a device status bar */
  ownBar: boolean;
  /** mean luma of the capture's top band, 0..1: the bar ink has to contrast with it */
  bandLuma: number;
  /**
   * The capture's own background colour at its bottom edge, as #rrggbb. The
   * leftover band under a short capture continues this colour; it must not be
   * taken from the edge row alone, because a dark system bar or a transparent
   * row there is not the capture's background.
   */
  bottomColor: string;
}

const EMPTY: CaptureProfile = {
  aspect: 1 / 0.4615,
  contentTop: 1,
  contentTopInCutout: 1,
  contentBottom: 0,
  bottomFree: 1,
  photographic: false,
  ownBar: false,
  bandLuma: 0.5,
  barPx: 0,
  bottomColor: '#04060a',
};

/**
 * The colour the leftover band continues: the capture's own chrome when its
 * bottom edge is edge-to-edge, otherwise its page background. See band-color.ts.
 */
export function bottomBandColor(data: Uint8ClampedArray, w: number, h: number): string {
  return bandColor(data, w, h);
}

/** Works on any grayscale grid: the browser path only supplies the pixels. */
export function profileFromLuma(
  lum: Float32Array,
  w: number,
  h: number,
  cutoutSpan: [number, number],
  bottomColor?: string,
): CaptureProfile {
  if (!w || !h) return EMPTY;
  const x0 = Math.round(w * EDGE_EXCLUDE);
  const x1 = Math.round(w * (1 - EDGE_EXCLUDE));
  const rows = new Float32Array(h);
  const modals: number[] = [];

  for (let y = 0; y < h; y++) {
    let medianSum = 0;
    for (let x = x0; x < x1; x++) medianSum += lum[y * w + x];
    const mean = medianSum / Math.max(1, x1 - x0);
    let ink = 0;
    for (let x = x0; x < x1; x++) if (Math.abs(lum[y * w + x] - mean) > INK_DEVIATION) ink++;
    rows[y] = ink / Math.max(1, x1 - x0);
    modals.push(mean);
  }

  const firstRow = (from: number, to: number, span?: [number, number]): number => {
    const sx0 = span ? Math.round(w * span[0]) : x0;
    const sx1 = span ? Math.round(w * span[1]) : x1;
    for (let y = from; y < to - 1; y++) {
      const a = rowInk(lum, w, y, sx0, sx1);
      const b = rowInk(lum, w, y + 1, sx0, sx1);
      if (a > ROW_INK && b > ROW_INK) return y / h;
    }
    return 1;
  };

  const contentTop = firstRow(0, h);
  let contentBottom = 0;
  for (let y = h - 1; y > 0; y--) {
    if (rows[y] > ROW_INK) {
      contentBottom = (y + 1) / h;
      break;
    }
  }

  const bandRows = Math.max(2, Math.round(h * 0.078));
  let bandInk = 0;
  let bandPixels = 0;
  for (let y = 0; y < bandRows; y++) {
    for (let x = x0; x < x1; x++) {
      if (Math.abs(lum[y * w + x] - modals[y]) > INK_DEVIATION) bandInk++;
      bandPixels++;
    }
  }
  const bandCoverage = bandInk / Math.max(1, bandPixels);
  const bandMean = modals.slice(0, bandRows).reduce((s, v) => s + v, 0) / Math.max(1, bandRows);
  let modalShare = 0;
  for (let y = 0; y < bandRows; y++) {
    let near = 0;
    for (let x = x0; x < x1; x++) if (Math.abs(lum[y * w + x] - bandMean) < 18) near++;
    modalShare += near / Math.max(1, x1 - x0);
  }
  modalShare /= Math.max(1, bandRows);

  const photographic = bandCoverage > PHOTO_INK && modalShare < PHOTO_MODAL;

  // A status bar leaves the middle empty and keeps its ink inside 1.8% of rows.
  const edgeRows = (from: number, to: number): number => {
    let count = 0;
    for (let y = 0; y < bandRows; y++) {
      if (rowInk(lum, w, y, Math.round(w * from), Math.round(w * to)) > BAR_EDGE_INK) count++;
    }
    return count;
  };
  const leftRows = edgeRows(0.04, 0.32);
  const rightRows = edgeRows(0.68, 0.96);
  let centreMax = 0;
  for (let y = 0; y < bandRows; y++) {
    centreMax = Math.max(centreMax, rowInk(lum, w, y, Math.round(w * 0.32), Math.round(w * 0.68)));
  }
  let inkTop = -1;
  let inkBottom = -1;
  for (let y = 0; y < bandRows; y++) {
    if (rows[y] > BAR_EDGE_INK) {
      if (inkTop < 0) inkTop = y;
      inkBottom = y;
    }
  }
  const extent = inkTop < 0 ? 0 : (inkBottom - inkTop + 1) / h;
  const ownBar =
    leftRows >= 2 &&
    rightRows >= 2 &&
    centreMax <= BAR_CENTRE_INK &&
    extent > 0 &&
    extent <= BAR_EXTENT &&
    bandMean / 255 >= 0.5;

  return {
    aspect: h / w,
    contentTop,
    contentTopInCutout: firstRow(0, h, cutoutSpan),
    contentBottom,
    bottomFree: Math.max(0, 1 - contentBottom),
    photographic,
    ownBar,
    bandLuma: bandMean / 255,
    barPx: barBandPx(modals, lum, w, h),
    bottomColor: bottomColor ?? greyOf(modals, h),
  };
}


/**
 * Height of a status-bar-like band at the top: a horizontal strip that is
 * near-uniform across its width and clearly different from the rows under it.
 * Nothing is cropped unless both hold, and the number is exposed to the user so a
 * wrong guess costs one edit rather than a wrong export.
 */
function barBandPx(modals: number[], lum: Float32Array, w: number, h: number): number {
  const maxBand = Math.round(h * 0.12);
  const sample = (y: number) => {
    let lo = 255;
    let hi = 0;
    for (let x = 0; x < w; x += Math.max(1, Math.round(w / 60))) {
      const v = lum[y * w + x];
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    return { lo, hi, mean: modals[y] ?? 0 };
  };
  for (let band = Math.round(h * 0.015); band <= maxBand; band += Math.max(1, Math.round(h * 0.004))) {
    let uniform = true;
    let sum = 0;
    for (let y = 0; y < band; y++) {
      const r = sample(y);
      if (r.hi - r.lo > 26) { uniform = false; break; }
      sum += r.mean;
    }
    if (!uniform) continue;
    const bandMean = sum / band;
    // the rows just under the band have to be clearly different from it
    let below = 0;
    const belowRows = Math.max(2, Math.round(h * 0.01));
    for (let y = band; y < Math.min(h, band + belowRows); y++) below += modals[y] ?? 0;
    below /= belowRows;
    if (Math.abs(below - bandMean) > 8) return band;
  }
  return 0;
}

/** Fallback for callers that only have luma: the bottom band's own grey. */
function greyOf(modals: number[], h: number): string {
  const rows = Math.max(2, Math.round(h * 0.08));
  let sum = 0;
  let n = 0;
  for (let y = Math.max(0, h - rows); y < h; y++) { sum += modals[y] ?? 0; n++; }
  const v = Math.max(0, Math.min(255, Math.round(sum / Math.max(1, n))));
  const hex = v.toString(16).padStart(2, '0');
  return `#${hex}${hex}${hex}`;
}

function rowInk(lum: Float32Array, w: number, y: number, x0: number, x1: number): number {
  let sum = 0;
  for (let x = x0; x < x1; x++) sum += lum[y * w + x];
  const mean = sum / Math.max(1, x1 - x0);
  let ink = 0;
  for (let x = x0; x < x1; x++) if (Math.abs(lum[y * w + x] - mean) > INK_DEVIATION) ink++;
  return ink / Math.max(1, x1 - x0);
}

/**
 * The profile is a pure function of the capture's pixels, and it was being
 * recomputed on every repaint: a 320px downsample, a readback and several passes
 * over every row. The capture cannot change under an HTMLImageElement, so the
 * answer is kept per image and per cutout span.
 */
const profileCache = new WeakMap<HTMLImageElement, Map<string, CaptureProfile>>();

/** Downsample the capture to 320 px wide and profile it. */
export function analyzeCapture(
  img: HTMLImageElement | null,
  cutoutSpan: [number, number],
): CaptureProfile {
  if (!img?.naturalWidth || !img.naturalHeight) return EMPTY;
  const spanKey = `${cutoutSpan[0]},${cutoutSpan[1]}`;
  const cached = profileCache.get(img)?.get(spanKey);
  if (cached) return cached;
  const w = 320;
  const h = Math.max(8, Math.round((img.naturalHeight / img.naturalWidth) * w));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return EMPTY;
  ctx.drawImage(img, 0, 0, w, h);
  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(0, 0, w, h).data;
  } catch {
    return EMPTY;
  }
  const lum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    lum[i] = 0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2];
  }
  const profile = profileFromLuma(lum, w, h, cutoutSpan, bottomBandColor(data, w, h));
  const spans = profileCache.get(img) ?? new Map<string, CaptureProfile>();
  spans.set(spanKey, profile);
  profileCache.set(img, spans);
  return profile;
}
