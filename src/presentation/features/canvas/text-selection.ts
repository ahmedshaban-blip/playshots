import type { Box } from '../../../domain/rules/stage-transform.ts';

interface CopyLayout {
  headline?: Box;
  brand?: Box;
  size?: number;
}

/**
 * The composer records the boxes it actually drew (compose.ts writes them to
 * `__copy`). Reading them back is what makes a click land on the text the eye
 * sees, instead of on a second guess at where the text should be.
 */
export function readHeadlineBox(): Box | null {
  const log = (globalThis as unknown as { __copy?: CopyLayout[] }).__copy;
  if (!Array.isArray(log) || !log.length) return null;
  const last = log[log.length - 1];
  const box = last?.headline;
  if (!box || !Number.isFinite(box.left) || box.right <= box.left || box.bottom <= box.top) return null;
  return box;
}
