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

/** The ring that keeps a white mark visible on a white headline. */
export const HANDLE_RING_PX = 1;

/** Every dot's hit area, in CSS px: six dots on a phone have to be catchable. */
export const DOT_TOUCH_PX = 32;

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

/** The width handle is shown at every zoom: it is the only way to resize a block. */
export function pillVisible(_zoom: number): boolean {
  return true;
}
