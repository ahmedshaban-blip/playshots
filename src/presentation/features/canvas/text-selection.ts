import type { Box } from '../../../domain/rules/stage-transform.ts';

interface CopyLayout {
  headline?: Box;
  brand?: Box;
  size?: number;
  base?: number;
  maxFit?: number;
  floor?: number;
  runs?: string[];
}

function lastLayout(): CopyLayout | null {
  const log = (globalThis as unknown as { __copy?: CopyLayout[] }).__copy;
  if (!Array.isArray(log) || !log.length) return null;
  return log[log.length - 1] ?? null;
}

/**
 * The composer records the boxes it actually drew (compose.ts writes them to
 * `__copy`). Reading them back is what makes a click land on the text the eye
 * sees, instead of on a second guess at where the text should be.
 */
export function readHeadlineBox(): Box | null {
  const box = lastLayout()?.headline;
  if (!box || !Number.isFinite(box.left) || box.right <= box.left || box.bottom <= box.top) return null;
  return box;
}

export interface HeadlineLayout {
  box: Box;
  /** the size the glyphs were actually drawn at */
  size: number;
  /** the size asked for before the fit shrank it to fit the column */
  base: number;
  /** the largest size the copy's column allows, whatever was asked for */
  maxFit: number;
  /** the smallest size the fit will go to before it starts cutting the copy */
  floor: number;
  runs: string[];
}

/**
 * The drawn headline as the last paint left it. `size` is the real one: the
 * composer starts from the requested size and steps down until the copy fits its
 * column, so the requested size alone would be a number the eye cannot see.
 */
export function readHeadlineLayout(): HeadlineLayout | null {
  const box = readHeadlineBox();
  const last = lastLayout();
  if (!box || !last || !Number.isFinite(last.size) || !last.size) return null;
  const base = Number.isFinite(last.base) ? (last.base as number) : last.size;
  return {
    box,
    size: last.size,
    base,
    maxFit: Number.isFinite(last.maxFit) ? (last.maxFit as number) : base,
    floor: Number.isFinite(last.floor) ? (last.floor as number) : last.size,
    runs: Array.isArray(last.runs) ? last.runs : [],
  };
}
