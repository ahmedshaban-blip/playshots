import type { Palette } from '../palette.ts';
import { ellipsize, sizeToFit } from '../../domain/rules/copy-layout.ts';

/**
 * Corner lockup: icon tile, app name under it, tagline below. Sizes are
 * multiples of the canvas width so every Play size follows the same spec, and
 * the lockup mirrors to the right edge for Arabic output.
 */
export interface BrandOpts {
  padX: number;
  canvasW: number;
  /** where the tile sits; omitted means the portrait corner at `padX` */
  left?: number;
  top?: number;
  /** multiplier on the lockup's own type and tile sizes; 1 is the portrait spec */
  scale?: number;
  /** the column the lockup owns: the name and tagline are shrunk to fit it */
  maxWidth: number;
  name: string;
  tagline: string;
  taglineWeight?: number;
  taglineColor?: string;
  icon: HTMLImageElement | null;
  palette: Palette;
  latinFont: string;
  arabicFont: string;
  rtl: boolean;
}

/** The ink box the lockup actually covers, so the caller can reserve the rest. */
export interface BrandBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function paintBrand(ctx: CanvasRenderingContext2D, o: BrandOpts): BrandBox {
  const scale = o.scale ?? 1;
  // every size in the lockup is a fraction of the canvas width, so one factor
  // shrinks the whole block for a short, wide canvas
  const frac = (v: number) => Math.round(o.canvasW * v * scale);
  const side = Math.round(o.canvasW * 0.1444 * scale);
  const x = o.left ?? (o.rtl ? o.canvasW - o.padX - side : o.padX);
  const y = o.top ?? o.padX;
  const ink = '#0F172A';

  ctx.save();
  // soft, blurred drop shadow drawn on its own so the tile never sits on a hard shape
  ctx.save();
  ctx.filter = `blur(${Math.round(side * 0.09)}px)`;
  ctx.fillStyle = 'rgba(15,23,42,0.18)';
  roundRect(ctx, x + side * 0.02, y + side * 0.08, side, side, side * 0.22);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, x, y, side, side, side * 0.22);
  ctx.fill();
  if (o.icon) {
    ctx.save();
    roundRect(ctx, x, y, side, side, side * 0.22);
    ctx.clip();
    ctx.drawImage(o.icon, x, y, side, side);
    ctx.restore();
  } else {
    ctx.fillStyle = o.palette.primary;
    roundRect(ctx, x, y, side, side, side * 0.22);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(side * 0.46)}px "${o.latinFont}", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((o.name.trim()[0] ?? 'A').toUpperCase(), x + side / 2, y + side * 0.54);
  }
  ctx.restore();

  // Latin name: one weight up from the body, tracked to the reference ratio. The
  // lockup owns a column, so the name shrinks (then truncates) rather than running
  // into the headline's column.
  const tracking = frac(0.0012);
  const baseName = frac(0.0611);
  const name = o.name.trim() || 'App name';
  const nameFont = (size: number) => `800 ${size}px "${o.latinFont}", system-ui, sans-serif`;
  ctx.save();
  ctx.font = nameFont(baseName);
  const trackedWidth = (size: number, text: string) => {
    ctx.font = nameFont(size);
    return ctx.measureText(text).width + tracking * text.length;
  };
  const nameSize = sizeToFit(baseName, o.maxWidth, frac(0.042), (size) =>
    trackedWidth(size, name),
  );
  const nameText = ellipsize(name, o.maxWidth, (text) => trackedWidth(nameSize, text));
  // The baseline has to clear the name's own cap height, or the wordmark sits on
  // the icon's bottom edge. The gap is a fraction of the canvas, so it holds at any
  // icon size, and it is vertical, so LTR and RTL share it.
  const baseline = y + side + frac(0.030) + Math.round(nameSize * 0.72);
  ctx.fillStyle = ink;
  ctx.font = nameFont(nameSize);
  ctx.textAlign = o.rtl ? 'right' : 'left';
  ctx.textBaseline = 'alphabetic';
  const nameX = o.rtl ? o.canvasW - o.padX : o.padX;
  const nameWidth = trackedWidth(nameSize, nameText);
  withTracking(ctx, tracking, () => ctx.fillText(nameText, nameX, baseline));
  ctx.restore();

  const box: BrandBox = {
    left: o.rtl ? o.canvasW - o.padX - nameWidth : o.padX,
    top: y,
    right: o.rtl ? o.canvasW - o.padX : o.padX + nameWidth,
    bottom: baseline,
  };
  if (!o.tagline.trim()) return box;

  const baseTag = frac(0.0315);
  // Same weight and same ink as the name by default: the tagline is the name's
  // second line, not a caption in another colour.
  const tagWeight = o.taglineWeight || 700;
  const tagFont = (size: number) => `${tagWeight} ${size}px "${o.arabicFont}", system-ui, sans-serif`;
  ctx.save();
  ctx.font = tagFont(baseTag);
  const tagSize = sizeToFit(baseTag, o.maxWidth, frac(0.022), (size) => {
    ctx.font = tagFont(size);
    return ctx.measureText(o.tagline.trim()).width;
  });
  ctx.font = tagFont(tagSize);
  const tagText = ellipsize(o.tagline.trim(), o.maxWidth, (text) => {
    ctx.font = tagFont(tagSize);
    return ctx.measureText(text).width;
  });
  const tagWidth = ctx.measureText(tagText).width;
  const tagTop = baseline + frac(0.0204);
  ctx.fillStyle = o.taglineColor || ink;
  ctx.textAlign = o.rtl ? 'right' : 'left';
  ctx.direction = o.rtl ? 'rtl' : 'ltr';
  ctx.textBaseline = 'top';
  ctx.fillText(tagText, o.rtl ? o.canvasW - o.padX : o.padX, tagTop);
  ctx.restore();

  return {
    left: Math.min(box.left, o.rtl ? o.canvasW - o.padX - tagWidth : o.padX),
    top: box.top,
    right: Math.max(box.right, o.rtl ? o.canvasW - o.padX : o.padX + tagWidth),
    bottom: tagTop + tagSize,
  };
}

/** Letter spacing through the canvas when it exists, else glyph by glyph. */
function withTracking(ctx: CanvasRenderingContext2D, px: number, draw: () => void): void {
  const ctxWithSpacing = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
  if ('letterSpacing' in ctxWithSpacing) {
    ctxWithSpacing.letterSpacing = `${px}px`;
    draw();
    ctxWithSpacing.letterSpacing = '0px';
    return;
  }
  draw();
}

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}
