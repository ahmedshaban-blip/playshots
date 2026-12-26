/**
 * The top band carries two blocks: the brand lockup on the left and the headline
 * on the right. They share one row, so each one needs a column and neither may
 * grow into the other's. Fixed fractions of the canvas cannot do that, because
 * the app name and the caption are both user text.
 */
export interface Column {
  left: number;
  width: number;
}

export interface CopyColumns {
  brand: Column;
  headline: Column;
}

/** share of the canvas the lockup may claim before the headline starts */
export const BRAND_SHARE = 0.3;

export function copyColumns(canvasW: number, padX: number, gutter: number): CopyColumns {
  const brandWidth = Math.round(canvasW * BRAND_SHARE);
  const brand: Column = { left: padX, width: brandWidth };
  const left = padX + brandWidth + gutter;
  return {
    brand,
    headline: { left, width: Math.max(1, canvasW - padX - left) },
  };
}

/**
 * The largest size at or below `size` whose measured width fits `maxWidth`,
 * never below `minSize`. `measure` is the caller's own text measurement, so this
 * stays pure and the browser supplies the font.
 */
export function sizeToFit(
  size: number,
  maxWidth: number,
  minSize: number,
  measure: (size: number) => number,
): number {
  if (measure(size) <= maxWidth) return size;
  let lo = minSize;
  let hi = size;
  if (measure(lo) > maxWidth) return minSize;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    if (measure(mid) <= maxWidth) lo = mid;
    else hi = mid;
  }
  // the returned size must measure inside the width, so step down if rounding
  // pushed it back over
  let best = Math.floor(lo);
  while (best > minSize && measure(best) > maxWidth) best -= 1;
  return best;
}

/** Cuts a string with an ellipsis until it measures inside `maxWidth`. */
export function ellipsize(text: string, maxWidth: number, measure: (text: string) => number): string {
  if (measure(text) <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && measure(`${cut.trimEnd()}…`) > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}
