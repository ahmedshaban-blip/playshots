import type { Palette } from '../palette.ts';
import { drawWarped, tiltedQuad } from './homography.ts';
import { roundRect } from './draw-brand.ts';

export interface DeviceOpts {
  cx: number;
  cy: number;
  width: number;
  screen: HTMLImageElement | null;
  frame: HTMLImageElement | null;
  tiltZ: number;
  tiltY: number;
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
  pctx.save();
  roundRect(pctx, inset, inset, w - inset * 2, h - inset * 2, radius);
  pctx.clip();
  pctx.fillStyle = '#05070a';
  pctx.fillRect(0, 0, w, h);
  if (o.screen && o.screen.naturalWidth) {
    const sw = o.screen.naturalWidth;
    const sh = o.screen.naturalHeight;
    const iw = w - inset * 2;
    const ih = h - inset * 2;
    const scale = Math.max(iw / sw, ih / sh);
    pctx.drawImage(o.screen, inset + (iw - sw * scale) / 2, inset, sw * scale, sh * scale);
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
  const rx = w * 0.62;
  const ry = w * 0.085;
  const depth = w * 0.055;
  const topY = o.cy + h * 0.5 - w * 0.045;

  ctx.save();
  ctx.filter = `blur(${Math.round(w * 0.035)}px)`;
  ctx.fillStyle = 'rgba(15,23,42,0.22)';
  ctx.beginPath();
  ctx.ellipse(o.cx, topY + depth + ry * 0.5, rx * 1.02, ry * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.filter = 'none';

  const side = ctx.createLinearGradient(o.cx - rx, 0, o.cx + rx, 0);
  side.addColorStop(0, '#ffffff');
  side.addColorStop(0.35, o.palette.pastel);
  side.addColorStop(0.75, o.palette.primarySoft);
  side.addColorStop(1, o.palette.primary);
  ctx.fillStyle = side;
  ctx.beginPath();
  ctx.ellipse(o.cx, topY + depth, rx, ry, 0, 0, Math.PI);
  ctx.lineTo(o.cx - rx, topY);
  ctx.ellipse(o.cx, topY, rx, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fill();

  const cap = ctx.createLinearGradient(o.cx - rx, topY - ry, o.cx + rx, topY + ry);
  cap.addColorStop(0, '#ffffff');
  cap.addColorStop(1, o.palette.pastel);
  ctx.fillStyle = cap;
  ctx.beginPath();
  ctx.ellipse(o.cx, topY, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = Math.max(2, w * 0.004);
  ctx.beginPath();
  ctx.ellipse(o.cx, topY, rx * 0.995, ry * 0.995, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
