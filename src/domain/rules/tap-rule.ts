/**
 * When a second tap counts as a double tap.
 *
 * The editor has two modes and one gesture between them: a tap selects a block and
 * keeps it in transform mode, and a second tap in the same place soon after opens its
 * text. Whether the block was already selected has no say in it - a tap on a selected
 * block is still a tap, or the block could never be dragged once it was selected.
 */
export interface Tap {
  at: number;
  x: number;
  y: number;
}

export function isDoubleTap(prev: Tap | null, now: Tap, windowMs: number, slopPx: number): boolean {
  if (!prev) return false;
  if (now.at - prev.at > windowMs) return false;
  return Math.abs(now.x - prev.x) <= slopPx && Math.abs(now.y - prev.y) <= slopPx;
}
