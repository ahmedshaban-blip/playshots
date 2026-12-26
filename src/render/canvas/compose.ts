import type { PlaySize, Shot, StudioTheme } from '../../domain/model/types.ts';
import { geometry } from '../../domain/rules/layout.ts';
import { drawCover, paintGradient, paintScrim } from './draw-background.ts';
import { paintProps } from './draw-props.ts';
import { paintPhone } from './draw-phone.ts';
import { paintHeadline } from './draw-text.ts';

export interface ComposeArgs {
  size: PlaySize;
  shot: Shot;
  theme: StudioTheme;
  screen: HTMLImageElement | null;
  background: HTMLImageElement | null;
  safeZone?: boolean;
}

export function compose(ctx: CanvasRenderingContext2D, args: ComposeArgs): void {
  const { size, shot, theme, screen, background } = args;
  const geo = geometry(size, shot, theme);
  ctx.clearRect(0, 0, geo.w, geo.h);

  paintGradient(ctx, geo, theme);
  if (background) {
    drawCover(ctx, background, geo.w, geo.h);
    paintScrim(ctx, geo, 1);
  }
  if (theme.props === 'local') paintProps(ctx, geo, theme, seedFor(shot.id));
  if (!background) paintScrim(ctx, geo, 0.55);

  paintPhone(ctx, geo, shot, theme, screen);
  paintHeadline(ctx, geo, shot, theme);
  if (args.safeZone) paintSafeZone(ctx, geo);
}

export function renderToCanvas(args: ComposeArgs): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = args.size.w;
  canvas.height = args.size.h;
  const ctx = canvas.getContext('2d');
  if (ctx) compose(ctx, args);
  return canvas;
}

function seedFor(id: string): number {
  let hash = 11;
  for (let i = 0; i < id.length; i++) hash = (hash * 33 + id.charCodeAt(i)) % 99991;
  return hash;
}

function paintSafeZone(ctx: CanvasRenderingContext2D, geo: { w: number; h: number }): void {
  const inset = Math.round(geo.w * 0.06);
  ctx.save();
  ctx.setLineDash([geo.w * 0.018, geo.w * 0.014]);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = Math.max(2, geo.w * 0.003);
  ctx.strokeRect(inset, inset, geo.w - inset * 2, geo.h - inset * 2);
  ctx.restore();
}
