import type { Palette } from '../palette.ts';
import { tiltedQuad } from './homography.ts';
import { warpPlate } from './warp.ts';
import { roundRect } from './draw-brand.ts';
import { paintHomeBar, paintStatusBar } from './draw-status-bar.ts';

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
  statusBar: boolean;
  /** Paints the cutout's safe-area band and moves the content below it. */
  safeAreaBand: boolean;
  cutout: 'island' | 'hole' | 'none';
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

  // A real capture never has app content under the island: the app respects the
  // safe area. With the band on, the content starts below the cutout instead.
  const bandH =
    o.safeAreaBand && o.cutout !== 'none' ? ih * (o.cutout === 'hole' ? 0.059 : 0.062) : 0;

  // The screenshot sits inside the glass by a margin. The status bar and home
  // indicator are overlays on top of it, the way a real phone shows them: the
  // app's own content runs underneath, it is not carved out of the layout.
  const margin = iw * Math.min(0.04, Math.max(0, o.screenInset));
  if (o.screen && o.screen.naturalWidth && iw - margin * 2 > 8 && ih - margin * 2 > 8) {
    const sw = o.screen.naturalWidth;
    const sh = o.screen.naturalHeight;
    const gw = iw - margin * 2;
    const gh = ih - margin * 2 - bandH;
    const gx = inset + margin;
    const gy = inset + margin + bandH;
    const inner = Math.max(4, radius - margin * 0.6);

    pctx.save();
    roundRect(pctx, gx, gy, gw, gh, inner);
    pctx.clip();
    const scale = Math.max(gw / sw, gh / sh);
    pctx.drawImage(o.screen, gx + (gw - sw * scale) / 2, gy + (gh - sh * scale) / 2, sw * scale, sh * scale);
    pctx.restore();

    if (bandH > 0) {
      const tone = edgeColour(pctx, gx, gy + gh * 0.01, gw);
      pctx.save();
      roundRect(pctx, inset, inset, iw, bandH + inset * 0.5, radius);
      pctx.clip();
      pctx.fillStyle = tone.css;
      pctx.fillRect(inset, inset, iw, bandH + inset * 0.5);
      pctx.restore();
    }

    if (o.statusBar) {
      const top = edgeColour(pctx, gx, gy + gh * 0.02, gw);
      const bottom = edgeColour(pctx, gx, gy + gh * 0.975, gw);
      paintStatusBar(pctx, {
        x: gx,
        y: gy,
        w: gw,
        ink: top.dark ? '#ffffff' : '#0b1220',
        font: 'system-ui, -apple-system, sans-serif',
      });
      paintHomeBar(pctx, gx, gy + gh - gh * 0.0195, gw, bottom.dark ? '#ffffff' : '#0b1220');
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

function podiumGeometry(o: DeviceOpts, w: number, h: number) {
  const rx = w * 0.68;
  const ry = w * 0.105;
  const depth = w * 0.16;
  // The phone's base sits slightly above the cap centre, so the cap's front rim
  // crosses it a little and the device reads as standing on the podium.
  const capY = o.cy + h * 0.5 + ry * 0.34;
  const base = mix(o.palette.primarySoft, '#ffffff', 0.3);
  const lip = mix(o.palette.primarySoft, '#ffffff', 0.12);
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

  // Contact shadow where the phone meets the cap.
  ctx.filter = `blur(${Math.round(w * 0.018)}px)`;
  ctx.fillStyle = 'rgba(15,23,42,0.34)';
  ctx.beginPath();
  ctx.ellipse(o.cx, capY - ry * 0.1, w * 0.36, ry * 0.62, 0, 0, Math.PI * 2);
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
