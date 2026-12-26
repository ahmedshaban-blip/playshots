/**
 * The headline's size steps.
 *
 * The buttons move the size the glyphs are actually drawn at, by ten percent of
 * it - not a fixed number of pixels, and not the size that was merely requested.
 * At 1080 design pixels shown on a phone at a third of that, a 1px step moves the
 * glyphs by a third of a screen pixel and reads as "nothing happened".
 */
export const SCALE_MIN = 0.6;
export const SCALE_MAX = 1.6;
export const SCALE_STEP = 0.1;

/** The drawn size a press in this direction asks for. */
export function stepped(size: number, direction: 1 | -1): number {
  return Math.max(1, Math.round(size * (1 + direction * SCALE_STEP)));
}

/**
 * The requested scale that asks for `target` drawn px, given the scale that drew
 * `base` px. Working through the drawn size is what keeps a press honest when the
 * column has already capped the copy: the request then lands where the eye is.
 */
export function scaleForTarget(scale: number, base: number, target: number): number {
  if (!base || !Number.isFinite(base)) return scale;
  const raw = (scale * target) / base;
  return Math.min(SCALE_MAX, Math.max(SCALE_MIN, Math.round(raw * 1000) / 1000));
}
