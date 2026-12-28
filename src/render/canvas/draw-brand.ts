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
  /**
   * The line whose field is open on the stage: the canvas stops drawing its
   * glyphs, because the editable element is then the one visible text layer. The
   * boxes are still measured, so the frame and the field keep their place.
   */
  hidden?: 'appName' | 'tagline' | null;
}

/** The ink box the lockup actually covers, so the caller can reserve the rest. */
export interface BrandBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * One line of the lockup, reported the way a text block is: the ink box a frame
 * hugs and a tap lands on, plus the face, size and top an editable field needs to
 * sit exactly where the canvas painted the glyphs.
 */
export interface BrandLine {
  text: string;
  /** the ink the glyphs cover, in design px */
  box: BrandBox;
  /** the drawn type size, in design px */
  size: number;
  weight: number;
  /** the em box's top: where a field's first line starts */
  top: number;
  /** the alphabetic baseline the glyphs sit on, in design px */
  baseline: number;
  /** the colour the glyphs were drawn in */
  color: string;
  /** the anchor the line is drawn from, in design px */
  x: number;
  align: 'left' | 'right';
  font: string;
}

/** What the lockup painted, line by line, and the whole block it covers. */
export interface BrandPaint {
  box: BrandBox;
  /** the icon tile, which is not text and is never selected */
  tile: BrandBox;
  name: BrandLine;
  tagline: BrandLine | null;
}

export function paintBrand(ctx: CanvasRenderingContext2D, o: BrandOpts): BrandPaint {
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
  if (o.hidden !== 'appName') withTracking(ctx, tracking, () => ctx.fillText(nameText, nameX, baseline));
  const nameMetrics = ctx.measureText(nameText);
  ctx.restore();
  // The name's ink, measured by drawing it: a frame on the line box hangs above
  // the caps and below the baseline, and font metrics disagree with the glyphs by
  // enough to show on a face like this one.
  const nameInk = inkExtents(nameText, nameFont(nameSize), nameSize, nameWidth, 'baseline', (c, px, py) => {
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.fillText(nameText, px, py);
  });
  const nameTop = baseline + (nameInk?.top ?? -nameSize * 0.72);
  const nameBottom = baseline + (nameInk?.bottom ?? nameSize * 0.2);

  const nameLine: BrandLine = {
    text: nameText,
    box: {
      left: o.rtl ? nameX - nameWidth : nameX,
      right: o.rtl ? nameX : nameX + nameWidth,
      top: nameTop,
      bottom: nameBottom,
    },
    size: nameSize,
    weight: 800,
    top: baseline - (nameMetrics.fontBoundingBoxAscent || nameSize),
    baseline,
    color: ink,
    x: nameX,
    align: o.rtl ? 'right' : 'left',
    font: o.latinFont,
  };
  const box: BrandBox = {
    left: nameLine.box.left,
    top: y,
    right: nameLine.box.right,
    bottom: baseline,
  };
  const tile: BrandBox = { left: x, top: y, right: x + side, bottom: y + side };
  const tagLine = paintTagline(ctx, {
    tagline: o.tagline,
    nameBaseline: baseline,
    maxWidth: o.maxWidth,
    canvasW: o.canvasW,
    padX: o.padX,
    rtl: o.rtl,
    arabicFont: o.arabicFont,
    weight: o.taglineWeight,
    color: o.taglineColor,
    hidden: o.hidden,
    scale: o.scale,
  });
  if (!tagLine) return { box, tile, name: nameLine, tagline: null };
  return {
    box: {
      left: Math.min(box.left, tagLine.box.left),
      top: box.top,
      right: Math.max(box.right, tagLine.box.right),
      // the lockup's own bottom stays the line's nominal bottom: it is what places
      // the phone frame, and that placement must not move with a glyph's tail
      bottom: tagLine.top + tagLine.size,
    },
    tile,
    name: nameLine,
    tagline: tagLine,
  };
}

/**
 * The tagline: the name's second line, and a block of its own.
 *
 * It is painted by its own function so the tagline can be drawn, moved, hidden or
 * left out as one block - the composer, the frame and the field all treat it as a
 * block, and a painter that could only be reached through the whole lockup made
 * that a lie. Everything it needs is passed in, including the name's baseline it
 * hangs from.
 */
export interface TaglineOpts {
  tagline: string;
  /** the app name's baseline, in design px: the tagline hangs from it */
  nameBaseline: number;
  maxWidth: number;
  canvasW: number;
  padX: number;
  rtl: boolean;
  arabicFont: string;
  weight?: number;
  color?: string;
  hidden?: 'appName' | 'tagline' | null;
  scale?: number;
}

