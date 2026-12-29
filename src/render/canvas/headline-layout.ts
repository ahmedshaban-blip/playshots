import { largestFitting } from '../../domain/rules/fit-size.ts';
import { STORE_MIN_PT, STORE_TILE_PT } from '../../domain/rules/store-preview.ts';
import { measureInkHeight } from '../text-metrics.ts';
import type { TextRun } from '../../domain/model/types.ts';
import { runsFromCopy } from '../../domain/rules/text-runs.ts';

/**
 * One measurement of the headline, used by everything that has to agree with it:
 * the pixels the composer draws, the box the selection frame outlines, the field
 * that takes the typing, and the caret and selection. When those are computed
 * separately they drift - that is how a tap on the last line used to land on the
 * line above it.
 */

/** One word of a line, with the style it is drawn in and its offset in the line. */
export interface Piece {
  text: string;
  weight: number;
  tone?: string;
  scale: number;
  /** offset from the line's start, in design px, in reading order */
  x: number;
}

export interface LayoutRun {
  text: string;
  /** true = ink first line, false = primary second line */
  ink: boolean;
  /** first character index in the caption */
  from: number;
  /** one past the last character index in the caption */
  to: number;
  /** drawn width in design px */
  width: number;
  /** design y of the line's top */
  y: number;
  /** cumulative widths: cells[k] is the width of the run's first k characters */
  cells: number[];
  /** the run's own style, when it came from a styled span */
  weight?: number;
  tone?: string;
  scale?: number;
  /** the words it is made of, each with its own style and place */
  pieces?: Piece[];
}

export interface HeadlineLayout {
  size: number;
  /** what was asked for before the column capped it */
  base: number;
  /** the largest size the column allows for this copy */
  maxFit: number;
  /** the smallest size that still reads at the store floor */
  floor: number;
  /** the column cannot hold the copy at the floor: it has to get wider */
  needsWider: boolean;
  /** the column width (design px) at which the floor does fit */
  widenTo: number;
  /** the narrowest column that still holds this copy at the floor, in design px */
  minWidth: number;
  /** the share of the set size the column is holding the type at, 0 when it fits */
  hold: number;
  /** even the widest column cannot hold this copy at the floor: it has to be shorter */
  cannotFit: boolean;
  runs: LayoutRun[];
  lineHeight: number;
  /** the column the copy owns: the width the field and the wrap use */
  box: { left: number; top: number; right: number; bottom: number };
  /** the box the glyphs themselves fill: what a selection frame should hug */
  tight: { left: number; top: number; right: number; bottom: number };
  rtl: boolean;
}

