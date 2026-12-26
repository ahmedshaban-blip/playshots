import type { Quad } from './homography.ts';

/**
 * The shift between two quads when the second is the first moved by whole
 * pixels: same shape, same fractional position, different integer origin.
 *
 * A whole-pixel move of the destination quad leaves every sample of the warp
 * landing on the same source texel, so a warped layer built for the first quad
 * is the correct layer for the second, drawn at the shifted origin. That is what
 * lets a drag reuse one warp instead of rebuilding it 60 times a second.
 */
export function quadShift(prev: Quad, next: Quad): { dx: number; dy: number } | null {
  const dx = next[0].x - prev[0].x;
  const dy = next[0].y - prev[0].y;
  if (!Number.isInteger(dx) || !Number.isInteger(dy)) return null;
  for (let i = 1; i < 4; i++) {
    if (next[i].x - prev[i].x !== dx || next[i].y - prev[i].y !== dy) return null;
  }
  return { dx, dy };
}
