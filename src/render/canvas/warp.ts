import { applyH, quadToUnit, type Quad } from './homography.ts';

/**
 * Warps the plate into a quad by inverse mapping every destination pixel and
 * sampling the source bilinearly. The old strip method resampled each strip on
 * its own, which left a 2-3px luminance ripple across the screen; this has no
 * seams and the screenshot's pixels survive intact.
 *
 * The result is returned instead of drawn so a caller that is moving the device
 * by whole pixels can blit the same layer again instead of rebuilding it.
 */
export interface WarpedPlate {
  layer: HTMLCanvasElement;
  x0: number;
  y0: number;
  w: number;
  h: number;
}

export function warpLayer(plate: HTMLCanvasElement, quad: Quad): WarpedPlate | null {
  const xs = quad.map((p) => p.x);
  const ys = quad.map((p) => p.y);
  const x0 = Math.floor(Math.min(...xs));
  const y0 = Math.floor(Math.min(...ys));
  const w = Math.ceil(Math.max(...xs)) - x0;
  const h = Math.ceil(Math.max(...ys)) - y0;
  const src = plate.getContext('2d')?.getImageData(0, 0, plate.width, plate.height);
  if (w <= 0 || h <= 0 || !src) return null;

  const sw = plate.width;
  const sh = plate.height;
  const sd = src.data;
  const m = quadToUnit(quad);
  const out = new ImageData(w, h);
  const od = out.data;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = applyH(m, x0 + x + 0.5, y0 + y + 0.5);
      if (p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1) continue;
      const fx = p.x * sw - 0.5;
      const fy = p.y * sh - 0.5;
      const ix = Math.floor(fx);
      const iy = Math.floor(fy);
      const tx = fx - ix;
      const ty = fy - iy;
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let dy = 0; dy < 2; dy++) {
        const sy = Math.min(sh - 1, Math.max(0, iy + dy));
        for (let dx = 0; dx < 2; dx++) {
          const weight = (dx ? tx : 1 - tx) * (dy ? ty : 1 - ty);
          if (weight <= 0) continue;
          const sx = Math.min(sw - 1, Math.max(0, ix + dx));
          const o = (sy * sw + sx) * 4;
          const al = sd[o + 3] * weight;
          r += sd[o] * al;
          g += sd[o + 1] * al;
          b += sd[o + 2] * al;
          a += al;
        }
      }
      if (a < 0.5) continue;
      const i4 = (y * w + x) * 4;
      od[i4] = r / a;
      od[i4 + 1] = g / a;
      od[i4 + 2] = b / a;
      od[i4 + 3] = a;
    }
  }
  // Composite instead of putImageData: a raw put would erase the background
  // wherever the plate is transparent, leaving a box around the device.
  const layer = document.createElement('canvas');
  layer.width = w;
  layer.height = h;
  layer.getContext('2d')?.putImageData(out, 0, 0);
  return { layer, x0, y0, w, h };
}

/** Draws the warped plate at its own origin. */
export function warpPlate(ctx: CanvasRenderingContext2D, plate: HTMLCanvasElement, quad: Quad): void {
  const warped = warpLayer(plate, quad);
  if (warped) ctx.drawImage(warped.layer, warped.x0, warped.y0);
}