export interface LayoutInput {
  ctx: CanvasRenderingContext2D;
  caption: string;
  accent: string;
  /** the headline as styled spans; unset means caption + accent */
  runs?: TextRun[];
  badge: string;
  /** the column the copy may use, in design px */
  left: number;
  width: number;
  /** the widest the column may become, in design px */
  maxWidth: number;
  top: number;
  ceiling: number;
  /** canvas width, for the unit sizes */
  canvasW: number;
  font: string;
  rtl: boolean;
  weight?: number;
  /** the size the request asks for */
  base: number;
  /**
   * The side handle owns the column: hold the type at this share of the set size
   * and let the copy re-wrap, instead of shrinking the glyphs to keep the lines.
   */
  holdSize?: number;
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

interface Word {
  text: string;
  from: number;
  to: number;
  /** the span this word belongs to */
  ink: boolean;
  weight: number;
  tone?: string;
  scale: number;
}

/**
 * Wraps one group of words into lines, keeping every line's caption range.
 *
 * A word is measured in its own face, weight and size, because a styled span can
 * be bigger than its neighbours: measuring the line in one font and then drawing
 * the words in another is how a styled word ends up outside its own box.
 */
function wrapGroup(ctx: CanvasRenderingContext2D, words: Word[], maxWidth: number, size: number, font: string): BareRun[] {
  const out: BareRun[] = [];
  let line: Word[] = [];
  const setFont = (w: Word) => {
    ctx.font = `${w.weight} ${size * w.scale}px "${font}", system-ui, sans-serif`;
  };
  const widthOf = (ws: Word[]): number => {
    let total = 0;
    ws.forEach((w, i) => {
      setFont(w);
      total += ctx.measureText(w.text).width;
      if (i) {
        // the space between two words belongs to the face of the word before it
        ctx.font = `${ws[i - 1].weight} ${size * ws[i - 1].scale}px "${font}", system-ui, sans-serif`;
        total += ctx.measureText(' ').width;
      }
    });
    return total;
  };
  const flush = () => {
    if (!line.length) return;
    const text = line.map((w) => w.text).join(' ');
    const first = line[0];
    const mixed = line.some((w) => w.weight !== first.weight || w.scale !== first.scale || w.tone !== first.tone);
    // Every word's own place inside the line, measured in its own face. This is
    // what lets a line that mixes styles be painted word by word: a line with one
    // style is one piece, so the common case costs nothing.
    const pieces: Piece[] = [];
    let at = 0;
    line.forEach((w, i) => {
      if (i) {
        setFont(line[i - 1]);
        at += ctx.measureText(' ').width;
      }
      setFont(w);
      pieces.push({ text: w.text, weight: w.weight, tone: w.tone, scale: w.scale, x: at });
      at += ctx.measureText(w.text).width;
    });
    out.push({
      text,
      ink: first.ink,
      from: first.from,
      to: line[line.length - 1].to,
      width: widthOf(line),
      weight: mixed ? undefined : first.weight,
      tone: mixed ? undefined : first.tone,
      scale: mixed ? undefined : first.scale,
      pieces,
    });
    line = [];
  };
  for (const word of words) {
    if (line.length && widthOf([...line, word]) > maxWidth) {
      flush();
      line = [word];
    } else {
      line.push(word);
    }
  }
  flush();
  return out;
}

type BareRun = Omit<LayoutRun, 'y' | 'cells'>;

export function layoutHeadline(o: LayoutInput): HeadlineLayout {
  const { ctx, caption, font, rtl } = o;
  const weight = o.weight || (rtl ? 900 : 800);
  const lineHeight = (size: number) => size * 1.12;
  const badgeH = (size: number) => (o.badge.trim() ? size * 0.76 : 0);
  const budgetFor = (size: number) => Math.max(1, Math.floor((o.ceiling - o.top - badgeH(size)) / lineHeight(size)));

  // The headline's words, each carrying the style of the span it belongs to. A
  // shot with no spans is the old caption + accent, which is the same list.
  const spans: TextRun[] = o.runs?.length ? o.runs : runsFromCopy(caption, o.accent);
  const words: Word[] = [];
  {
    let cursor = 0;
    for (const span of spans) {
      for (const m of span.text.matchAll(/\S+/g)) {
        words.push({
          text: m[0],
          from: cursor + (m.index ?? 0),
          to: cursor + (m.index ?? 0) + m[0].length,
          ink: span.tone !== 'accent',
          weight: span.weight ?? weight,
          tone: span.tone,
          scale: span.scale && span.scale > 0 ? span.scale : 1,
        });
      }
      cursor += span.text.length;
    }
  }
  const splitAt = (() => {
    const first = words.findIndex((w) => !w.ink);
    if (first > 0) return words[first].from;
    if (first === 0) return 0;
    const [, line2] = splitHeadline(caption, o.accent);
    return line2 ? Math.max(0, caption.indexOf(line2)) : caption.length;
  })();
  const group1 = words.filter((w) => w.from < splitAt);
  const group2 = words.filter((w) => w.from >= splitAt);

  // A column the user has taken in hand wraps the copy as one flow. The default
  // split - the ink line, then the accent line - is a look, and it is also a wall:
  // the accent can never join the first line however wide the column gets, so
  // widening could not pull a word up. In the user's column the words move freely
  // between lines, the way they do in the editor this follows.
  const hold = Math.max(0, Math.min(1, o.holdSize ?? 0));
  const flow = hold ? [...group1, ...group2] : null;
  const runsAt = (size: number, width: number): BareRun[] => {
    ctx.save();
    ctx.font = `${weight} ${size}px "${font}", system-ui, sans-serif`;
    const out = flow
      ? wrapGroup(ctx, flow, width, size, font)
      : [...wrapGroup(ctx, group1, width, size, font), ...wrapGroup(ctx, group2, width, size, font)];
    ctx.restore();
    return out;
  };

  // Prefix widths have to be measured in the headline's own face: measured after
  // the font is restored they are widths of some other font, and every caret lands
  // in the wrong place.
  const withCellsAt = (size: number, width: number): (BareRun & { cells: number[] })[] => {
    ctx.save();
    ctx.font = `${weight} ${size}px "${font}", system-ui, sans-serif`;
    const out = runsAt(size, width).map((run) => {
      const cells = [0];
      const pieces = run.pieces ?? [];
      if (pieces.length > 1) {
        // a mixed line is measured word by word, in the face each word is drawn
        // in: measuring the whole line in one font puts the caret in the wrong
        // place the moment one word is bigger than its neighbours
        let cursor = 0;
        pieces.forEach((p, i) => {
          if (i) {
            const prev = pieces[i - 1];
            ctx.font = `${prev.weight} ${size * prev.scale}px "${font}", system-ui, sans-serif`;
            cursor += ctx.measureText(' ').width;
            cells.push(p.x);
          }
          ctx.font = `${p.weight} ${size * p.scale}px "${font}", system-ui, sans-serif`;
          for (let k = 1; k <= p.text.length; k++) cells.push(p.x + ctx.measureText(p.text.slice(0, k)).width);
        });
        return { ...run, cells };
      }
      for (let i = 1; i <= run.text.length; i++) cells.push(ctx.measureText(run.text.slice(0, i)).width);
      return { ...run, cells };
    });
    ctx.restore();
    return out;
  };

  // The floor is the size whose drawn glyphs read at the store floor - measured
  // from the face itself, not assumed from the nominal size.
  const inkAt100 = measureInkHeight(caption.trim() || 'أب', font, weight, 100);
  const needInk = (STORE_MIN_PT / STORE_TILE_PT) * o.canvasW;
  const floor = Math.max(Math.round(o.canvasW * 0.046), Math.round((needInk / Math.max(1, inkAt100)) * 100));

  const fits = (size: number, width: number) => runsAt(size, width).length <= budgetFor(size);
  const searchTop = Math.round(o.canvasW * 0.18);
  // the search's own floor is the smallest size the composer will ever draw - not
  // the readability floor, or the ceiling could never report itself as too small
  const absMin = Math.round(o.canvasW * 0.04);
  const maxFit = largestFitting(searchTop, absMin, (size) => fits(size, o.width));

  // The floor is a goal the bar reports, never a reason to cut the copy: the glyphs
  // are drawn at the largest size that fits, and when that reads under the floor
  // the column is what has to change.
  // the floor is enforced as a minimum whenever the column can hold it, so a size
  // request left over from another caption cannot drag the copy below readable
  const floorApplies = fits(floor, o.width);
  // the size the user set, held while their column owns the wrap
  const heldSize = hold ? Math.max(1, Math.round(o.base * hold)) : 0;
  const size = heldSize || Math.max(floorApplies ? floor : 1, Math.min(o.base, maxFit));
  const runs = withCellsAt(size, o.width);
  const needsWider = heldSize ? !fits(size, o.width) : maxFit < floor;

  let widenTo = o.width;
  if (needsWider) {
    let lo = o.width;
    let hi = Math.max(o.width, o.maxWidth);
    const target = heldSize || floor;
    if (fits(target, hi)) {
      while (hi - lo > 1) {
        const mid = Math.floor((lo + hi) / 2);
        if (fits(target, mid)) hi = mid;
        else lo = mid;
      }
      widenTo = hi;
    } else {
      widenTo = hi;
    }
  }

  // the narrowest column that still reads: the handle stops there instead of
  // sliding the copy under the floor without saying anything
  let minWidth = widenTo;
  if (!needsWider && heldSize) {
    // the narrowest column that still holds the copy at the size it is drawn at:
    // the handle stops here and says why, instead of shrinking the glyphs
    let lo = 80;
    let hi = o.width;
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      if (fits(heldSize, mid)) hi = mid;
      else lo = mid;
    }
    minWidth = hi;
  } else if (!needsWider) {
    let lo = 80;
    let hi = o.width;
    // The narrowest column the copy still reads in at the store floor. The search
    // runs whenever the current column can hold the floor at all - testing only
    // the extreme 80px column reported the current width as the minimum for any
    // copy that needs more than one line, and the width handle then refused to
    // narrow the block at all.
    if (!fits(floor, o.width)) {
      minWidth = o.width;
    } else {
      while (hi - lo > 1) {
        const mid = Math.floor((lo + hi) / 2);
        if (fits(floor, mid)) hi = mid;
        else lo = mid;
      }
      minWidth = hi;
    }
  }

