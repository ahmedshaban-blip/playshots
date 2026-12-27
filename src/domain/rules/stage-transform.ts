import type { PlaySize } from '../model/types.ts';

export interface StageTransform {
  /** CSS pixels per design pixel */
  scale: number;
  /** CSS offset of the design's top-left corner inside the stage */
  left: number;
  top: number;
}

export interface StageInput {
  /** the stage's CSS size */
  cw: number;
  ch: number;
  size: PlaySize;
  zoom: number;
  panX: number;
  panY: number;
  /** the padding the stage keeps around the design, in CSS px */
  pad?: number;
}

/**
 * Where the design sits inside the stage, in CSS pixels. The stage draws the
 * design itself; the selection overlay has to agree with it to the pixel, so the
 * arithmetic lives here once instead of being repeated per overlay.
 */
export function stageTransform(input: StageInput): StageTransform {
  // The design gets the stage almost to its edges: 28px of margin on each side
  // was eating 56 of the stage's height, and for a portrait design the height is
  // what decides how big the poster is drawn.
  const pad = input.pad ?? 12;
  const fit = Math.min((input.cw - pad * 2) / input.size.w, (input.ch - pad * 2) / input.size.h);
  const scale = fit * input.zoom;
  return {
    scale,
    left: input.cw / 2 - (input.size.w * scale) / 2 + input.panX,
    top: input.ch / 2 - (input.size.h * scale) / 2 + input.panY,
  };
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** A design-space box as a CSS-space rectangle inside the stage. */
export function boxToStage(box: Box, t: StageTransform): Box {
  return {
    left: t.left + box.left * t.scale,
    top: t.top + box.top * t.scale,
    right: t.left + box.right * t.scale,
    bottom: t.top + box.bottom * t.scale,
  };
}

/** A pointer position inside the stage, in design pixels. */
export function pointToDesign(x: number, y: number, t: StageTransform): { x: number; y: number } {
  return { x: (x - t.left) / t.scale, y: (y - t.top) / t.scale };
}

export function inside(box: Box, x: number, y: number): boolean {
  return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
}
