import type { Box } from '../../domain/rules/stage-transform.ts';

/**
 * A text block the user added to a shot.
 *
 * It is drawn with the headline's face and size, because it came from the headline
 * or from the lockup and it should look like the page it was copied from. It wraps
 * to the width it is given and returns the box it painted, so the frame, the tap
 * and the pill land on the ink rather than on a second guess at it.
 */
export function measureFreeText(
  ctx: CanvasRenderingContext2D,
  o: {
    text: string;
    x: number;
    y: number;
    size: number;
    lineHeight: number;
    font: string;
    weight?: string;
    color: string;
    maxWidth: number;
    rtl: boolean;
  },
): { box: Box; lines: string[] } {
  ctx.save();
  ctx.font = `${o.weight ?? 700} ${o.size}px "${o.font}", system-ui, sans-serif`;
  ctx.fillStyle = o.color;
  ctx.textBaseline = 'alphabetic';
  const words = o.text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > o.maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width), 0);
  ctx.restore();
  const width = Math.max(1, Math.round(widest));
  return {
    box: { left: o.x, top: o.y, right: o.x + width, bottom: o.y + Math.round(o.lineHeight * Math.max(1, lines.length)) },
    lines,
  };
}

/** The ink itself, painted where it was measured. */
export function drawFreeText(
  ctx: CanvasRenderingContext2D,
  o: { x: number; y: number; size: number; lineHeight: number; font: string; weight?: string; color: string; rtl: boolean },
  m: { box: Box; lines: string[] },
): void {
  ctx.save();
  ctx.font = `${o.weight ?? 700} ${o.size}px "${o.font}", system-ui, sans-serif`;
  ctx.fillStyle = o.color;
  ctx.textAlign = o.rtl ? 'right' : 'left';
  const anchor = o.rtl ? m.box.right : o.x;
  m.lines.forEach((text, i) => {
    // the baseline sits one ascent below the line's top, so the box starts where the ink does
    ctx.fillText(text, anchor, o.y + o.lineHeight * (i + 0.8));
  });
  ctx.restore();
}
