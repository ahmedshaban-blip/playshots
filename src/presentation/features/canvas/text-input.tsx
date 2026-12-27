import type { PlaySize } from '../../../domain/model/types.ts';
import { boxToStage, stageTransform } from '../../../domain/rules/stage-transform.ts';
import type { Studio } from '../../state/use-studio.ts';
import type { StageApi } from './use-stage-view.ts';
import { readHeadlineLayout } from './text-selection.ts';

/**
 * The keyboard end of the inline editor.
 *
 * In edit mode this field is the text: it sits exactly on the copy's box, at the
 * drawn size, in the drawn face, so the native caret and the native selection
 * handles land on the glyphs the canvas painted. Its text is transparent - the
 * canvas keeps drawing the headline - but the field itself is what a finger
 * touches, which is what makes word selection behave like every other text field
 * on the phone instead of fighting a canvas for the same touch.
 *
 * It is uncontrolled on purpose: a controlled field re-renders on every keystroke
 * and the browser then moves the caret to the end of the text.
 */
export function TextInput({ studio, stage, size, fieldRef }: { studio: Studio; stage: StageApi; size: PlaySize; fieldRef: React.RefObject<HTMLTextAreaElement | null> }) {
  const active = studio.active;
  const layout = readHeadlineLayout();
  const wrap = stage.wrapRef.current;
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
  // The lines the canvas drew are the lines the field has to hold, or the caret
  // and the selection land on words that are somewhere else. The caption already
  // understands an explicit break ("\n" or "|"), so the field is given the drawn
  // lines and the canvas reads them back unchanged. When the copy was cut short
  // with an ellipsis the two no longer agree, and the field keeps the plain
  // caption instead of inventing lines.
  const flat = (s: string) => s.replace(/\s+/g, ' ').trim();
  const lines = layout.runs.map((r) => r.text);
  const kept = lines.length > 1 && flat(lines.join(' ')) === flat(active.caption);

  return (
    <textarea
      key={`${active.id}-edit`}
      ref={fieldRef}
      className="text-input"
      aria-label="headline"
      dir={rtl ? 'rtl' : 'ltr'}
      defaultValue={kept ? lines.join('\n') : active.caption}
      spellCheck={false}
      autoCorrect="off"
      autoCapitalize="none"
      onChange={(e) => studio.updateShot(active.id, { caption: e.target.value })}
      style={{
        left: b.left,
        top: b.top,
        width: Math.max(2, b.right - b.left),
        height: Math.max(2, b.bottom - b.top),
        fontFamily: `"${studio.theme.arabicFont ?? studio.theme.font}", system-ui, sans-serif`,
        fontSize: layout.size * tr.scale,
        fontWeight: weight,
        lineHeight: `${layout.lineHeight * tr.scale}px`,
        textAlign: rtl ? 'right' : 'left',
      }}
    />
  );
}
