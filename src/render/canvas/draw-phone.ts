import type { Geometry, Shot, StudioTheme } from '../../domain/model/types.ts';
import { drawWarped, tiltedQuad } from './homography.ts';
import { roundRect } from './draw-props.ts';

const SUPERSAMPLE = 1.5;

/** Renders the flat phone (body, bezel, notch, screenshot) into its own canvas. */
function flatPhone(screen: HTMLImageElement | null, pw: number, ph: number, radius: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.round(pw * SUPERSAMPLE);
  c.height = Math.round(ph * SUPERSAMPLE);
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.scale(SUPERSAMPLE, SUPERSAMPLE);

  const r = Math.min(radius, pw * 0.2);
  const body = ctx.createLinearGradient(0, 0, pw, ph);
  body.addColorStop(0, '#3a4149');
  body.addColorStop(0.35, '#1b2027');
  body.addColorStop(1, '#0c1014');
  ctx.fillStyle = body;
  roundRect(ctx, 0, 0, pw, ph, r);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = Math.max(1.4, pw * 0.004);
  roundRect(ctx, 0.8, 0.8, pw - 1.6, ph - 1.6, r);
  ctx.stroke();

  const bezel = Math.max(4, pw * 0.022);
  const screenR = r - bezel * 0.7;
  ctx.save();
  roundRect(ctx, bezel, bezel, pw - bezel * 2, ph - bezel * 2, screenR);
  ctx.clip();
  ctx.fillStyle = '#05070a';
  ctx.fillRect(bezel, bezel, pw - bezel * 2, ph - bezel * 2);
  if (screen && screen.naturalWidth) {
    const sw = screen.naturalWidth;
    const sh = screen.naturalHeight;
    const iw = pw - bezel * 2;
    const ih = ph - bezel * 2;
    const scale = Math.max(iw / sw, ih / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    ctx.drawImage(screen, bezel + (iw - dw) / 2, bezel, dw, dh);
  }
  const gloss = ctx.createLinearGradient(0, bezel, pw * 0.7, ph * 0.55);
  gloss.addColorStop(0, 'rgba(255,255,255,0.10)');
  gloss.addColorStop(0.4, 'rgba(255,255,255,0.02)');
  gloss.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gloss;
  ctx.fillRect(bezel, bezel, pw - bezel * 2, ph - bezel * 2);
  ctx.restore();

  const notchW = pw * 0.26;
  const notchH = Math.max(6, pw * 0.038);
  ctx.fillStyle = '#05070a';
  roundRect(ctx, pw / 2 - notchW / 2, bezel * 1.5, notchW, notchH, notchH / 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  const btnW = Math.max(2, pw * 0.006);
  roundRect(ctx, pw - btnW * 1.2, ph * 0.18, btnW, ph * 0.06, btnW);
  ctx.fill();
  roundRect(ctx, pw - btnW * 1.2, ph * 0.27, btnW, ph * 0.09, btnW);
  ctx.fill();
  return c;
}

export function paintPhone(
  ctx: CanvasRenderingContext2D,
  geo: Geometry,
  shot: Shot,
  theme: StudioTheme,
  screen: HTMLImageElement | null,
): void {
  const { phone } = geo;
  const quad = tiltedQuad(phone.cx, phone.cy, phone.w, phone.h, shot.tilt);

  if (theme.showShadow) {
    ctx.save();
    ctx.filter = `blur(${Math.round(phone.w * 0.07)}px)`;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(phone.cx, phone.cy + phone.h * 0.5, phone.w * 0.42, phone.h * 0.035, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.filter = 'none';
  }

  const flat = flatPhone(screen, phone.w, phone.h, geo.radius);
  drawWarped(ctx, flat, quad);
}
