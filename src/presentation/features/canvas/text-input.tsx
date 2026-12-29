import { useCallback, useEffect, useRef, useState } from 'react';
import type { PlaySize } from '../../../domain/model/types.ts';
import { boxToStage, stageTransform } from '../../../domain/rules/stage-transform.ts';
import type { Studio } from '../../state/use-studio.ts';
import { headlineInk } from '../../../render/palette.ts';
import { inkCtx } from './ink-canvas.ts';
import { usePalette } from '../../state/use-palette.ts';
import type { StageApi } from './use-stage-view.ts';
import { SEL_DOT_PX } from '../../../domain/rules/selection-size.ts';
import { readHeadlineLayout } from './text-selection.ts';
import { runsOf, runsText } from '../../../domain/rules/text-runs.ts';
import { retextRuns } from '../../../domain/rules/run-edits.ts';

/**
 * The editable text layer.
 *
 * While the copy is open for editing this element is the text: the canvas stops
 * drawing the headline, and what the finger sees is the same DOM that owns the
 * caret and the selection. That is the whole point - a native caret cannot be
 * misaligned with glyphs that are the browser's own, and a native word selection
 * highlights exactly the words it selected.
 *
 * Everything that decides where a glyph lands is copied from the render: the same
 * face, the same drawn size, the same line step, the same direction and anchor,
 * zero padding, and the same top-left corner. The only fudge is the half-leading
 * a line box adds above the glyphs, which is taken back out of the top offset so
 * the first line's ink starts where the canvas painted it.
 *
 * It is uncontrolled on purpose: the runs are captured once, on mount, and React
 * never rewrites the text under the caret.
 */
/**
 * How far above its box top the field has to sit for its glyphs to land where the
 * composer painted them, as a fraction of the font size.
 *
 * The composer draws with its top baseline on the layout's top, which for Cairo
 * puts the ink 0.329em above the line's own top; the browser's line box puts the
 * same ink 0.114em above the box top. The difference is what the field is moved
 * by. It is a fraction of the font size rather than a number of pixels so it holds
 * at every zoom, and it is measured, not derived: fontBoundingBox and Chrome's
 * line box disagree by more than a pixel for this face.
 */
const INK_LEAD = 0.215;

