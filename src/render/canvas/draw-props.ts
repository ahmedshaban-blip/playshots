import type { Geometry, StudioTheme } from '../../domain/model/types.ts';
import { withAlpha } from './draw-background.ts';

function rng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

interface Spot {
  x: number;
  y: number;
  r: number;
  kind: 'sphere' | 'box' | 'ring' | 'pill';
  tone: number;
}

const LAYOUT: [number, number, number][] = [
  [0.1, 0.14, 0.13],
  [0.9, 0.2, 0.1],
  [0.06, 0.55, 0.09],
  [0.95, 0.62, 0.12],
  [0.14, 0.9, 0.11],
  [0.86, 0.92, 0.13],
  [0.02, 0.34, 0.06],
  [0.99, 0.4, 0.07],
  [0.5, 0.03, 0.07],
];

/** Soft "clay" 3D props around the edges — the no-API fallback for the AI props. */
export function paintProps(ctx: CanvasRenderingContext2D, geo: Geometry, theme: StudioTheme, seed = 7): void {
  const rand = rng(seed + Math.round(theme.bg2.length * 31));
  const spots: Spot[] = LAYOUT.map(([x, y, r], i) => ({
    x: x * geo.w,
    y: y * geo.h,
    r: r * Math.min(geo.w, geo.h * 0.62),
    kind: (['sphere', 'box', 'ring', 'pill'] as const)[i % 4],
    tone: rand(),
  }));

  for (const spot of spots) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = spot.r * 0.5;
    ctx.shadowOffsetY = spot.r * 0.16;
    const base = spot.tone > 0.55 ? theme.accent : '#ffffff';
    if (spot.kind === 'sphere') sphere(ctx, spot, base);
    if (spot.kind === 'box') box(ctx, spot, base);
    if (spot.kind === 'ring') ring(ctx, spot, base);
    if (spot.kind === 'pill') pill(ctx, spot, base);
    ctx.restore();
  }
}

function sphere(ctx: CanvasRenderingContext2D, s: Spot, color: string): void {
  const g = ctx.createRadialGradient(s.x - s.r * 0.35, s.y - s.r * 0.4, s.r * 0.1, s.x, s.y, s.r);
  g.addColorStop(0, withAlpha('#ffffff', 0.95));
  g.addColorStop(0.35, withAlpha(color, 0.9));
  g.addColorStop(1, withAlpha(color, 0.18));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
  ctx.fill();
}

function box(ctx: CanvasRenderingContext2D, s: Spot, color: string): void {
  const size = s.r * 1.5;
  const g = ctx.createLinearGradient(s.x - size, s.y - size, s.x + size, s.y + size);
  g.addColorStop(0, withAlpha('#ffffff', 0.85));
  g.addColorStop(0.45, withAlpha(color, 0.8));
  g.addColorStop(1, withAlpha(color, 0.22));
  ctx.fillStyle = g;
  roundRect(ctx, s.x - size / 2, s.y - size / 2, size, size, size * 0.3);
  ctx.fill();
}

function ring(ctx: CanvasRenderingContext2D, s: Spot, color: string): void {
  const g = ctx.createLinearGradient(s.x - s.r, s.y - s.r, s.x + s.r, s.y + s.r);
  g.addColorStop(0, withAlpha('#ffffff', 0.9));
  g.addColorStop(0.6, withAlpha(color, 0.75));
  g.addColorStop(1, withAlpha(color, 0.15));
  ctx.strokeStyle = g;
  ctx.lineWidth = s.r * 0.34;
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.r * 0.86, Math.PI * 0.15, Math.PI * 1.75);
  ctx.stroke();
}

function pill(ctx: CanvasRenderingContext2D, s: Spot, color: string): void {
  const w = s.r * 2.1;
  const h = s.r * 0.95;
  const g = ctx.createLinearGradient(s.x, s.y - h, s.x, s.y + h);
  g.addColorStop(0, withAlpha('#ffffff', 0.8));
  g.addColorStop(1, withAlpha(color, 0.28));
  ctx.fillStyle = g;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(-0.42);
  roundRect(ctx, -w / 2, -h / 2, w, h, h / 2);
  ctx.fill();
  ctx.restore();
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
