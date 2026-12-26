/**
 * The largest headline size that still fits its column.
 *
 * The old fit started at the requested size and stepped down until the copy
 * fitted, so the answer depended on where it started: a request just above the
 * ceiling could land far below it, and a smaller request could land higher. That
 * made the drawn size jump around as the user pressed + and -, and it could grow
 * on a press meant to shrink.
 *
 * Asking for the ceiling itself - the largest size that fits, whatever was
 * requested - makes the drawn size `min(request, ceiling)`, which can only move
 * in the direction of the press.
 */
export function largestFitting(top: number, floor: number, fits: (size: number) => boolean): number {
  if (fits(top)) return top;
  if (!fits(floor)) return floor;
  let lo = floor;
  let hi = top;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}