export function TextInput({ studio, stage, size, fieldRef }: { studio: Studio; stage: StageApi; size: PlaySize; fieldRef: React.RefObject<HTMLDivElement | null> }) {
  const active = studio.active;
  const layout = readHeadlineLayout();
  const palette = usePalette(studio.settings.icon, studio.theme);
  const wrap = stage.wrapRef.current;
  const [runs] = useState(() => layout?.runs.map((r) => ({ text: r.text, ink: r.ink })) ?? []);
  // the layout a listener reads at event time, without re-subscribing per render
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const setRunRange = studio.setRunRange;
  const [bands, setBands] = useState<{ left: number; top: number; width: number; height: number }[]>([]);
  const [caret, setCaret] = useState<{ left: number; top: number; height: number } | null>(null);


  /**
   * The selection's own glyphs. A word selection usually carries the space that
   * follows it, and a space still has an advance width - in Arabic that advance
   * reaches over the next word's ink, so the band ends on a neighbour's hamza.
   * Trimming the whitespace off both ends of the range leaves the band on the
   * word's own glyphs, at any zoom, because it is the same range the browser
   * would have drawn.
   */
  const tightRange = (range: Range): Range => {
    const out = range.cloneRange();
    // the range usually lives inside one text node, and a text node has no
    // descendants for the walker to find: start from the element that holds it
    const container = range.commonAncestorContainer;
    const root = container.nodeType === Node.TEXT_NODE ? container.parentNode ?? container : container;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (range.intersectsNode(n)) nodes.push(n as Text);
    }
    if (!nodes.length) return out;
    const from = (i: number) => (nodes[i] === range.startContainer ? range.startOffset : 0);
    const to = (i: number) => (nodes[i] === range.endContainer ? range.endOffset : nodes[i].data.length);
    for (let i = 0; i < nodes.length; i += 1) {
      let k = from(i);
      const end = to(i);
      while (k < end && /\s/.test(nodes[i].data[k])) k += 1;
      if (k < end) {
        out.setStart(nodes[i], k);
        break;
      }
    }
    for (let i = nodes.length - 1; i >= 0; i -= 1) {
      let k = to(i);
      const start = from(i);
      while (k > start && /\s/.test(nodes[i].data[k - 1])) k -= 1;
      if (k > start) {
        out.setEnd(nodes[i], k);
        break;
      }
    }
    return out;
  };

  /**
   * The selection grows to the words it touches.
   *
   * A finger on a phone, or a drag that starts in the middle of a word, leaves the
   * browser with a range that cuts a word in half. Styling already works on whole
   * words (wordRange), so a half-word band promises something the dock will not do:
   * it highlights three letters and then paints four. The range is widened here to
   * the word boundaries on both ends, inside the text node it starts and ends in, so
   * what is highlighted is exactly what will be styled.
   */
  const snapWords = (range: Range): Range => {
    const out = range.cloneRange();
    const grow = (node: Node | null, offset: number, dir: -1 | 1): { node: Node; offset: number } | null => {
      if (!node || node.nodeType !== Node.TEXT_NODE) return null;
      const data = (node as Text).data;
      const at = (i: number) => (i >= 0 && i < data.length ? data[i] : null);
      const space = (c: string | null) => c === null || /\s/.test(c);
      // a boundary that already sits between words has nothing to grow into
      const inside = dir === -1 ? !space(at(offset - 1)) && !space(at(offset)) : !space(at(offset)) && !space(at(offset - 1));
      if (!inside) return null;
      let k = offset;
      if (dir === -1) {
        while (k > 0 && !space(at(k - 1))) k -= 1;
      } else {
        while (k < data.length && !space(at(k))) k += 1;
      }
      return { node, offset: k };
    };
    const start = grow(out.startContainer, out.startOffset, -1);
    if (start) out.setStart(start.node, start.offset);
    const end = grow(out.endContainer, out.endOffset, 1);
    if (end) out.setEnd(end.node, end.offset);
    return out;
  };

  /**
   * The browser paints a selection over the font's whole inline box, which for a
   * face like Cairo is taller than the line it sits on: the band bleeds into the
   * line above and below. The geometry still comes from the browser - the range's
   * own client rects - but each band is clipped to the line it belongs to, so the
   * highlight hugs exactly the glyphs that were selected and stops at the line box.
   */
  const readBands = useCallback(() => {
    const el = fieldRef.current;
    const sel = window.getSelection();
    if (!el || !sel || !sel.rangeCount || !el.contains(sel.anchorNode)) {
      setBands([]);
      return;
    }
    const origin = el.getBoundingClientRect();
    const lines = [...el.children].map((d) => d.getBoundingClientRect());
    // The band is the word's ink, not its line box: a hamza rises above the line
    // and an Arabic tail drops below it. The glyph extents come from the same
    // face at the same size the field is drawn in, and the baseline from the
    // line box's own half-leading, so the band reaches the ink at any zoom.
    const cs = getComputedStyle(el);
    const ctx = inkCtx();
    let inkAsc = 0;
    let inkDesc = 0;
    let fontAsc = 0;
    let fontDesc = 0;
    if (ctx) {
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const fm = ctx.measureText('\u0646');
      fontAsc = fm.fontBoundingBoxAscent || 0;
      fontDesc = fm.fontBoundingBoxDescent || 0;
    }
    const out: { left: number; top: number; width: number; height: number }[] = [];
    const range = sel.getRangeAt(0);
    if (range.collapsed) {
      setBands([]);
      // the browser's own caret is as tall as the font's inline box, which is
      // taller than the line: this one is the height of the glyphs it sits in
      const focused = document.activeElement === el;
      const r = range.getBoundingClientRect();
      const fontPxNow = parseFloat(getComputedStyle(el).fontSize) || 16;
      const height = Math.max(8, fontPxNow * 0.78);
      setCaret(
        focused && r.height > 0
          ? { left: r.left - origin.left, top: r.top - origin.top + (r.height - height) / 2, height }
          : null,
      );
      return;
    }
    setCaret(null);
    // the band is measured on the words it will show, not on the raw range: a
    // selection that started mid-word grows to the whole word, so the ink has to
    // be the whole word's ink too, or the band jumps height when it snaps
    const shown = tightRange(snapWords(range));
    if (ctx) {
      const word = ctx.measureText(shown.toString().replace(/\s+/g, ' ').trim());
      inkAsc = word.actualBoundingBoxAscent || 0;
      inkDesc = word.actualBoundingBoxDescent || 0;
    }
    for (const r of [...shown.getClientRects()]) {
      if (r.width < 0.5) continue;
      // the browser's rect is taller than the line, so it overlaps both neighbours:
      // the line it belongs to is the one it covers the most of
      let line = lines[0];
      let best = -Infinity;
      for (const l of lines) {
        const overlap = Math.min(r.bottom, l.bottom) - Math.max(r.top, l.top);
        if (overlap > best) {
          best = overlap;
          line = l;
        }
      }
      const lineTop = line?.top ?? r.top;
      const lineH = line?.height ?? r.height;
      // where the browser puts the baseline inside this line box
      const baseline = lineTop + (lineH - (fontAsc + fontDesc)) / 2 + fontAsc;
      const lead = Math.max(0, (fontAsc + fontDesc - lineH) / 2);
      const top = Math.min(lineTop + lineH, Math.max(lineTop - lead, baseline - inkAsc));
      const bottom = Math.max(lineTop, Math.min(lineTop + lineH + lead, baseline + inkDesc));
      out.push({ left: r.left - origin.left, top: top - origin.top, width: r.width, height: Math.max(1, bottom - top) });
    }
    setBands(out);
  }, [fieldRef]);

  /**
   * The selection as an index range in the block's own text.
   *
   * The field holds one element per drawn line, and the layout says which
   * characters each line covers, so a DOM range becomes a range the dock can
   * style without guessing. A collapsed caret is not a selection: the dock then
   * works on the whole block, which is what it did before runs existed.
   */
  const readRange = useCallback(() => {
    const el = fieldRef.current;
    const sel = window.getSelection();
    if (!el || !sel || !sel.rangeCount) return null;
    if (!el.contains(sel.anchorNode) || !el.contains(sel.focusNode)) return null;
    const indexOf = (node: Node | null, offset: number): number => {
      let line = node ? (node.nodeType === Node.TEXT_NODE ? node.parentElement : (node as HTMLElement)) : null;
      while (line && line.parentElement !== el) line = line.parentElement;
      if (!line) return 0;
      const i = [...el.children].indexOf(line);
      return (layoutRef.current?.runs[i]?.from ?? 0) + offset;
    };
    const a = indexOf(sel.anchorNode, sel.anchorOffset);
    const b = indexOf(sel.focusNode, sel.focusOffset);
    const out = a === b ? null : { from: Math.min(a, b), to: Math.max(a, b) };
    return out;
  }, [fieldRef]);

  useEffect(() => {
    const el = fieldRef.current;
    if (!el) return;
    const read = () => {
      readBands();
      setRunRange(readRange());
    };
    document.addEventListener('selectionchange', read);
    el.addEventListener('pointerup', read);
    el.addEventListener('keyup', read);
    read();
    return () => {
      document.removeEventListener('selectionchange', read);
      el.removeEventListener('pointerup', read);
      el.removeEventListener('keyup', read);
      setRunRange(null);
    };
  }, [fieldRef, readBands, readRange, setRunRange]);
  if (!active || !layout || !wrap) return null;

  const tr = stageTransform({
    cw: wrap.clientWidth,
    ch: wrap.clientHeight,
    size,
    zoom: stage.view.zoom,
    panX: stage.view.panX,
    panY: stage.view.panY,
  });
  const b = boxToStage(layout.box, tr);
  const rtl = layout.rtl;
  const weight = studio.theme.headlineWeight || (rtl ? 900 : 800);
  const fontPx = layout.size * tr.scale;
  const stepPx = layout.lineHeight * tr.scale;
  // iOS zooms the whole page when a focused field's computed font-size is under
  // 16px, and at a phone's display scale the headline is 15px. The field has to
  // draw the design's own size, so it is drawn at 16px and the box is scaled down
  // to the size on screen: the computed font-size stays 16 and nothing zooms.
  const FIELD_FONT_PX = 16;
  const fontBase = Math.max(FIELD_FONT_PX, fontPx);
  const shrink = fontPx / fontBase;
  const inkColor = studio.theme.headlineColor || headlineInk(palette, !!studio.active?.bg);

  const accentColor = studio.theme.headlineColor || palette.primary;

  return (
    <>
      <div className="text-sel-layer" style={{ left: b.left, top: b.top - INK_LEAD * fontPx, width: Math.max(2, b.right - b.left) }} aria-hidden="true">
        {bands.map((band, i) => (
          <span key={i} className="text-sel-band" style={{ left: band.left, top: band.top, width: band.width, height: band.height }} />
        ))}
        {caret ? (
          <span className="text-caret" style={{ left: caret.left, top: caret.top, height: caret.height, background: inkColor }} />
        ) : null}
        {bands.length ? (
          <>
            <span
              className="text-sel-dot"
              style={{ left: bands[0].left - SEL_DOT_PX, top: bands[0].top + bands[0].height, width: SEL_DOT_PX, height: SEL_DOT_PX }}
            />
            <span
              className="text-sel-dot"
              style={{ left: bands[bands.length - 1].left + bands[bands.length - 1].width, top: bands[bands.length - 1].top + bands[bands.length - 1].height, width: SEL_DOT_PX, height: SEL_DOT_PX }}
            />
          </>
        ) : null}
      </div>
      <div
      key={`${active.id}-edit`}
      ref={fieldRef}
      className="text-edit"
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label="headline"
      aria-multiline="true"
      dir={rtl ? 'rtl' : 'ltr'}
      spellCheck={false}
      onInput={(e) => {
        // the field hands back the whole text; the runs follow it, so a styled
        // block keeps its styling when a letter is corrected
        // The field draws one element per drawn line, so its text carries a newline
        // wherever the copy wrapped - newlines the caption does not have. Handing
        // that text back as the caption makes the keystroke's common prefix and
        // suffix stop matching at the wrap, the "inserted" span swallows the word
        // after it, and the new style bleeds into a word the user never touched.
        // The edited line is found by comparing each drawn line with the caption's
        // own slice for it, and only that slice is replaced.
        const el = e.currentTarget;
        const lines = [...el.children].map((c) => (c as HTMLElement).innerText.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim());
        const before = runsText(runsOf(active));
        const lay = layoutRef.current;
        let text = lines.join(' ');
        if (lay && lay.runs.length === lines.length) {
          const changed = lay.runs.findIndex((r, i) => before.slice(r.from, r.to) !== lines[i]);
          if (changed >= 0) {
            const r = lay.runs[changed];
            text = before.slice(0, r.from) + lines[changed] + before.slice(r.to);
          }
        }
        const next = retextRuns(runsOf(active), text);
        studio.updateShot(active.id, { caption: text, runs: next });
      }}
      style={{
        left: b.left,
        // the canvas puts the glyphs' em box top on the layout's top; a line box
        // puts half the leading above them, so the box moves by that much
        top: b.top - INK_LEAD * fontPx,
        width: Math.max(2, (b.right - b.left) / shrink),
        fontFamily: `"${studio.theme.arabicFont ?? studio.theme.font}", system-ui, sans-serif`,
        fontSize: fontBase,
        fontWeight: weight,
        lineHeight: `${stepPx / shrink}px`,
        transform: shrink < 1 ? `scale(${shrink})` : undefined,
        textAlign: rtl ? 'right' : 'left',
        color: inkColor,
        // the native caret is as tall as the font's inline box; the one below is
        // drawn at the glyphs' own height instead
        caretColor: 'transparent',
        transformOrigin: 'top left',
      }}
    >
      {runs.map((r, i) => (
        <div key={i} style={{ color: r.ink ? inkColor : accentColor }}>
          {r.text}
        </div>
      ))}
      </div>
    </>
  );
}
