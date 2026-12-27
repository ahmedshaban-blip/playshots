import type { Box } from './stage-transform.ts';

/** A line the block has lined up with: `x` is a vertical line, `y` a horizontal one. */
export interface Guide {
  axis: 'x' | 'y';
  at: number;
}

export interface SnapArgs {
  /** where the block would sit if nothing pulled on it, in design px */
  box: Box;
  /** the other text blocks, in design px */
  others: Box[];
  size: { w: number; h: number };
  /** the canvas's own margin, which is the line the copy keeps to */
  pad: number;
  /** how close counts as lined up, in design px */
  threshold: number;
}

export interface SnapResult {
  left: number;
  top: number;
  guides: Guide[];
}

const anchors = (a: number, b: number) => [a, (a + b) / 2, b];

/**
 * The lines a dragged block lines up with.
 *
 * Three anchors on each axis - the block's two edges and its centre - are
 * compared with the canvas's margins and centre line and with the edges and
 * centres of the other text blocks. The nearest match inside the threshold wins,
 * and the block moves the rest of the way onto it, so a block dropped near the
 * page's centre lands on it. The threshold is passed in design px so the caller
 * can keep it a constant number of screen pixels at every zoom.
 */
export function snapToGuides(args: SnapArgs): SnapResult {
  const { box, others, size, pad, threshold } = args;
  const xs = [pad, size.w / 2, size.w - pad];
  const ys = [pad, size.h / 2, size.h - pad];
  for (const o of others) {
    xs.push(o.left, (o.left + o.right) / 2, o.right);
    ys.push(o.top, (o.top + o.bottom) / 2, o.bottom);
  }
  const ownX = anchors(box.left, box.right);
  const ownY = anchors(box.top, box.bottom);

  const nearest = (candidates: number[], own: number[]) => {
    let best: { shift: number; at: number } | null = null;
    for (const c of candidates) {
      for (const m of own) {
        const shift = c - m;
        if (Math.abs(shift) > threshold) continue;
        if (!best || Math.abs(shift) < Math.abs(best.shift)) best = { shift, at: c };
      }
    }
    return best;
  };

  const onX = nearest(xs, ownX);
  const onY = nearest(ys, ownY);
  const guides: Guide[] = [];
  if (onX) guides.push({ axis: 'x', at: onX.at });
  if (onY) guides.push({ axis: 'y', at: onY.at });
  return { left: box.left + (onX?.shift ?? 0), top: box.top + (onY?.shift ?? 0), guides };
}
