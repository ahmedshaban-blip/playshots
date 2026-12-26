/** iOS-style status bar and home indicator, drawn on top of the screenshot. */

export interface StatusBarOpts {
  x: number;
  y: number;
  w: number;
  /** reserved band height; the ink is centred inside it */
  h?: number;
  ink: string;
  font: string;
  /** test seam: the clock's weight and its scale of the iOS 17 pt spec */
  weight?: number;
  sizeScale?: number;
  /** the clock text alone, as a share of the icon size it sits beside */
  clockScale?: number;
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
  // Real device metrics, scaled by the screen width so they hold at every canvas
  // size. Reference: iPhone 13/14 (390 x 844 pt) - status bar 47 pt tall with the
  // notch, 17 pt semibold time, 18/17/27 pt icons. Two deltas he asked for: the
  // clock and the cluster come further in from the edges than iOS puts them
  // (0.095 and 0.10 of the width instead of 0.077), and the battery sits at the
  // icon gap of ~5 pt from the wifi arcs instead of a full icon width away.
  const padLeft = o.w * 0.095;
  const padRight = o.w * 0.1;
  // 17 pt is the iOS spec, but he judged it a touch large and a touch bold at
  // export size. Two nudges on top of his pick of the three variants: 0.94 for
  // the variant he chose, then 0.94 again for the second, smaller nudge - 0.8836
  // of the spec in total (about 15 pt). The meridiem stays at 0.62 of the time.
  const size = (o.h ? Math.min(o.w * 0.0436, o.h * 0.46) : o.w * 0.0436) * (o.sizeScale ?? 0.8836);
  // The whole row sits 6% of the band height lower than centred (about 2.8 pt on
  // a 47 pt bar): he asked for the clock to come down a little. The clock and the
  // icon cluster move together, so the row stays on one baseline.
  const midY = o.y + (o.h ? o.h * 0.6 : o.w * 0.052);
  // He wants the bold clock back, smaller so its mass sits right beside the
  // cluster: the icons keep their size and the text alone comes down. 0.82 is
  // measured, not guessed - at 1.0 the digits stand 28 px tall against a 20 px
  // battery (1.4x); at 0.82 they stand 22 px (1.1x), which is iOS's own
  // proportion (12.2 pt cap to an 11.5 pt battery = 1.06x).
  const weight = o.weight ?? 600;
  const textSize = size * (o.clockScale ?? 0.82);
  ctx.save();
  ctx.fillStyle = o.ink;
  ctx.strokeStyle = o.ink;
  ctx.textBaseline = 'middle';

  // Clock: 12-hour with AM/PM, per his own rule for his apps, not the bare 9:41
  // an iPhone shows. The letters are sized to stay legible at the narrowest export.
  const merSize = Math.max(7, textSize * 0.62);
  ctx.font = `${weight} ${textSize}px ${o.font}`;
  ctx.textAlign = 'left';
  ctx.fillText('9:41', o.x + padLeft, midY);
  const clockW = ctx.measureText('9:41').width;
  ctx.font = `${weight} ${merSize}px ${o.font}`;
  ctx.fillText('AM', o.x + padLeft + clockW + textSize * 0.13, midY + textSize * 0.02);

  // Cluster widths are the drawn widths, not nominal ones: the battery body plus
  // its nub is 0.935 of the icon size, and the wifi arcs span 0.76 of it.
  const batW = size * 0.935;
  const wifiW = size * 0.76;
  const gapX = o.w * 0.0125;
  const right = o.x + o.w - padRight;

  paintBattery(ctx, right, midY, size);
  const wifiCx = right - batW - gapX - wifiW / 2;
  paintWifi(ctx, wifiCx, midY + size * 0.28, size);
  paintSignal(ctx, wifiCx - wifiW / 2 - gapX, midY, size);
  ctx.restore();
}

/** The gesture bar at the bottom of the glass. */
export function paintHomeBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, ink: string): void {
  // iPhone home indicator: 134 pt wide, 5 pt tall, 8 pt above the screen edge.
  const barW = w * 0.344;
  const barH = w * 0.0128;
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = luminance(ink) > 0.5 ? '#0b1220' : '#ffffff';
  ctx.beginPath();
  ctx.roundRect(x + (w - barW) / 2, y, barW, barH, barH / 2);
  ctx.fill();
  ctx.restore();
}
