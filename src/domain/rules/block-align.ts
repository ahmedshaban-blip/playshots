import type { Box } from './stage-transform.ts';

/** Where the block goes when it is aligned on the page: the near edge, the middle, the far edge. */
export type AlignWhere = 'start' | 'middle' | 'end';

/**
 * Aligning a text block on the page.
 *
 * The page is the design's own rectangle (1080x1920), and `pad` is the margin the
 * composer keeps at every edge, so "start" is the page's right edge in an Arabic
 * design and the left edge in an English one. The block is placed by its painted
 * box, which is what the user sees move.
 */
export function alignX(box: Box, page: number, pad: number, where: AlignWhere): number {
  const w = box.right - box.left;
  const target = where === 'start' ? page - pad - w : where === 'end' ? pad : (page - w) / 2;
  return Math.round(target - box.left);
}

export function alignY(box: Box, page: number, pad: number, where: AlignWhere): number {
  const h = box.bottom - box.top;
  const target = where === 'start' ? pad : where === 'middle' ? (page - h) / 2 : page - pad - h;
  return Math.round(target - box.top);
}
