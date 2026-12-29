import { inside, type Box } from '../../../domain/rules/stage-transform.ts';
import type { HeadlineLayout } from '../../../render/canvas/headline-layout.ts';
import type { BlockId, TextBlockId } from '../../../domain/rules/text-runs.ts';
import type { BrandLine } from '../../../render/canvas/draw-brand.ts';

export interface CopyRecord {
  brand?: Box;
  headline?: Box;
  /** every text element's painted box, keyed by the block it belongs to */
  blocks?: Partial<Record<BlockId, Box>>;
  /** the app name and the tagline as they were drawn: face, size and anchor */
  lines?: Partial<Record<TextBlockId, BrandLine>>;
  layout?: HeadlineLayout;
  size?: number;
  /** the direction, face and ink the page was drawn with: the fields type in them */
  rtl?: boolean;
  font?: string;
  ink?: string;
  base?: number;
  maxFit?: number;
  floor?: number;
  needsWider?: boolean;
  cannotFit?: boolean;
  /** the copy lost lines to fit the column, so what is drawn is cut */
  clipped?: boolean;
  widenTo?: number;
  column?: { left: number; width: number; share: number; baseWidth: number; maxShare?: number; safeRight: number; pageW?: number; anchor?: number };
  runs?: string[];
  /** the copy block's turn in degrees, and the point it turns about */
  rotate?: number;
  pivot?: { x: number; y: number };
}

/**
 * The block a tap lands on: the smallest painted box under the point. The
 * headline answers on its column and the name and tagline on their ink, so the
 * smaller box is always the more specific answer.
 */
export function blockUnder(
  point: { x: number; y: number },
  candidates: { block: BlockId; box: Box }[],
): BlockId | null {
  const under = candidates.filter((c) => inside(c.box, point.x, point.y));
  if (!under.length) return null;
  under.sort(
    (a, b) =>
      (a.box.right - a.box.left) * (a.box.bottom - a.box.top) -
      (b.box.right - b.box.left) * (b.box.bottom - b.box.top),
  );
  return under[0].block;
}

/** The margin the composer keeps at every edge, in design px, from its own record. */
export function readPagePad(): number {
  const col = readCopy()?.column;
  if (!col) return 0;
  const w = col.pageW ?? 1080;
  return w - (col.safeRight ?? w);
}

export function readCopy(): CopyRecord | null {
  const log = (globalThis as unknown as { __copy?: CopyRecord[] }).__copy;
  if (!Array.isArray(log) || !log.length) return null;
  return log[log.length - 1] ?? null;
}

/**
 * The box a block was painted in. The record is keyed by block id so a new text
 * element needs nothing but its own line in the composer: the frame, the hit test
 * and the field all read the box the pixels came from.
 */
export function readBlockBox(id: BlockId): Box | null {
  const record = readCopy();
  const box = record?.blocks?.[id] ?? (id === 'headline' ? record?.headline : undefined);
  if (!box || !Number.isFinite(box.left) || box.right <= box.left || box.bottom <= box.top) return null;
  return box;
}

/**
 * The composer records the boxes it actually drew (compose.ts writes them to
 * `__copy`). Reading them back is what makes a click land on the text the eye
 * sees, instead of on a second guess at where the text should be.
 */
export function readHeadlineBox(): Box | null {
  return readBlockBox('headline');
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
