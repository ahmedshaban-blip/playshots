/** iOS-style status bar and home indicator, drawn on top of the screenshot. */

export interface StatusBarOpts {
  x: number;
  y: number;
  w: number;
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

export function paintStatusBar(ctx: CanvasRenderingContext2D, o: StatusBarOpts): void {
  const pad = o.w * 0.045;
  const size = o.w * 0.042;
  const midY = o.y + o.w * 0.062;
  ctx.save();
  ctx.fillStyle = o.ink;
  ctx.strokeStyle = o.ink;
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${size}px ${o.font}`;
  ctx.textAlign = 'left';
  ctx.fillText('9:41', o.x + pad, midY);

  // signal bars
  const bw = size * 0.13;
  const gap = size * 0.1;
  let bx = o.x + o.w - pad - size * 2.55;
  for (let i = 0; i < 4; i++) {
    const bh = size * (0.34 + i * 0.16);
    ctx.beginPath();
    ctx.roundRect(bx, midY + size * 0.34 - bh, bw, bh, bw * 0.3);
    ctx.fill();
    bx += bw + gap;
  }

  // wifi
  const wx = bx + size * 0.12;
  const wy = midY + size * 0.3;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.lineWidth = Math.max(1, size * 0.1);
    ctx.arc(wx, wy, size * (0.16 + i * 0.17), Math.PI * 1.25, Math.PI * 1.75);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(wx, wy - size * 0.06, size * 0.07, 0, Math.PI * 2);
  ctx.fill();

  // battery
  const batW = size * 0.92;
  const batH = size * 0.44;
  const batX = o.x + o.w - pad - batW;
  ctx.lineWidth = Math.max(1, size * 0.07);
  ctx.beginPath();
  ctx.roundRect(batX, midY - batH / 2, batW, batH, batH * 0.32);
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(batX + size * 0.09, midY - batH / 2 + size * 0.09, batW * 0.72, batH - size * 0.18, batH * 0.2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(batX + batW + size * 0.05, midY - batH * 0.22, size * 0.07, batH * 0.44, size * 0.03);
  ctx.fill();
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