  const placed: LayoutRun[] = runs.map((run, i) => ({ ...run, y: o.top + i * lineHeight(size) }));
  const bottom = o.top + placed.length * lineHeight(size) + badgeH(size);
  // the box is the column the copy owns, whichever way it reads
  const column = { left: o.left, right: o.left + o.width, top: o.top, bottom };
  // and the tight box is the ink: the column's full width is where the copy may
  // wrap, not where it reaches, so a frame drawn on the column leaves a gap on
  // the short side. The frame hugs these edges instead.
  const inkLeft = placed.map((r) => (o.rtl ? column.right - r.width : column.left));
  const inkRight = placed.map((r) => (o.rtl ? column.right : column.left + r.width));
  // Vertically the box is the glyphs' own ink, not their line boxes: a hamza
  // rises above the line box and an Arabic tail drops below it, so a frame drawn
  // on the line boxes cuts the hamza and leaves dead space under the last line.
  // The ink comes from the same face at the same size the glyphs are drawn in,
  // and it is padded evenly on both sides so the border clears every mark.
  let inkTop = o.top;
  let inkBottom = placed.length ? placed[placed.length - 1].y + lineHeight(size) : bottom;
  // The ink is measured by drawing the runs exactly as the composer will and
  // reading back where the pixels landed. Font metrics disagree with the glyphs
  // by a few pixels for a face like Cairo (a hamza above the line, a tail below
  // it), and a frame built on the metrics clips one and leaves dead space at the
  // other. This is the same text, the same face and the same baseline, so the box
  // is the ink by construction.
  if (placed.length) {
    const pad = 40;
    const lh = lineHeight(size);
    const w = Math.ceil(o.width + pad * 2);
    const h = Math.ceil(placed.length * lh + size + pad * 2);
    const scratch = document.createElement('canvas');
    scratch.width = Math.max(2, w);
    scratch.height = Math.max(2, h);
    const c = scratch.getContext('2d', { willReadFrequently: true });
    if (c) {
      c.font = `${weight} ${size}px "${o.font}", system-ui, sans-serif`;
      c.textBaseline = 'top';
      c.textAlign = o.rtl ? 'right' : 'left';
      c.direction = o.rtl ? 'rtl' : 'ltr';
      c.fillStyle = '#000';
      const anchor = o.rtl ? pad + o.width : pad;
      for (const run of placed) c.fillText(run.text, anchor, pad + (run.y - o.top));
      const data = c.getImageData(0, 0, scratch.width, scratch.height).data;
      let top = Infinity;
      let bot = -Infinity;
      for (let y = 0; y < scratch.height; y += 1) {
        for (let x = 0; x < scratch.width; x += 1) {
          if (data[(y * scratch.width + x) * 4 + 3] > 8) {
            if (y < top) top = y;
            if (y > bot) bot = y;
            break;
          }
        }
      }
      if (Number.isFinite(top) && Number.isFinite(bot)) {
        inkTop = o.top + top - pad;
        inkBottom = o.top + bot - pad;
      }
    }
  }
  const inkPad = size * 0.06;
  const tight = {
    left: placed.length ? Math.min(...inkLeft) : column.left,
    right: placed.length ? Math.max(...inkRight) : column.right,
    top: inkTop - inkPad,
    bottom: inkBottom + inkPad,
  };

