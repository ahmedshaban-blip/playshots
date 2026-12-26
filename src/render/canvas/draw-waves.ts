import type { Palette } from '../palette.ts';
import { lightRig } from './shading.ts';

/** Bright studio top, layered 3D waves and spheres underneath. */
export function paintWaves(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: Palette,
  /** a banner keeps one whole column clear for the copy, so the decor moves aside */
  banner?: { rtl: boolean },
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  sky.addColorStop(0, '#ffffff');
  sky.addColorStop(0.55, mix(p.pastel, '#ffffff', 0.55));
  sky.addColorStop(1, p.pastel);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  ribbon(ctx, w, h, p, 0.52, 0.42, p.primarySoft, 0.55);
  ribbon(ctx, w, h, p, 0.66, 0.55, p.primary, 0.3);
  ribbon(ctx, w, h, p, 0.84, 0.7, p.primarySoft, 0.42);

  if (banner) {
    // the copy owns one half of a banner, so the spheres stay on the phone's side
    const away = (frac: number) => (banner.rtl ? frac : 1 - frac);
    sphere(ctx, w * away(0.12), h * 0.78, w * 0.13, p.primarySoft);
    sphere(ctx, w * away(1.02), h * 1.05, w * 0.09, p.primary);
  } else {
    sphere(ctx, w * 0.82, h * 0.62, w * 0.16, p.primarySoft);
    sphere(ctx, w * 0.12, h * 0.86, w * 0.12, p.primary);
    sphere(ctx, w * 0.9, h * 0.9, w * 0.08, p.primarySoft);
  }

  const vignette = ctx.createLinearGradient(0, h * 0.72, 0, h);
  vignette.addColorStop(0, 'rgba(255,255,255,0)');
  vignette.addColorStop(1, 'rgba(255,255,255,0.28)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, h * 0.72, w, h * 0.28);
}

function ribbon(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: Palette,
  yTop: number,
  yBottom: number,
  color: string,
  alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  const g = ctx.createLinearGradient(0, h * yTop, w, h * yBottom);
  g.addColorStop(0, mix(color, '#ffffff', 0.55));
  g.addColorStop(1, color);
  ctx.fillStyle = g;
  ctx.filter = `blur(${Math.round(w * 0.03)}px)`;
  ctx.beginPath();
  ctx.moveTo(-w * 0.1, h);
  ctx.bezierCurveTo(w * 0.12, h * (yTop - 0.06), w * 0.62, h * (yTop + 0.12), w * 1.1, h * (yBottom - 0.1));
  ctx.lineTo(w * 1.1, h * 1.05);
  ctx.lineTo(-w * 0.1, h * 1.05);
  ctx.closePath();
  ctx.fill();
  ctx.filter = 'none';
  ctx.restore();
  void p;
}

function sphere(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  const rig = lightRig({ primary: color, primarySoft: color, pastel: color, ink: color, muted: color });
  const g = ctx.createRadialGradient(cx + rig.kx * r * 0.5, cy + rig.ky * r * 0.5, r * 0.05, cx, cy, r * 1.04);
  g.addColorStop(0, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.42, mix(color, '#ffffff', 0.3));
  g.addColorStop(0.82, color);
  g.addColorStop(1, mix(color, '#0b1a20', 0.18));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
}

export function mix(a: string, b: string, t: number): string {
  const pa = parse(a);
  const pb = parse(b);
  if (!pa || !pb) return a;
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function parse(color: string): [number, number, number] | null {
  const hex = color.trim();
  if (hex.startsWith('#')) {
    const s = hex.slice(1);
    const n = s.length === 3 ? s.split('').map((c) => c + c).join('') : s;
    return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
  }
  const hslMatch = hex.match(/hsl\(\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%\s*\)/i);
  if (hslMatch) {
    const h = Number(hslMatch[1]) / 360;
    const s = Number(hslMatch[2]) / 100;
    const l = Number(hslMatch[3]) / 100;
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const hue = (tt: number): number => {
      let t = tt;
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    return [Math.round(hue(h + 1 / 3) * 255), Math.round(hue(h) * 255), Math.round(hue(h - 1 / 3) * 255)];
  }
  const rgbMatch = hex.match(/rgb\((\d+),(\d+),(\d+)\)/);
  if (rgbMatch) return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
  return null;
}
