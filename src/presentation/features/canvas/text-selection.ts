import type { Box } from '../../../domain/rules/stage-transform.ts';
import type { HeadlineLayout } from '../../../render/canvas/headline-layout.ts';

export interface CopyRecord {
  brand?: Box;
  headline?: Box;
  layout?: HeadlineLayout;
  size?: number;
  base?: number;
  maxFit?: number;
  floor?: number;
  needsWider?: boolean;
  cannotFit?: boolean;
  widenTo?: number;
  column?: { left: number; width: number; share: number; baseWidth: number; maxShare?: number; safeRight: number };
  runs?: string[];
}

export function readCopy(): CopyRecord | null {
  const log = (globalThis as unknown as { __copy?: CopyRecord[] }).__copy;
  if (!Array.isArray(log) || !log.length) return null;
  return log[log.length - 1] ?? null;
}

/**
 * The composer records the boxes it actually drew (compose.ts writes them to
 * `__copy`). Reading them back is what makes a click land on the text the eye
 * sees, instead of on a second guess at where the text should be.
 */
export function readHeadlineBox(): Box | null {
  const box = readCopy()?.headline;
  if (!box || !Number.isFinite(box.left) || box.right <= box.left || box.bottom <= box.top) return null;
  return box;
}

/**
 * The headline as the last paint laid it out: the drawn size, the column's
 * ceiling and floor, and every line with its caption range and character widths.
 * The frame, the field, the caret and the selection all read this one record.
 */
export function readHeadlineLayout(): HeadlineLayout | null {
  const record = readCopy();
  const layout = record?.layout;
  if (!layout || !layout.runs?.length || !Number.isFinite(layout.size) || !layout.size) return null;
  return layout;
}
