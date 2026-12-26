import type { Palette } from '../palette.ts';
import { roundRect } from './draw-brand.ts';

export interface HeadlineOpts {
  /** the column the headline owns: it never grows outside it */
  left: number;
  width: number;
  top: number;
  size: number;
  /** the caption already wrapped at `size` */
  runs: HeadlineRun[];
  caption: string;
  accent: string;
  badge: string;
  palette: Palette;
  font: string;
  rtl: boolean;
  /** his own weight and colour, when he has set them */
  weight?: number;
  color?: string;
}

export interface HeadlineRun {
  text: string;
  /** true = ink first line, false = primary second line */
  ink: boolean;
}

export interface HeadlineBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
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

/** Wraps the caption into the headline's column at one size. */
export function headlineRuns(
  ctx: CanvasRenderingContext2D,
  o: { caption: string; accent: string; width: number; size: number; font: string; rtl: boolean },
): HeadlineRun[] {
  const weight = o.rtl ? 900 : 800;
  ctx.save();
  ctx.font = `${weight} ${o.size}px "${o.font}", system-ui, sans-serif`;
  const [line1, line2] = splitHeadline(o.caption, o.accent);
  const runs: HeadlineRun[] = [];
  for (const piece of wrap(ctx, line1, o.width)) runs.push({ text: piece, ink: true });
  for (const piece of wrap(ctx, line2, o.width)) runs.push({ text: piece, ink: false });
  ctx.restore();
  return runs;
}

/** Two-line headline: ink first line, primary second line, sub pill. */
export function paintShowcaseHeadline(ctx: CanvasRenderingContext2D, o: HeadlineOpts): HeadlineBox {
  const size = o.size;
  const weight = o.weight || (o.rtl ? 900 : 800);
  const step = size * 1.12;
  const right = o.left + o.width;
  ctx.save();
  ctx.font = `${weight} ${size}px "${o.font}", system-ui, sans-serif`;
  ctx.textAlign = o.rtl ? 'right' : 'left';
  ctx.textBaseline = 'top';
  ctx.direction = o.rtl ? 'rtl' : 'ltr';
  const anchor = o.rtl ? right : o.left;

  let y = o.top;
  for (const run of o.runs) {
    ctx.fillStyle = o.color ? o.color : run.ink ? o.palette.ink : o.palette.primary;
    ctx.fillText(run.text, anchor, y);
    y += step;
  }
  ctx.restore();

  if (o.badge.trim()) subPill(ctx, o, y + step * 0.1);
  const badgeH = o.badge.trim() ? size * 0.3 * 2.2 + step * 0.1 : 0;
  return { left: o.left, top: o.top, right, bottom: y + badgeH };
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

function subPill(ctx: CanvasRenderingContext2D, o: HeadlineOpts, y: number): void {
  const text = o.badge.trim();
  const base = o.size * 0.3;
  ctx.font = `700 ${base}px "${o.font}", system-ui, sans-serif`;
  const padFor = (s: number) => s * 1.1;
  // the pill lives in the headline's column too, so its text shrinks to fit it
  let size = base;
  let textWidth = ctx.measureText(text).width;
  if (textWidth + padFor(size) * 2 > o.width) {
    size = Math.max(o.size * 0.2, size * (o.width - padFor(size) * 2) / Math.max(1, textWidth));
    ctx.font = `700 ${size}px "${o.font}", system-ui, sans-serif`;
    textWidth = ctx.measureText(text).width;
  }
  const padX = padFor(size);
  const width = Math.min(o.width, textWidth + padX * 2);
  const height = size * 2.2;
  const right = o.left + o.width;
  const x = o.rtl ? right - width : o.left;
  ctx.fillStyle = o.palette.pastel;
  roundRect(ctx, x, y, width, height, height / 2);
  ctx.fill();
  ctx.fillStyle = o.palette.ink;
  ctx.textAlign = o.rtl ? 'right' : 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, o.rtl ? x + width - padX : x + padX, y + height / 2 + size * 0.05);
  ctx.textBaseline = 'top';
}
