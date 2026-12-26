import type { Palette } from '../palette.ts';
import { tiltedQuad } from './homography.ts';
import { warpPlate } from './warp.ts';
import { roundRect } from './draw-brand.ts';
import { paintHomeBar, paintStatusBar } from './draw-status-bar.ts';
import { fitScreen, type Chrome } from '../../domain/rules/screen-fit.ts';
import { baseGradient, bounce, highlight, lightRig, occlusion, type Box } from './shading.ts';
import type { CaptureProfile } from './capture-profile.ts';

export interface DeviceOpts {
  cx: number;
  cy: number;
  width: number;
  /** body height / body width */
  aspect: number;
  /** screen inset / body width */
  insetRatio: number;
  /** screen corner radius / body width */
  radiusRatio: number;
  screen: HTMLImageElement | null;
  frame: HTMLImageElement | null;
  tiltZ: number;
  tiltY: number;
  screenInset: number;
  cutout: 'island' | 'hole' | 'none';
  screenAspect: number;
  cutoutSpan: [number, number];
  cutoutBottom: number;
  homeBottom: number;
  profile: CaptureProfile;
  chrome: Chrome;
  palette: Palette;
  podium: boolean;
  shadow: boolean;
}

/** Screenshot + device frame composited into one plate, then warped in 3D. */
export function paintDevice(ctx: CanvasRenderingContext2D, o: DeviceOpts): void {
  const w = o.width;
  const h = w * o.aspect;

  if (o.podium) paintPodiumBack(ctx, o, w, h);

  const plate = document.createElement('canvas');
  plate.width = Math.round(w * 1.6);
  plate.height = Math.round(h * 1.6);
  const pctx = plate.getContext('2d');
  if (!pctx) return;
  pctx.scale(1.6, 1.6);

  const inset = w * o.insetRatio;
  const radius = w * o.radiusRatio;
  const iw = w - inset * 2;
  const ih = h - inset * 2;

  pctx.save();
  roundRect(pctx, inset, inset, iw, ih, radius);
  pctx.clip();
  pctx.fillStyle = '#04060a';
  pctx.fillRect(0, 0, w, h);

  // Compose the screen as [band][capture][band]: the capture is translated and
  // uniformly scaled, never cropped except through rows it leaves empty.
  const fit = fitScreen(o.profile, {
    screenAspect: o.screenAspect,
    cutoutBottom: o.cutoutBottom,
    homeBottom: o.homeBottom,
  }, o.chrome);
  const bandH = ih * fit.bandTop;
  const margin = iw * Math.min(0.04, Math.max(0, o.screenInset));

  pctx.save();
  roundRect(pctx, inset, inset, iw, ih, radius);
  pctx.clip();
  pctx.fillStyle = '#04060a';
  pctx.fillRect(0, 0, w, h);

  const gw = iw - margin * 2;
  const gh = ih - margin * 2;
  const gx = inset + margin;
  const gy = inset + margin;

  if (o.screen && o.screen.naturalWidth) {
    const drawW = gw * fit.scale;
    const drawH = gw * o.profile.aspect * fit.scale;
    const dx = gx + gw * fit.gutter;
    const dy = gy + bandH;

    pctx.save();
    roundRect(pctx, inset, inset, iw, ih, radius);
    pctx.clip();

    // band and gutters come from the capture's own edge strip, never a colour
    if (bandH > 0) fillFromStrip(pctx, o.screen, gx, gy, gw, bandH, 'top');
    if (fit.gutter > 0) {
      fillFromStrip(pctx, o.screen, gx, dy, gw * fit.gutter, drawH, 'left');
      fillFromStrip(pctx, o.screen, dx + drawW, dy, gw * fit.gutter, drawH, 'right');
    }

    pctx.drawImage(o.screen, dx, dy, drawW, drawH);
    if (fit.gutterBottom > 0) {
      fillFromStrip(pctx, o.screen, gx, dy + drawH, gw, ih * fit.gutterBottom + inset, 'bottom');
    }
    pctx.restore();

    if (fit.drawBar) {
      paintStatusBar(pctx, {
        x: gx,
        y: gy,
        w: gw,
        h: bandH,
        ink: '#ffffff',
        font: 'system-ui, -apple-system, sans-serif',
      });
    }
    if (fit.drawHome) {
      paintHomeBar(pctx, gx, gy + gh - gh * o.homeBottom, gw, '#ffffff');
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
  warpPlate(ctx, plate, quad);

  if (o.podium) paintPodiumFront(ctx, o, w, h);
}

/** Fills a reserved rect from the capture's own edge strip: same pixels, stretched. */
function fillFromStrip(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  edge: 'top' | 'bottom' | 'left' | 'right',
): void {
  if (w <= 0 || h <= 0) return;
  const sw = img.naturalWidth;
  const sh = img.naturalHeight;
  const band = Math.max(3, Math.min(40, Math.round(0.015 * sh)));
  ctx.save();
  if (edge === 'top' || edge === 'bottom') {
    const sy = edge === 'top' ? 0 : sh - band;
    ctx.drawImage(img, 0, sy, sw, band, x, y, w, h);
    ctx.filter = `blur(${Math.max(1, Math.round(h * 0.08))}px)`;
    ctx.drawImage(img, 0, sy, sw, band, x, y, w, h);
  } else {
    const column = Math.max(3, Math.min(40, Math.round(0.015 * sw)));
    const sx = edge === 'left' ? 0 : sw - column;
    ctx.drawImage(img, sx, 0, column, sh, x, y, w, h);
    ctx.filter = `blur(${Math.max(1, Math.round(w * 0.08))}px)`;
    ctx.drawImage(img, sx, 0, column, sh, x, y, w, h);
  }
  ctx.restore();
}

function podiumGeometry(o: DeviceOpts, w: number, h: number) {
  const rx = w * 0.68;
  const ry = w * 0.105;
  const depth = w * 0.16;
  // The phone's base sits slightly above the cap centre, so the cap's front rim
  // crosses it a little and the device reads as standing on the podium.
  const capY = o.cy + h * 0.5 + ry * 0.34;
  const rig = lightRig(o.palette);
  return { rx, ry, depth, capY, rig };
}

function paintPodiumBack(ctx: CanvasRenderingContext2D, o: DeviceOpts, w: number, h: number): void {
  const { rx, ry, depth, capY, rig } = podiumGeometry(o, w, h);

  ctx.save();
  ctx.filter = `blur(${Math.round(w * 0.05)}px)`;
  ctx.fillStyle = 'rgba(15,23,42,0.16)';
  ctx.beginPath();
  ctx.ellipse(o.cx, capY + depth + ry * 0.5, rx * 1.02, ry * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.filter = 'none';

  // Cylinder wall: the rig's base gradient, settling toward the base.
  const wall = baseGradient(ctx, { x: o.cx - rx, y: capY, w: rx * 2, h: depth + ry }, rig);
  ctx.fillStyle = wall;
  ctx.beginPath();
  ctx.ellipse(o.cx, capY + depth, rx, ry, 0, 0, Math.PI);
  ctx.lineTo(o.cx - rx, capY);
  ctx.ellipse(o.cx, capY, rx, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fill();

  // The cap, visibly a surface the phone can sit on.
  const cap = baseGradient(ctx, { x: o.cx - rx, y: capY - ry, w: rx * 2, h: ry * 2 }, rig);
  ctx.fillStyle = cap;
  ctx.beginPath();
  ctx.ellipse(o.cx, capY, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = Math.max(1, w * 0.0022);
  ctx.stroke();

  // Contact shadow where the phone meets the cap: the rig's occlusion layer.
  const baseBox: Box = { x: o.cx - w * 0.52, y: capY - ry * 1.4, w: w * 1.04, h: ry * 2.6 };
  occlusion(ctx, baseBox, 0.72);
  bounce(ctx, baseBox, rig);
  highlight(ctx, { x: o.cx - rx, y: capY - ry, w: rx * 2, h: ry * 2 }, rig, 0.42);
  ctx.restore();
}

/** The front rim of the cap, drawn over the phone so its base sits behind it. */
function paintPodiumFront(ctx: CanvasRenderingContext2D, o: DeviceOpts, w: number, h: number): void {
  const { rx, ry, capY, rig } = podiumGeometry(o, w, h);
  ctx.save();
  const lip = baseGradient(ctx, { x: o.cx - rx, y: capY, w: rx * 2, h: ry }, rig);
  ctx.fillStyle = lip;
  ctx.beginPath();
  ctx.ellipse(o.cx, capY, rx, ry, 0, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = Math.max(1, w * 0.002);
  ctx.beginPath();
  ctx.ellipse(o.cx, capY, rx, ry, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();
}
