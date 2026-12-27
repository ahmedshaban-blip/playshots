import type { PlaySize } from '../../../domain/model/types.ts';
import { boxToStage, stageTransform } from '../../../domain/rules/stage-transform.ts';
import type { Studio } from '../../state/use-studio.ts';
import type { StageApi } from './use-stage-view.ts';
import { readCopy } from './text-selection.ts';
import { inkCtx } from './ink-canvas.ts';

/**
 * The editable field for a lockup line.
 *
 * The app name and the tagline are one line each, drawn from an alphabetic
 * baseline with their own face and size. Editing them is the same bargain as the
 * headline: the canvas stops drawing that line, and this element is the text -
 * same face, same size, same place - so the caret sits in the glyphs the eye is
 * reading. The one thing that has to be computed rather than copied is where the
 * browser puts its baseline inside a line box; the canvas says where the drawn
 * baseline is, and the field is moved by the difference.
 *
 * It is uncontrolled: the text is captured once on mount and React never rewrites
 * it under the caret. The edit lands in the project in one action, when the field
 * closes, so the settings field and the canvas cannot disagree halfway through.
 */
export function LineInput({
  studio,
  stage,
  size,
  block,
  fieldRef,
  onDone,
}: {
  studio: Studio;
  stage: StageApi;
  size: PlaySize;
  block: 'appName' | 'tagline';
  fieldRef: React.RefObject<HTMLDivElement | null>;
  onDone: () => void;
}) {
  const line = readCopy()?.lines?.[block] ?? null;
  const wrap = stage.wrapRef.current;
  if (!line || !wrap) return null;

  const tr = stageTransform({
    cw: wrap.clientWidth,
    ch: wrap.clientHeight,
    size,
    zoom: stage.view.zoom,
    panX: stage.view.panX,
    panY: stage.view.panY,
  });
  const fontPx = line.size * tr.scale;
  const lineH = fontPx * 1.12;
  const ctx = inkCtx();
  let asc = fontPx * 0.8;
  let desc = fontPx * 0.2;
  if (ctx) {
    ctx.font = `${line.weight} ${fontPx}px "${line.font}", system-ui, sans-serif`;
    const m = ctx.measureText(line.text || 'أب');
    asc = m.fontBoundingBoxAscent || asc;
    desc = m.fontBoundingBoxDescent || desc;
  }
  // where the DOM puts the baseline inside its line box, and therefore how far
  // the box moves for the glyphs to sit on the canvas's own baseline
  const baseline = boxToStage({ left: 0, right: 0, top: line.baseline, bottom: line.baseline }, tr).top;
  const top = baseline - ((lineH - (asc + desc)) / 2 + asc);

  const anchor = boxToStage(line.box, tr);
  const rtl = line.align === 'right';
  // the field runs from its anchor to the edge of the design, so a longer name
  // can be typed without being boxed in by the width it replaced
  const edge = boxToStage({ left: 0, right: size.w, top: 0, bottom: 0 }, tr);
  const left = rtl ? edge.left : anchor.left;
  const width = Math.max(40, rtl ? anchor.right - edge.left : edge.right - anchor.left);

  return (
    <div
      ref={fieldRef}
      className="text-edit line-edit"
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label={block}
      dir={rtl ? 'rtl' : 'ltr'}
      spellCheck={false}
      onKeyDown={(e) => {
        // a lockup line is one line: Enter finishes it, Escape leaves it as it was
        if (e.key === 'Enter') {
          e.preventDefault();
          e.currentTarget.blur();
        }
        if (e.key === 'Escape') {
          e.currentTarget.textContent = line.text;
          e.currentTarget.blur();
        }
      }}
      onBlur={(e) => {
        // the edit lands once, then the field closes: the canvas takes the line
        // back with the new text, so nothing is left half-edited
        studio.commitBrand(block, e.currentTarget.innerText);
        onDone();
      }}
      style={{
        left,
        top,
        width,
        fontFamily: `"${line.font}", system-ui, sans-serif`,
        fontSize: fontPx,
        fontWeight: line.weight,
        lineHeight: `${lineH}px`,
        textAlign: rtl ? 'right' : 'left',
        whiteSpace: 'pre',
        color: line.color,
        caretColor: line.color,
        transformOrigin: 'top left',
      }}
    >
      {line.text}
    </div>
  );
}
