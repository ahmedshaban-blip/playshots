/** Zoom maths shared by the wheel, the pinch and the reset button. */
export interface View {
  zoom: number;
  panX: number;
  panY: number;
}

export const MIN_ZOOM = 0.35;
export const MAX_ZOOM = 3;

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

/** Keeps the point under (cx, cy) still while the zoom changes. */
export function zoomAround(view: View, factor: number, cx: number, cy: number): View {
  const zoom = clampZoom(view.zoom * factor);
  const k = 1 - zoom / view.zoom;
  return { zoom, panX: view.panX + (cx - view.panX) * k, panY: view.panY + (cy - view.panY) * k };
}

export function pinchFactor(startDistance: number, distance: number): number {
  if (!startDistance || !Number.isFinite(distance)) return 1;
  return Math.min(4, Math.max(0.25, distance / startDistance));
}

/**
 * Keeps the design on screen: it can be pushed until its edge reaches the stage
 * edge (plus a small overscroll), never further, so nothing gets lost off-canvas.
 */
export function clampPan(view: View, designW: number, designH: number, stageW: number, stageH: number): View {
  const overscroll = 24;
  const maxX = Math.max(overscroll, (designW - stageW) / 2 + overscroll);
  const maxY = Math.max(overscroll, (designH - stageH) / 2 + overscroll);
  return {
    zoom: view.zoom,
    panX: Math.min(maxX, Math.max(-maxX, view.panX)),
    panY: Math.min(maxY, Math.max(-maxY, view.panY)),
  };
}
