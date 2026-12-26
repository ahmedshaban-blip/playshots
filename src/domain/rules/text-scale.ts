/**
 * The headline's size steps.
 *
 * The step is a fraction of the current size, not a fixed number of pixels: the
 * headline is drawn at 1080 design pixels and shown on a phone at about a third
 * of that, so a 1px step moves the glyphs by a third of a screen pixel and reads
 * as "nothing happened". Ten percent per press moves the drawn height by a
 * visible amount at every size.
 */
export const SCALE_MIN = 0.6;
export const SCALE_MAX = 1.6;
export const SCALE_STEP = 0.1;

export function stepScale(scale: number, direction: 1 | -1): number {
  const next = Math.round(scale * (1 + direction * SCALE_STEP) * 100) / 100;
  return Math.min(SCALE_MAX, Math.max(SCALE_MIN, next));
}

/** True when a press in this direction would do nothing, so the button can say so. */
export function atLimit(scale: number, direction: 1 | -1): boolean {
  return stepScale(scale, direction) === Math.round(scale * 100) / 100;
}
