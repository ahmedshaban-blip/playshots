/** iOS-style status bar and home indicator, drawn on top of the screenshot. */

export interface StatusBarOpts {
  x: number;
  y: number;
  w: number;
  /** reserved band height; the ink is centred inside it */
  h?: number;
  ink: string;
  font: string;
}

function luminance(color: string): number {
  const m = color.match(/\d+(\.\d+)?/g);
  if (!m || m.length < 3) return 0;
  const [r, g, b] = m.slice(0, 3).map(Number).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Ink that reads against the pixels actually behind the status bar. */
export function inkForPixels(data: Uint8ClampedArray): string {
  let sum = 0;
  let n = 0;
  for (let i = 0; i < data.length; i += 4 * 7) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const lin = [r, g, b].map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    sum += 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
    n++;
  }
  const avg = n ? sum / n : 0;
  return avg > 0.42 ? '#0b1220' : '#ffffff';
}

/** Four bars with even gaps, growing left to right. */
function paintSignal(ctx: CanvasRenderingContext2D, right: number, midY: number, s: number): number {
  const bw = s * 0.105;
  const gap = s * 0.068;
  const tall = s * 0.62;
  let x = right - (bw * 4 + gap * 3);
  for (let i = 0; i < 4; i++) {
    const bh = tall * (0.42 + i * 0.19);
    ctx.beginPath();
    ctx.roundRect(x, midY + tall * 0.5 - bh, bw, bh, bw * 0.28);
    ctx.fill();
    x += bw + gap;
  }
  return bw * 4 + gap * 3;
}

/** Three clean arcs over a dot, drawn as strokes so the gap between them stays open. */
function paintWifi(ctx: CanvasRenderingContext2D, cx: number, baseY: number, s: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1, s * 0.072);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(cx, baseY, s * (0.15 + i * 0.115), Math.PI * 1.27, Math.PI * 1.73);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, baseY - s * 0.02, s * 0.052, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Outline, inner fill and terminal nub. */
function paintBattery(ctx: CanvasRenderingContext2D, right: number, midY: number, s: number): void {
  const h = s * 0.42;
  const nub = s * 0.055;
  const w = s * 0.88;
  const x = right - w - nub;
  ctx.save();
  ctx.lineWidth = Math.max(1, s * 0.055);
  ctx.beginPath();
  ctx.roundRect(x, midY - h / 2, w, h, h * 0.34);
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(x + s * 0.07, midY - h / 2 + s * 0.07, w - s * 0.14, h - s * 0.14, h * 0.18);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(x + w + s * 0.022, midY - h * 0.2, nub, h * 0.4, nub * 0.45);
  ctx.fill();
  ctx.restore();
}

export function paintStatusBar(ctx: CanvasRenderingContext2D, o: StatusBarOpts): void {
  const pad = o.w * 0.045;
  const size = o.h ? Math.min(o.w * 0.042, o.h * 0.42) : o.w * 0.042;
  const midY = o.y + (o.h ? o.h * 0.54 : o.w * 0.052);
  ctx.save();
  ctx.fillStyle = o.ink;
  ctx.strokeStyle = o.ink;
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${size}px ${o.font}`;
  ctx.textAlign = 'left';
  ctx.fillText('9:41', o.x + pad, midY);

  const right = o.x + o.w - pad;
  const batW = size * 0.88 + size * 0.055;
  const wifiW = size * 0.52;
  const gapX = size * 0.24;

  paintBattery(ctx, right, midY, size);
  const wifiCx = right - batW - gapX - wifiW / 2;
  paintWifi(ctx, wifiCx, midY + size * 0.28, size);
  paintSignal(ctx, wifiCx - wifiW / 2 - gapX, midY, size);
  ctx.restore();
}

/** The gesture bar at the bottom of the glass. */
export function paintHomeBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, ink: string): void {
  const barW = w * 0.34;
  const barH = w * 0.012;
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = luminance(ink) > 0.5 ? '#0b1220' : '#ffffff';
  ctx.beginPath();
  ctx.roundRect(x + (w - barW) / 2, y, barW, barH, barH / 2);
  ctx.fill();
  ctx.restore();
}
