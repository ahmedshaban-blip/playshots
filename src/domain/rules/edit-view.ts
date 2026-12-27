import type { PlaySize } from '../model/types.ts';
import type { Box } from './stage-transform.ts';
import { clampPan, clampZoom, type View } from './zoom.ts';

/** The glyph height an editing session works at, in CSS pixels. */
export const EDIT_GLYPH_PX = 26;

/** The room an editing view keeps above and below the copy, in CSS pixels. */
export const EDIT_ROOM_PX = 130;

/** The stage's padding, the same 28 the composer and the transform use. */
const PAD = 28;

/**
 * Where the stage has to be so a headline can be edited like a text field.
 *
 * At the fit zoom a phone design draws the headline at about 13 CSS px, which is
 * why a finger cannot pick a word out of it. Entering edit mode therefore zooms
 * the copy up to a size a caret can live in and centres it, without ever leaving
 * the canvas: the zoom is the largest of the readable target, the width the box
 * needs and the height the stage can give it. Leaving edit mode puts the stage
 * back where it was, which the caller owns.
 */
export function editView(o: { size: PlaySize; box: Box; glyph: number; cw: number; ch: number }): View {
  const fit = Math.min((o.cw - PAD * 2) / o.size.w, (o.ch - PAD * 2) / o.size.h);
  const boxW = Math.max(1, (o.box.right - o.box.left) * fit);
  const boxH = Math.max(1, (o.box.bottom - o.box.top) * fit);
  const forGlyph = EDIT_GLYPH_PX / Math.max(1e-6, o.glyph * fit);
  const forWidth = Math.max(60, o.cw - 40) / boxW;
  const forHeight = Math.max(60, o.ch - EDIT_ROOM_PX) / boxH;
  const zoom = clampZoom(Math.min(forGlyph, forWidth, forHeight));
  const scale = fit * zoom;
  const cx = (o.box.left + o.box.right) / 2;
  const cy = (o.box.top + o.box.bottom) / 2;
  const panX = (o.size.w / 2 - cx) * scale;
  const panY = (o.size.h / 2 - cy) * scale;
  return clampPan({ zoom, panX, panY }, o.size.w * scale, o.size.h * scale, o.cw, o.ch);
}
