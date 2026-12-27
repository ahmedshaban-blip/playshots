import type { Palette } from '../palette.ts';
import { roundRect } from './draw-brand.ts';

export interface HeadlineOpts {
  /** the column the headline owns: it never grows outside it */
  left: number;
  width: number;
  top: number;
  size: number;
  /** the caption already wrapped at `size`, each line at its measured y */
  runs: HeadlineRun[];
  /** the line step the wrap was measured with; the default is the same 1.12 */
  lineHeight?: number;
  /**
   * False while the copy is being edited: the glyphs are the editable element's
   * job then, and the badge still has to sit under the lines the layout measured.
   */
  text?: boolean;
  /** how many lines the layout measured, for when the glyphs are not drawn */
  lines?: number;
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
  /** the design y the line was measured at; the box is built from these */
  y?: number;
  /** the span's own style, when it has one */
  weight?: number;
  tone?: string;
  scale?: number;
  /** the words of a line that mixes styles, each with its own place */
  pieces?: { text: string; weight: number; tone?: string; scale: number; x: number }[];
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

/**
 * Two-line headline: ink first line, primary second line, sub pill.
 *
 * The lines are drawn at the y the layout measured them at, and the box comes
 * back from those same numbers. Measuring once and drawing from that measurement
 * is what keeps the frame on the glyphs: a box computed beside the paint is a
 * second guess, and it is the one that ends up a line short.
 */
export function paintShowcaseHeadline(ctx: CanvasRenderingContext2D, o: HeadlineOpts): HeadlineBox {
  const size = o.size;
  const weight = o.weight || (o.rtl ? 900 : 800);
  const step = o.lineHeight ?? size * 1.12;
  const right = o.left + o.width;
  ctx.save();
  ctx.font = `${weight} ${size}px "${o.font}", system-ui, sans-serif`;
  ctx.textAlign = o.rtl ? 'right' : 'left';
  ctx.textBaseline = 'top';
  ctx.direction = o.rtl ? 'rtl' : 'ltr';
  const anchor = o.rtl ? right : o.left;

  // While the copy is open for editing the DOM layer is the only visible text:
  // the canvas still walks the runs so the badge below them lands where the
  // layout reserved room for it, but it paints no glyphs.
  let y = o.top;
  for (const run of o.runs) {
    const at = run.y ?? y;
    if (o.text !== false) {
      // a span can carry its own weight and size: the line is laid out with them,
      // so it has to be painted with them, or the glyphs do not fill their box
      const inkOf = (tone: string | undefined) =>
        o.color
          ? o.color
          : tone && tone !== 'ink' && tone !== 'accent'
            ? tone
            : tone === 'accent'
              ? o.palette.primary
              : o.palette.ink;
      if (run.pieces && run.pieces.length > 1) {
        // a line that mixes styles is painted word by word, each in its own face
        // and colour, at the offset the layout measured for it
        for (const piece of run.pieces) {
          const pieceSize = size * (piece.scale > 0 ? piece.scale : 1);
          ctx.font = `${piece.weight} ${pieceSize}px "${o.font}", system-ui, sans-serif`;
          ctx.fillStyle = inkOf(piece.tone);
          const x = o.rtl ? right - piece.x : o.left + piece.x;
          ctx.textAlign = o.rtl ? 'right' : 'left';
          ctx.fillText(piece.text, x, at);
        }
      } else {
        const runWeight = run.weight ?? weight;
        const runSize = size * (run.scale && run.scale > 0 ? run.scale : 1);
        ctx.font = `${runWeight} ${runSize}px "${o.font}", system-ui, sans-serif`;
        ctx.fillStyle = inkOf(run.tone);
        ctx.fillText(run.text, anchor, at);
      }
    }
    y = at + step;
  }
  ctx.restore();

  if (o.badge.trim()) subPill(ctx, o, y + step * 0.1);
  // the same badge allowance the layout reserved, so the two boxes are one box
  const badgeH = o.badge.trim() ? size * 0.76 : 0;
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
