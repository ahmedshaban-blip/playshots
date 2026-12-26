import type { Palette } from '../palette.ts';
import { roundRect } from './draw-brand.ts';

export interface HeadlineOpts {
  right: number;
  top: number;
  maxWidth: number;
  caption: string;
  accent: string;
  badge: string;
  palette: Palette;
  font: string;
  rtl: boolean;
  size: number;
}

function splitHeadline(caption: string, accent: string): [string, string] {
  const lines = caption.split(/\n|\|/).map((l) => l.trim()).filter(Boolean);
  if (lines.length > 1) return [lines[0], lines.slice(1).join(' ')];
  const text = caption.trim();
  const needle = accent.trim();
  if (needle) {
    const at = text.toLowerCase().indexOf(needle.toLowerCase());
    if (at > 0) return [text.slice(0, at).trim(), text.slice(at).trim()];
  }
  return [text, ''];
}

/** Two-line headline: ink first line, primary second line, burst strokes, sub pill. */
export function paintShowcaseHeadline(ctx: CanvasRenderingContext2D, o: HeadlineOpts): void {
  const [line1, line2] = splitHeadline(o.caption, o.accent);
  const size = o.size;
  const weight = o.rtl ? 900 : 800;
  ctx.save();
  ctx.textAlign = o.rtl ? 'right' : 'left';
  ctx.textBaseline = 'top';
  ctx.direction = o.rtl ? 'rtl' : 'ltr';
  ctx.font = `${weight} ${size}px "${o.font}", system-ui, sans-serif`;
  const anchor = o.rtl ? o.right : o.right - o.maxWidth;
  ctx.textAlign = o.rtl ? 'right' : 'left';

  ctx.save();
  if (o.rtl) ctx.beginPath(), ctx.rect(o.right - o.maxWidth, o.top - size, o.maxWidth, size * 4), ctx.clip();
  else ctx.beginPath(), ctx.rect(o.right - o.maxWidth, o.top - size, o.maxWidth, size * 4), ctx.clip();
  const fits = wrap(ctx, line1, o.maxWidth).length + (line2 ? wrap(ctx, line2, o.maxWidth).length : 0);
  if (fits > 2) {
    const smaller = Math.round(size * 0.86);
    ctx.font = `${weight} ${smaller}px "${o.font}", system-ui, sans-serif`;
  }
  const step = ctx.font.includes(`${size}px`) ? size : Math.round(size * 0.86);

  let y = o.top;
  for (const [text, color] of [
    [line1, o.palette.ink],
    [line2, o.palette.primary],
  ] as [string, string][]) {
    if (!text) continue;
    ctx.fillStyle = color;
    for (const piece of wrap(ctx, text, o.maxWidth)) {
      ctx.fillText(piece, anchor, y);
      y += step * 1.12;
    }
  }

  ctx.restore();
  burst(ctx, o, size);
  if (o.badge.trim()) subPill(ctx, o, y + step * 0.1);
  ctx.restore();
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let line = '';
  for (const word of words) {
    const probe = line ? `${line} ${word}` : word;
    if (ctx.measureText(probe).width > maxWidth && line) {
      out.push(line);
      line = word;
    } else {
      line = probe;
    }
  }
  if (line) out.push(line);
  return out;
}

function burst(ctx: CanvasRenderingContext2D, o: HeadlineOpts, size: number): void {
  const x = o.rtl ? o.right - size * 1.2 : o.right + size * 0.5;
  ctx.save();
  ctx.strokeStyle = o.palette.primary;
  ctx.lineCap = 'round';
  ctx.lineWidth = size * 0.075;
  for (let i = 0; i < 3; i++) {
    const offset = i * size * 0.22;
    ctx.globalAlpha = 0.9 - i * 0.22;
    ctx.beginPath();
    ctx.moveTo(x - offset, o.top - size * 1.02 + offset);
    ctx.lineTo(x - offset - size * 0.3, o.top - size * 1.32 + offset);
    ctx.stroke();
  }
  ctx.restore();
}

function subPill(ctx: CanvasRenderingContext2D, o: HeadlineOpts, y: number): void {
  const size = o.size * 0.3;
  ctx.font = `700 ${size}px "${o.font}", system-ui, sans-serif`;
  const text = o.badge.trim();
  const padX = size * 1.1;
  const width = ctx.measureText(text).width + padX * 2;
  const height = size * 2.2;
  const x = o.rtl ? o.right - width : o.right - o.maxWidth;
  ctx.fillStyle = o.palette.pastel;
  roundRect(ctx, x, y, width, height, height / 2);
  ctx.fill();
  ctx.fillStyle = o.palette.ink;
  ctx.textAlign = o.rtl ? 'right' : 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, o.rtl ? x + width - padX : x + padX, y + height / 2 + size * 0.05);
  ctx.textBaseline = 'top';
}
