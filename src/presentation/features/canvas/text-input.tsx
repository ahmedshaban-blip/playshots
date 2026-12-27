import { useCallback, useEffect, useState } from 'react';
import type { PlaySize } from '../../../domain/model/types.ts';
import { boxToStage, stageTransform } from '../../../domain/rules/stage-transform.ts';
import type { Studio } from '../../state/use-studio.ts';
import { headlineInk } from '../../../render/palette.ts';
import { usePalette } from '../../state/use-palette.ts';
import type { StageApi } from './use-stage-view.ts';
import { SEL_DOT_PX } from '../../../domain/rules/selection-size.ts';
import { readHeadlineLayout } from './text-selection.ts';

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
export function TextInput({ studio, stage, size, fieldRef }: { studio: Studio; stage: StageApi; size: PlaySize; fieldRef: React.RefObject<HTMLDivElement | null> }) {
  const active = studio.active;
  const layout = readHeadlineLayout();
  const palette = usePalette(studio.settings.icon, studio.theme);
  const wrap = stage.wrapRef.current;
  const [runs] = useState(() => layout?.runs.map((r) => ({ text: r.text, ink: r.ink })) ?? []);
  const [bands, setBands] = useState<{ left: number; top: number; width: number; height: number }[]>([]);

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
    const out: { left: number; top: number; width: number; height: number }[] = [];
    for (const r of [...sel.getRangeAt(0).getClientRects()]) {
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
      const top = Math.max(r.top, line?.top ?? r.top);
      const bottom = Math.min(r.bottom, line?.bottom ?? r.bottom);
      out.push({ left: r.left - origin.left, top: top - origin.top, width: r.width, height: Math.max(1, bottom - top) });
    }
    setBands(out);
  }, [fieldRef]);

  useEffect(() => {
    const el = fieldRef.current;
    if (!el) return;
    document.addEventListener('selectionchange', readBands);
    el.addEventListener('pointerup', readBands);
    el.addEventListener('keyup', readBands);
    readBands();
    return () => {
      document.removeEventListener('selectionchange', readBands);
      el.removeEventListener('pointerup', readBands);
      el.removeEventListener('keyup', readBands);
    };
  }, [fieldRef, readBands]);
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
  const inkColor = studio.theme.headlineColor || headlineInk(palette, !!studio.active?.bg);
  const accentColor = studio.theme.headlineColor || palette.primary;

  return (
    <>
      <div className="text-sel-layer" style={{ left: b.left, top: b.top - (stepPx - fontPx) / 2, width: Math.max(2, b.right - b.left) }} aria-hidden="true">
        {bands.map((band, i) => (
          <span key={i} className="text-sel-band" style={{ left: band.left, top: band.top, width: band.width, height: band.height }} />
        ))}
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
      onInput={(e) => studio.updateShot(active.id, { caption: e.currentTarget.innerText.replace(/\u00a0/g, ' ') })}
      style={{
        left: b.left,
        // a line box puts half the leading above the glyphs; the canvas paints the
        // ink from the top, so the box moves up by exactly that much
        top: b.top - (stepPx - fontPx) / 2,
        width: Math.max(2, b.right - b.left),
        fontFamily: `"${studio.theme.arabicFont ?? studio.theme.font}", system-ui, sans-serif`,
        fontSize: fontPx,
        fontWeight: weight,
        lineHeight: `${stepPx}px`,
        textAlign: rtl ? 'right' : 'left',
        color: inkColor,
        // the caret is the reference's own: the ink's colour, one line tall
        caretColor: inkColor,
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