export function paintTagline(ctx: CanvasRenderingContext2D, o: TaglineOpts): BrandLine | null {
  if (!o.tagline.trim()) return null;
  const scale = o.scale ?? 1;
  const frac = (v: number) => Math.round(o.canvasW * v * scale);
  const baseline = o.nameBaseline;
  const ink = '#0F172A';

  const baseTag = frac(0.0315);
  // Same weight and same ink as the name by default: the tagline is the name's
  // second line, not a caption in another colour.
  const tagWeight = o.weight || 700;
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
  const tagMetrics = ctx.measureText(tagText);
  const tagWidth = tagMetrics.width;
  const tagTop = baseline + frac(0.0204);
  const tagX = o.rtl ? o.canvasW - o.padX : o.padX;
  ctx.fillStyle = o.color || ink;
  ctx.textAlign = o.rtl ? 'right' : 'left';
  ctx.direction = o.rtl ? 'rtl' : 'ltr';
  ctx.textBaseline = 'top';
  if (o.hidden !== 'tagline') ctx.fillText(tagText, tagX, tagTop);
  ctx.restore();

  // The tagline is drawn from the top of its em box, so the ink is measured from
  // that same anchor, in the same face and at the same size.
  const tagInk = inkExtents(tagText, tagFont(tagSize), tagSize, tagWidth, 'top', (c, px, py) => {
    c.textAlign = 'left';
    c.textBaseline = 'top';
    c.direction = o.rtl ? 'rtl' : 'ltr';
    c.fillText(tagText, px, py);
  });
  const tagLine: BrandLine = {
    text: tagText,
    box: {
      left: o.rtl ? tagX - tagWidth : tagX,
      right: o.rtl ? tagX : tagX + tagWidth,
      top: tagTop + (tagInk?.top ?? tagSize * 0.1),
      bottom: tagTop + (tagInk?.bottom ?? tagSize * 0.9),
    },
    size: tagSize,
    weight: tagWeight,
    top: tagTop,
    // where the drawn glyphs sit: the field puts its own baseline here, so the
    // text does not jump when the canvas hands it over
    baseline: tagTop + (tagMetrics.fontBoundingBoxAscent || tagSize * 0.8),
    color: o.color || ink,
    x: tagX,
    align: o.rtl ? 'right' : 'left',
    font: o.arabicFont,
  };

  return tagLine;
}


/**
 * Where a line's glyphs actually land, measured by drawing them once on a scratch
 * canvas. The offsets are relative to the anchor the line is drawn from, so the
 * caller can add them to the real baseline or top.
 */
const inkCache = new Map<string, { top: number; bottom: number } | null>();

function inkExtents(
  text: string,
  font: string,
  size: number,
  width: number,
  anchor: 'baseline' | 'top',
  paint: (c: CanvasRenderingContext2D, x: number, y: number) => void,
): { top: number; bottom: number } | null {
  if (typeof document === 'undefined') return null;
  // The lockup does not change while a gesture is running, so one measurement is
  // enough: the cache keeps a drag from paying for two pixel scans a frame.
  const key = `${anchor}|${font}|${Math.round(width)}|${text}`;
  const hit = inkCache.get(key);
  if (hit !== undefined) return hit;
  // the anchor sits a font size in from the edge, so the tallest ascent and the
  // deepest tail both land inside the canvas and neither is clipped
  const pad = Math.ceil(size);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(2, Math.ceil(width) + pad * 2);
  canvas.height = Math.max(2, Math.ceil(size * 2) + pad * 2);
  const c = canvas.getContext('2d', { willReadFrequently: true });
  if (!c) return null;
  const anchorY = anchor === 'baseline' ? pad + Math.ceil(size) : pad;
  c.font = font;
  c.fillStyle = '#000';
  paint(c, pad, anchorY);
  const data = c.getImageData(0, 0, canvas.width, canvas.height).data;
  let top = Infinity;
  let bottom = -Infinity;
  for (let yy = 0; yy < canvas.height; yy += 1) {
    for (let xx = 0; xx < canvas.width; xx += 1) {
      if (data[(yy * canvas.width + xx) * 4 + 3] > 8) {
        if (yy < top) top = yy;
        if (yy > bottom) bottom = yy;
        break;
      }
    }
  }
  const out = Number.isFinite(top) && Number.isFinite(bottom) ? { top: top - anchorY, bottom: bottom - anchorY } : null;
  inkCache.set(key, out);
  return out;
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
