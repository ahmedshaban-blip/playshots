/**
 * The selection chrome's sizes, in CSS pixels.
 *
 * The frame and the handles sit over the canvas and are not scaled with it: a
 * border has to read as one hairline at 35% zoom and at 300% alike, or a design
 * that is zoomed out disappears under its own selection. Keeping the numbers
 * here is what stops the frame, the handles and their touch targets from
 * drifting apart, and it is the one place a zoom threshold can be changed.
 */

/** The frame's line, in CSS px, at every zoom. */
export const FRAME_PX = 1;

/**
 * A corner mark's diameter, in CSS px, at normal zoom.
 *
 * Measured off Canva at 51% zoom: its corner dot is a white disc about 14px across
 * with a 2px purple ring, centred on the frame's corner. A mark smaller than that
 * is hard to catch on a trackpad and reads as a speck next to Canva's.
 */
export const HANDLE_PX = 14;

/**
 * The same mark when the design is small on screen.
 *
 * It used to shrink to 10px below 60% zoom, back when the frame hugged the ink and
 * a full-size dot sat on the glyphs. Canva's dot does not change size with zoom,
 * and now that the frame is the block's box there are no glyphs under it: the mark
 * keeps its measured size at every zoom.
 */
export const HANDLE_TIGHT_PX = 14;

/** The gap a corner mark keeps from the frame, in CSS px. */
export const MARK_GAP_PX = 2;

/**
 * The ring that keeps a white mark visible on a white headline.
 *
 * Measured off Canva at 1x: its corner dot is a white disc about 14px across with
 * a 1px light-grey ring and a soft shadow, and the purple frame line passes
 * behind it. The ring is grey, not purple - the purple impression comes from the
 * line meeting the dot.
 */
export const HANDLE_RING_PX = 1;

/** Every dot's hit area, in CSS px: six dots on a phone have to be catchable. */
export const DOT_TOUCH_PX = 32;

/** The invisible area a finger has to hit - a mark can be small, a target cannot. */
export const HANDLE_TOUCH_PX = 24;

/**
 * The column-width handle: a thin pill on the edge the column grows towards.
 *
 * Measured off Canva at 1x: about 3px wide and 16px tall, white with a 1px purple
 * edge, so it reads as a light outline on the frame line. Ours was a solid purple
 * 4x19 bar, which at his stage scale reads as a heavy slab.
 */
export const PILL_W_PX = 4;
export const PILL_H_PX = 16;
/** The selection's own handles: a filled dot at each end of the selected word. */
export const SEL_DOT_PX = 16;

export const PILL_TOUCH_W_PX = 24;
export const PILL_TOUCH_H_PX = 44;

/**
 * Below this zoom the design is small enough that full-size marks would cover the
 * copy they select. The frame stays exactly one hairline and the marks shrink.
 *
 * The width handle is NOT hidden here. It used to be, and at a zoomed-out stage the
 * only thing left that looked draggable was the corner marks, which are decoration:
 * dragging them did nothing, which is what "the handle does nothing" turned out to
 * be. The handle sits outside the frame now, so it has no glyphs to cover and no
 * reason to hide at any zoom.
 */
export const TIGHT_ZOOM = 0.6;

export function handleSize(zoom: number): number {
  return zoom < TIGHT_ZOOM ? HANDLE_TIGHT_PX : HANDLE_PX;
}

/**
 * A corner mark that fits the box it marks.
 *
 * The headline is tall enough for the full mark at every zoom, but a lockup line
 * is one line of small type: a mark larger than the box sits on the glyphs it is
 * supposed to point at, and four of them read as a bar across the word. The mark
 * shrinks with the box and never goes below a dot.
 */
export function markSize(zoom: number, boxW: number, boxH: number): number {
  const full = handleSize(zoom);
  const room = Math.min(boxW, boxH);
  return Math.max(3, Math.min(full, room * 0.6));
}

/**
 * Where a corner mark sits: outside the frame, a small gap off the corner.
 *
 * The frame itself hugs the ink, and a mark centred on a corner lands on the
 * glyphs of a one-line block - four of them read as a bar across the word. Moving
 * the mark out keeps the frame honest and the text readable, at every block size.
 */
export function markBox(
  corner: { x: number; y: number; sx: -1 | 1; sy: -1 | 1 },
  mark: number,
  gap = MARK_GAP_PX,
): { left: number; top: number } {
  return {
    left: corner.sx < 0 ? corner.x - mark - gap : corner.x + gap,
    top: corner.sy < 0 ? corner.y - mark - gap : corner.y + gap,
  };
}

/**
 * Where a side handle sits: outside the edge it grows, keeping the same gap the
 * corner marks keep, so no part of the chrome touches the ink.
 */
export function pillLeft(edge: 'left' | 'right', edgeX: number, width: number, gap = MARK_GAP_PX): number {
  return edge === 'left' ? edgeX - width - gap : edgeX + gap;
}

/** The side handles are shown at every zoom: they are the only way to resize a block. */
export function pillVisible(_zoom: number): boolean {
  return true;
}
