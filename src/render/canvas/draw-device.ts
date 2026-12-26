import type { Palette } from '../palette.ts';
import { tiltedQuad } from './homography.ts';
import { warpPlate } from './warp.ts';
import { roundRect } from './draw-brand.ts';
import { paintHomeBar, paintStatusBar } from './draw-status-bar.ts';
import { fitScreen, type Chrome } from '../../domain/rules/screen-fit.ts';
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
  const base = mix(o.palette.primary, '#ffffff', 0.66);
  const lip = mix(o.palette.primary, '#ffffff', 0.5);
  return { rx, ry, depth, capY, base, lip };
}

function paintPodiumBack(ctx: CanvasRenderingContext2D, o: DeviceOpts, w: number, h: number): void {
  const { rx, ry, depth, capY, base, lip } = podiumGeometry(o, w, h);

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

  // Contact shadow where the phone meets the cap: wide, soft, and under the base.
  ctx.filter = `blur(${Math.round(w * 0.035)}px)`;
  ctx.fillStyle = 'rgba(23,58,54,0.6)';
  ctx.beginPath();
  ctx.ellipse(o.cx, capY - ry * 0.04, w * 0.52, ry * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The front rim of the cap, drawn over the phone so its base sits behind it. */
function paintPodiumFront(ctx: CanvasRenderingContext2D, o: DeviceOpts, w: number, h: number): void {
  const { rx, ry, capY, base } = podiumGeometry(o, w, h);
  ctx.save();
  const lip = ctx.createLinearGradient(0, capY, 0, capY + ry);
  lip.addColorStop(0, mix(base, '#ffffff', 0.28));
  lip.addColorStop(1, shade(base, 0.94));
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
