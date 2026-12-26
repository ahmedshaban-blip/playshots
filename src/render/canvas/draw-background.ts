import type { Geometry, StudioTheme } from '../../domain/model/types.ts';

function mix(a: string, b: string, t: number): string {
  const pa = hex(a);
  const pb = hex(b);
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function hex(color: string): [number, number, number] {
  const s = color.replace('#', '');
  const n = s.length === 3 ? s.split('').map((c) => c + c).join('') : s;
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
}

/** Base gradient + accent glows. Always painted first, so AI art can sit on top. */
export function paintGradient(ctx: CanvasRenderingContext2D, geo: Geometry, theme: StudioTheme): void {
  const { w, h } = geo;
  const g = ctx.createLinearGradient(0, 0, w * 0.6, h);
  g.addColorStop(0, theme.bg1);
  g.addColorStop(0.55, mix(theme.bg1, theme.bg2, 0.72));
  g.addColorStop(1, theme.bg2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  glow(ctx, w * 0.12, h * 0.16, w * 0.55, theme.accent, 0.2);
  glow(ctx, w * 0.92, h * 0.78, w * 0.6, theme.accent, 0.14);
  glow(ctx, w * 0.5, h * 0.02, w * 0.7, '#ffffff', 0.06);
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, withAlpha(color, alpha));
  g.addColorStop(1, withAlpha(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

export function withAlpha(color: string, alpha: number): string {
  if (color.startsWith('#')) {
    const [r, g, b] = hex(color);
    return `rgba(${r},${g},${b},${alpha})`;
  }
  return color;
}

/** Cover-fit draw: fills the frame, keeps the source aspect, crops the overflow. */
export function drawCover(ctx: CanvasRenderingContext2D, img: CanvasImageSource, w: number, h: number, dy = 0): void {
  const iw = Number((img as HTMLImageElement).naturalWidth || (img as HTMLCanvasElement).width);
  const ih = Number((img as HTMLImageElement).naturalHeight || (img as HTMLCanvasElement).height);
  if (!iw || !ih) return;
  const scale = Math.max(w / iw, h / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2 + dy, dw, dh);
}

/** Keeps the headline readable over a busy AI background. */
export function paintScrim(ctx: CanvasRenderingContext2D, geo: Geometry, strength = 1): void {
  const g = ctx.createLinearGradient(0, 0, 0, geo.h * 0.52);
  g.addColorStop(0, `rgba(0,0,0,${0.34 * strength})`);
  g.addColorStop(0.55, `rgba(0,0,0,${0.12 * strength})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, geo.w, geo.h * 0.5);
}
