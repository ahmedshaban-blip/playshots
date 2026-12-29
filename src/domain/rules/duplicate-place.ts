import type { Box } from './stage-transform.ts';

/**
 * Where a duplicate goes.
 *
 * Canva drops a copy clear of the original, and 24px is not clear: at that distance
 * two headlines overlap and the page reads as a rendering fault. The copy is placed
 * one gap past the original's own height, or past its width when that is the side
 * with room, and it is clamped so it always stays inside the page's margin.
 */
export function duplicatePlace(box: Box, page: { w: number; h: number }, pad: number, gap = 24): { x: number; y: number } {
  const w = box.right - box.left;
  const h = box.bottom - box.top;
  const right = page.w - pad - w;
  const bottom = page.h - pad - h;
  // below the original when the page has the room, beside it when it does not
  if (box.top + h + gap <= bottom) return { x: Math.round(Math.min(Math.max(box.left, pad), right)), y: Math.round(box.top + h + gap) };
  if (box.left + w + gap <= right) return { x: Math.round(box.left + w + gap), y: Math.round(Math.min(Math.max(box.top, pad), bottom)) };
  // no room for a clean break: the largest move that stays on the page
  const dx = Math.max(0, right - box.left);
  const dy = Math.max(0, bottom - box.top);
  return { x: Math.round(Math.min(right, Math.max(pad, box.left + Math.min(dx, Math.max(gap, dy))))), y: Math.round(Math.min(bottom, Math.max(pad, box.top + Math.max(dy, gap)))) };
}
