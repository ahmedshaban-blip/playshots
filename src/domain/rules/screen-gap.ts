/**
 * The two rounded rects the plate is built from: the glass opening inside the
 * bezel, and the clip path the capture is drawn through.
 *
 * The screen gap is a display gap, so it is the same width on every edge and
 * through the corners: the capture's clip is the glass inset by the gap, and its
 * corner radius shrinks by the same amount, which keeps the two curves
 * concentric. Insetting the rect but keeping the glass radius would open the gap
 * on the four sides and close it on the four diagonals, which is what leaves
 * black wedges in the corners.
 */
export interface GlassRect {
  x: number;
  y: number;
  w: number;
  h: number;
  /** corner radius */
  r: number;
}

export interface GlassGeometry {
  /** the opening declared by the frame asset (frames.ts inset/radius) */
  glass: GlassRect;
  /** where the capture, its reserved bands and its gutters are clipped */
  inner: GlassRect;
  /** gap between the bezel's inner edge and the capture, in plate px */
  gap: number;
}

/** the screen-gap control's own ceiling, as a fraction of the glass width */
export const MAX_GAP = 0.04;

export function glassGeometry(
  w: number,
  h: number,
  insetRatio: number,
  radiusRatio: number,
  screenInset: number,
): GlassGeometry {
  const inset = w * insetRatio;
  const radius = w * radiusRatio;
  const gw = w - inset * 2;
  const gh = h - inset * 2;
  const gap = gw * Math.min(MAX_GAP, Math.max(0, screenInset));
  const innerW = Math.max(1, gw - gap * 2);
  const innerH = Math.max(1, gh - gap * 2);
  return {
    glass: { x: inset, y: inset, w: gw, h: gh, r: radius },
    inner: { x: inset + gap, y: inset + gap, w: innerW, h: innerH, r: Math.max(0, radius - gap) },
    gap,
  };
}
