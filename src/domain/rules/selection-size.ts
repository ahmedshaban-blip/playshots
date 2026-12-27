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

/** A corner mark's diameter, in CSS px, at normal zoom. */
export const HANDLE_PX = 8;

/** The same mark when the design is small on screen: still a dot, never a blob. */
export const HANDLE_TIGHT_PX = 6;

/** The gap a corner mark keeps from the frame, in CSS px. */
export const MARK_GAP_PX = 2;

/** The ring that keeps a white mark visible on a white headline. */
export const HANDLE_RING_PX = 1;

/** The invisible area a finger has to hit - a mark can be small, a target cannot. */
export const HANDLE_TOUCH_PX = 24;

/** The column-width handle: a thin pill on the edge the column grows towards. */
export const PILL_W_PX = 4;
export const PILL_H_PX = 19;
/** The selection's own handles: a filled dot at each end of the selected word. */
export const SEL_DOT_PX = 16;

export const PILL_TOUCH_W_PX = 24;
export const PILL_TOUCH_H_PX = 44;

/**
 * Below this zoom the design is small enough that full-size marks would cover
 * the copy they select, and the width pill would sit on top of the glyphs it is
 * meant to help read. The frame stays exactly one hairline.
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
 * Where the column handle sits: outside the edge it grows, keeping the same gap
 * the corner marks keep, so no part of the chrome touches the ink.
 */
export function pillLeft(edge: 'left' | 'right', edgeX: number, width: number, gap = MARK_GAP_PX): number {
  return edge === 'left' ? edgeX - width - gap : edgeX + gap;
}

/** The pill hides when the design is too small for it to point at an edge. */
export function pillVisible(zoom: number): boolean {
  return zoom >= TIGHT_ZOOM;
}
