import type { Palette } from '../palette.ts';
import { drawWarped, tiltedQuad } from './homography.ts';
import { roundRect } from './draw-brand.ts';
import { inkForPixels, paintHomeBar, paintStatusBar } from './draw-status-bar.ts';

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

const FRAME_ASPECT = 2600 / 1240;
const INSET = 44 / 1240;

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
  const radius = w * (120 / 1240);
  const iw = w - inset * 2;
  const ih = h - inset * 2;

  pctx.save();
  roundRect(pctx, inset, inset, iw, ih, radius);
  pctx.clip();
  pctx.fillStyle = '#04060a';
  pctx.fillRect(0, 0, w, h);

  // The screenshot sits inside the glass by a margin, so it reads as a screen
  // with a bezel rather than a picture pasted edge to edge.
  const margin = iw * Math.min(0.04, Math.max(0, o.screenInset));
  if (o.screen && o.screen.naturalWidth && iw - margin * 2 > 8 && ih - margin * 2 > 8) {
    const sw = o.screen.naturalWidth;
    const sh = o.screen.naturalHeight;
    const gw = iw - margin * 2;
    const gh = ih - margin * 2;
    const scale = Math.max(gw / sw, gh / sh);
    const inner = Math.max(4, radius - margin * 0.6);
    pctx.save();
    roundRect(pctx, inset + margin, inset + margin, gw, gh, inner);
    pctx.clip();
    pctx.drawImage(o.screen, inset + margin + (gw - sw * scale) / 2, inset + margin, sw * scale, sh * scale);
    pctx.restore();
    pctx.strokeStyle = 'rgba(0,0,0,0.32)';
    pctx.lineWidth = Math.max(1, w * 0.0022);
    roundRect(pctx, inset + margin, inset + margin, gw, gh, inner);
    pctx.stroke();

    // status bar + home indicator ride on the screenshot, coloured from the pixels under them
    const gx = inset + margin;
    const gy = inset + margin;
    const strip = pctx.getImageData(gx * 1.6, gy * 1.6, gw * 1.6, Math.min(gh, w * 0.14) * 1.6);
    const ink = inkForPixels(strip.data);
    if (o.statusBar) {
      paintStatusBar(pctx, { x: gx, y: gy, w: gw, ink, font: 'system-ui, -apple-system, sans-serif' });
      paintHomeBar(pctx, gx, gy + gh - w * 0.055, gw, ink);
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
