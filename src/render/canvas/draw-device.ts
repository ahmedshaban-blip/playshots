import type { Palette } from '../palette.ts';
import { drawWarped, tiltedQuad } from './homography.ts';
import { roundRect } from './draw-brand.ts';
import { paintHomeBar, paintStatusBar } from './draw-status-bar.ts';

export interface DeviceOpts {
  cx: number;
  cy: number;
  width: number;
  screen: HTMLImageElement | null;
  frame: HTMLImageElement | null;
  tiltZ: number;
  tiltY: number;
  screenInset: number;
  statusBar: boolean;
  palette: Palette;
  podium: boolean;
  shadow: boolean;
}

const FRAME_ASPECT = 2680 / 1240;
const INSET = 36 / 1240;

/** Screenshot + device frame composited into one plate, then warped in 3D. */
export function paintDevice(ctx: CanvasRenderingContext2D, o: DeviceOpts): void {
  const w = o.width;
  const h = w * FRAME_ASPECT;

  if (o.podium) paintPodium(ctx, o, w, h);

  const plate = document.createElement('canvas');
  plate.width = Math.round(w * 1.6);
  plate.height = Math.round(h * 1.6);
  const pctx = plate.getContext('2d');
  if (!pctx) return;
  pctx.scale(1.6, 1.6);

  const inset = w * INSET;
  const radius = w * (108 / 1240);
  const iw = w - inset * 2;
  const ih = h - inset * 2;

  pctx.save();
  roundRect(pctx, inset, inset, iw, ih, radius);
  pctx.clip();
  pctx.fillStyle = '#04060a';
  pctx.fillRect(0, 0, w, h);

  // The screenshot sits inside the glass by a margin, and inside a safe area:
  // the status bar and the home indicator each get their own empty band, so no
  // part of the app's own interface is ever covered by them.
  const margin = iw * Math.min(0.04, Math.max(0, o.screenInset));
  if (o.screen && o.screen.naturalWidth && iw - margin * 2 > 8 && ih - margin * 2 > 8) {
    const sw = o.screen.naturalWidth;
    const sh = o.screen.naturalHeight;
    const gw = iw - margin * 2;
    const gh = ih - margin * 2;
    const gx = inset + margin;
    const gy = inset + margin;
    const topBand = o.statusBar ? gh * 0.075 : 0;
    const bottomBand = o.statusBar ? gh * 0.045 : 0;
    const contentH = Math.max(8, gh - topBand - bottomBand);
    const inner = Math.max(4, radius - margin * 0.6);

    pctx.save();
    roundRect(pctx, gx, gy, gw, gh, inner);
    pctx.clip();

    // Cover the content area, anchored to the top of the app screen.
    const scale = Math.max(gw / sw, contentH / sh);
    pctx.drawImage(o.screen, gx + (gw - sw * scale) / 2, gy + topBand, sw * scale, sh * scale);

    // The bands continue the app's own edge colour rather than cutting it off.
    const topColour = edgeColour(pctx, gx, gy + topBand, gw);
    const bottomColour = edgeColour(pctx, gx, gy + topBand + contentH - 2, gw);
    pctx.fillStyle = topColour.css;
    pctx.fillRect(gx, gy, gw, topBand + 1);
    pctx.fillStyle = bottomColour.css;
    pctx.fillRect(gx, gy + topBand + contentH - 1, gw, bottomBand + 2);
    pctx.restore();

    if (o.statusBar) {
      paintStatusBar(pctx, {
        x: gx,
        y: gy,
        w: gw,
        ink: topColour.dark ? '#ffffff' : '#0b1220',
        font: 'system-ui, -apple-system, sans-serif',
      });
      paintHomeBar(pctx, gx, gy + gh - bottomBand * 0.72, gw, bottomColour.dark ? '#ffffff' : '#0b1220');
    }
  }
  pctx.restore();

  if (o.frame && o.frame.naturalWidth) {
    pctx.drawImage(o.frame, 0, 0, w, h);
  } else {
    pctx.strokeStyle = 'rgba(255,255,255,0.18)';
    pctx.lineWidth = Math.max(2, w * 0.006);
    roundRect(pctx, 1, 1, w - 2, h - 2, radius);
    pctx.stroke();
  }

  if (o.shadow) {
    ctx.save();
    ctx.filter = `blur(${Math.round(w * 0.06)}px)`;
    ctx.fillStyle = 'rgba(15,23,42,0.35)';
    ctx.beginPath();
    ctx.ellipse(o.cx, o.cy + h * 0.46, w * 0.42, h * 0.028, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.filter = 'none';
  }

  const quad = tiltedQuad(o.cx, o.cy, w, h, o.tiltZ);
  drawWarped(ctx, plate, quad, 260);
}

function paintPodium(ctx: CanvasRenderingContext2D, o: DeviceOpts, w: number, h: number): void {
  const rx = w * 0.68;
  const ry = w * 0.105;
  const depth = w * 0.16;
  // The phone's bottom edge lands on the cap surface, so it stands on the cylinder.
  const capY = o.cy + h * 0.5;
  const base = mix(o.palette.primarySoft, '#ffffff', 0.3);
  const lip = mix(o.palette.primarySoft, '#ffffff', 0.12);

  ctx.save();
  ctx.filter = `blur(${Math.round(w * 0.05)}px)`;
  ctx.fillStyle = 'rgba(15,23,42,0.16)';
  ctx.beginPath();
  ctx.ellipse(o.cx, capY + depth + ry * 0.5, rx * 1.02, ry * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.filter = 'none';

  // Cylinder wall: light at the rim, settling toward the base.
  const wall = ctx.createLinearGradient(0, capY, 0, capY + depth + ry);
  wall.addColorStop(0, lip);
  wall.addColorStop(0.55, base);
  wall.addColorStop(1, shade(base, 0.88));
  ctx.fillStyle = wall;
  ctx.beginPath();
  ctx.ellipse(o.cx, capY + depth, rx, ry, 0, 0, Math.PI);
  ctx.lineTo(o.cx - rx, capY);
  ctx.ellipse(o.cx, capY, rx, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fill();

  // The cap, visibly a surface the phone can sit on.
  const cap = ctx.createLinearGradient(o.cx - rx, capY - ry, o.cx + rx, capY + ry);
  cap.addColorStop(0, mix(base, '#ffffff', 0.42));
  cap.addColorStop(0.6, base);
  cap.addColorStop(1, mix(base, '#ffffff', 0.16));
  ctx.fillStyle = cap;
  ctx.beginPath();
  ctx.ellipse(o.cx, capY, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = Math.max(1, w * 0.0022);
  ctx.stroke();

  // Contact shadow where the phone meets the cap.
  ctx.filter = `blur(${Math.round(w * 0.018)}px)`;
  ctx.fillStyle = 'rgba(15,23,42,0.34)';
  ctx.beginPath();
  ctx.ellipse(o.cx, capY + ry * 0.06, w * 0.36, ry * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}


/** Average colour of one row of the composited screen, for the safe-area bands. */
function edgeColour(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
): { css: string; dark: boolean } {
  try {
    const data = ctx.getImageData(Math.round(x * 1.6), Math.round(y * 1.6), Math.max(1, Math.round(w * 1.6)), 2).data;
    let r = 0;
    let g = 0;
    let b = 0;
    let n = 0;
    for (let i = 0; i < data.length; i += 4) {
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      n++;
    }
    if (!n) return { css: '#04060a', dark: true };
    const avg = [r / n, g / n, b / n].map((v) => Math.round(v));
    const lum = (0.2126 * avg[0] + 0.7152 * avg[1] + 0.0722 * avg[2]) / 255;
    return { css: `rgb(${avg[0]},${avg[1]},${avg[2]})`, dark: lum < 0.5 };
  } catch {
    return { css: '#04060a', dark: true };
  }
}

/** Blends two CSS colours through a throwaway context so hsl() and hex both work. */
function mix(a: string, b: string, t: number): string {
  const probe = document.createElement('canvas').getContext('2d');
  if (!probe) return a;
  const toHex = (color: string): string => {
    probe.fillStyle = color;
    return probe.fillStyle as string;
  };
  const pa = toHex(a);
  const pb = toHex(b);
  if (!pa.startsWith('#') || !pb.startsWith('#') || pa.length !== 7 || pb.length !== 7) return a;
  const ch = (c: string, i: number) => parseInt(c.slice(i, i + 2), 16);
  const out = [1, 3, 5].map((i) => Math.round(ch(pa, i) + (ch(pb, i) - ch(pa, i)) * t));
  return `rgb(${out[0]},${out[1]},${out[2]})`;
}

function shade(color: string, factor: number): string {
  const probe = document.createElement('canvas').getContext('2d');
  if (!probe) return color;
  probe.fillStyle = color;
  const resolved = probe.fillStyle as string;
  if (!resolved.startsWith('#')) return color;
  const n = resolved.slice(1);
  const parts = [0, 2, 4].map((i) => Math.min(255, Math.round(parseInt(n.slice(i, i + 2), 16) * factor)));
  return `rgb(${parts[0]},${parts[1]},${parts[2]})`;
}