  // widening is only the answer if a wider column can actually reach the floor
  const cannotFit = needsWider && widenTo >= o.maxWidth - 1 && !fits(size, o.maxWidth);

  return { size, base: o.base, maxFit, floor, needsWider, widenTo, minWidth, hold, cannotFit, runs: placed, lineHeight: lineHeight(size), box: column, tight, rtl };
}

/** Where the caret sits for a caption index, in design px. */
export function caretAt(layout: HeadlineLayout, index: number): { x: number; y: number; height: number } {
  const run = layout.runs.find((r) => index >= r.from && index <= r.to) ?? layout.runs[layout.runs.length - 1];
  if (!run) return { x: layout.box.left, y: layout.box.top, height: layout.lineHeight };
  const k = Math.max(0, Math.min(run.text.length, index - run.from));
  const offset = run.cells[k] ?? 0;
  const x = layout.rtl ? layout.box.right - offset : layout.box.left + offset;
  return { x, y: run.y, height: layout.lineHeight };
}

/** The caption index nearest a point in design px - the tap-to-caret map. */
export function indexAt(layout: HeadlineLayout, x: number, y: number): number {
  if (!layout.runs.length) return 0;
  let run = layout.runs[0];
  for (const r of layout.runs) if (y >= r.y - layout.lineHeight * 0.25) run = r;
  const local = layout.rtl ? layout.box.right - x : x - layout.box.left;
  let best = 0;
  let bestD = Infinity;
  for (let k = 0; k < run.cells.length; k++) {
    const d = Math.abs(run.cells[k] - local);
    if (d < bestD) {
      bestD = d;
      best = k;
    }
  }
  return run.from + best;
}

/** The rectangles a selection covers, in design px. */
export function selectionRects(layout: HeadlineLayout, from: number, to: number): { left: number; top: number; width: number; height: number }[] {
  const a = Math.min(from, to);
  const b = Math.max(from, to);
  if (a === b) return [];
  const out: { left: number; top: number; width: number; height: number }[] = [];
  for (const run of layout.runs) {
    const s = Math.max(a, run.from);
    const e = Math.min(b, run.to);
    if (e <= s) continue;
    const k0 = s - run.from;
    const k1 = e - run.from;
    const w0 = run.cells[k0] ?? 0;
    const w1 = run.cells[k1] ?? run.width;
    const left = layout.rtl ? layout.box.right - w1 : layout.box.left + w0;
    out.push({ left, top: run.y, width: Math.max(1, w1 - w0), height: layout.lineHeight });
  }
  return out;
}
