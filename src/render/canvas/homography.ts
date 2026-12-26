export interface Pt {
  x: number;
  y: number;
}

export type Quad = [Pt, Pt, Pt, Pt];

function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let row = col + 1; row < n; row++) if (Math.abs(A[row][col]) > Math.abs(A[pivot][col])) pivot = row;
    [A[col], A[pivot]] = [A[pivot], A[col]];
    [b[col], b[pivot]] = [b[pivot], b[col]];
    const p = A[col][col] || 1e-9;
    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = A[row][col] / p;
      if (!factor) continue;
      for (let k = col; k < n; k++) A[row][k] -= factor * A[col][k];
      b[row] -= factor * b[col];
    }
  }
  return b.map((v, i) => v / (A[i][i] || 1e-9));
}

/** Projective matrix (h11..h32, h33 = 1) mapping the unit square onto `quad`. */
export function unitToQuad(quad: Quad): number[] {
  const [p0, p1, p2, p3] = quad;
  const A: number[][] = [];
  const b: number[] = [];
  const pairs: [Pt, number, number][] = [
    [p0, 0, 0],
    [p1, 1, 0],
    [p2, 1, 1],
    [p3, 0, 1],
  ];
  for (const [p, u, v] of pairs) {
    A.push([u, v, 1, 0, 0, 0, -u * p.x, -v * p.x]);
    b.push(p.x);
    A.push([0, 0, 0, u, v, 1, -u * p.y, -v * p.y]);
    b.push(p.y);
  }
  const h = solve(A, b);
  return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
}

/** Inverse of unitToQuad: maps canvas points back to the unit square. */
export function quadToUnit(quad: Quad): number[] {
  const A: number[][] = [];
  const b: number[] = [];
  const pairs: [Pt, number, number][] = [
    [quad[0], 0, 0],
    [quad[1], 1, 0],
    [quad[2], 1, 1],
    [quad[3], 0, 1],
  ];
  for (const [p, u, v] of pairs) {
    A.push([p.x, p.y, 1, 0, 0, 0, -u * p.x, -u * p.y]);
    b.push(u);
    A.push([0, 0, 0, p.x, p.y, 1, -v * p.x, -v * p.y]);
    b.push(v);
  }
  const h = solve(A, b);
  return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
}

export function applyH(m: number[], u: number, v: number): Pt {
  const w = m[6] * u + m[7] * v + m[8];
  return { x: (m[0] * u + m[1] * v + m[2]) / w, y: (m[3] * u + m[4] * v + m[5]) / w };
}

/** Draws `img` into an arbitrary quad by slicing it into thin perspective strips. */
export function drawWarped(ctx: CanvasRenderingContext2D, img: CanvasImageSource, quad: Quad, slices = 220): void {
  const sw = Number((img as HTMLImageElement).naturalWidth || (img as HTMLCanvasElement).width);
  const sh = Number((img as HTMLImageElement).naturalHeight || (img as HTMLCanvasElement).height);
  if (!sw || !sh) return;
  const m = unitToQuad(quad);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  for (let i = 0; i < slices; i++) {
    const u0 = i / slices;
    const u1 = (i + 1) / slices;
    const p00 = applyH(m, u0, 0);
    const p10 = applyH(m, u1, 0);
    const p01 = applyH(m, u0, 1);
    const sx0 = u0 * sw;
    const dw = (u1 - u0) * sw + 0.7;
    const a = (p10.x - p00.x) / ((u1 - u0) * sw);
    const bq = (p10.y - p00.y) / ((u1 - u0) * sw);
    const c = (p01.x - p00.x) / sh;
    const d = (p01.y - p00.y) / sh;
    ctx.setTransform(a, bq, c, d, p00.x, p00.y);
    ctx.drawImage(img, sx0, 0, dw, sh, 0, 0, dw, sh);
  }
  ctx.restore();
}

/**
 * Quad for a device turned by `yaw` around the vertical axis and `roll` in the
 * picture plane, then divided by perspective. The four corners are a real
 * homography, so the frame's side edge and corner radii follow the projection.
 */
export function deviceQuad(
  cx: number,
  cy: number,
  w: number,
  h: number,
  yawDeg: number,
  rollDeg: number,
): Quad {
  const yaw = (yawDeg * Math.PI) / 180;
  const roll = (rollDeg * Math.PI) / 180;
  const dist = w * 2.4;
  const project = (x: number, y: number): Pt => {
    const X = x * Math.cos(yaw);
    const Z = x * Math.sin(yaw);
    const k = dist / (dist + Z);
    const sx = X * k;
    const sy = y * k;
    return {
      x: cx + sx * Math.cos(roll) - sy * Math.sin(roll),
      y: cy + sx * Math.sin(roll) + sy * Math.cos(roll),
    };
  };
  return [project(-w / 2, -h / 2), project(w / 2, -h / 2), project(w / 2, h / 2), project(-w / 2, h / 2)];
}

/** Quad for a phone tilted around the vertical axis, in canvas space. */
export function tiltedQuad(cx: number, cy: number, w: number, h: number, tiltDeg: number): Quad {
  const t = (tiltDeg * Math.PI) / 180;
  const cos = Math.cos(t);
  const sin = Math.sin(t);
  const dist = w * 2.6;
  const project = (x: number, y: number): Pt => {
    const X = x * cos;
    const Z = x * sin;
    const k = dist / (dist + Z);
    return { x: cx + X * k, y: cy + y * k };
  };
  return [project(-w / 2, -h / 2), project(w / 2, -h / 2), project(w / 2, h / 2), project(-w / 2, h / 2)];
}
