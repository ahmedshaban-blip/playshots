import { useEffect, useRef } from 'react';
import type { PlaySize } from '../../../domain/model/types.ts';
import { isArabic } from '../../../domain/rules/caption.ts';
import { boxToStage, stageTransform, type Box } from '../../../domain/rules/stage-transform.ts';
import type { Studio } from '../../state/use-studio.ts';
import type { StageApi } from './use-stage-view.ts';
import { readHeadlineLayout } from './text-selection.ts';

interface Seat {
  box: Box;
  size: number;
  rtl: boolean;
}

/**
 * A real text field sitting exactly on the drawn headline.
 *
 * The headline is painted on a canvas, so a tap on it could never open a
 * keyboard. This puts a transparent textarea over the same box: the tap lands in
 * a field, the phone's keyboard opens, and every keystroke goes to the same
 * caption the canvas is drawing - one value, two surfaces. The glyphs stay the
 * canvas's own, which is why the field's text is transparent and only its caret
 * shows.
 */
export function TextInput({ studio, stage, size }: { studio: Studio; stage: StageApi; size: PlaySize }) {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  const seat = useRef<Seat | null>(null);
  const selected = studio.selected === 'headline';
  const active = studio.active;

  // Focus when the selection opens, so the keyboard comes up on the tap itself.
  useEffect(() => {
    if (!selected) return;
    const el = ref.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
  }, [selected]);

  const layout = readHeadlineLayout();
  const wrap = stage.wrapRef.current;
  if (layout && wrap) {
    const tr = stageTransform({
      cw: wrap.clientWidth,
      ch: wrap.clientHeight,
      size,
      zoom: stage.view.zoom,
      panX: stage.view.panX,
      panY: stage.view.panY,
    });
    seat.current = { box: boxToStage(layout.box, tr), size: layout.size * tr.scale, rtl: isArabic(active?.caption ?? '') };
  }
  const at = seat.current;
  if (!selected || !active || !at) return null;

  const font = studio.theme.arabicFont ?? studio.theme.font;
  const weight = studio.theme.headlineWeight || (at.rtl ? 900 : 800);
  const height = Math.max(at.size * 1.12, at.box.bottom - at.box.top);

  return (
    <textarea
      ref={ref}
      className="text-input"
      aria-label="headline"
      dir={at.rtl ? 'rtl' : 'ltr'}
      value={active.caption}
      spellCheck={false}
      autoCorrect="off"
      autoCapitalize="sentences"
      onChange={(e) => studio.updateShot(active.id, { caption: e.target.value })}
      onDoubleClick={(e) => e.stopPropagation()}
      style={{
        left: at.box.left,
        top: at.box.top,
        width: Math.max(64, at.box.right - at.box.left),
        height,
        fontFamily: `"${font}", system-ui, sans-serif`,
        fontWeight: weight,
        fontSize: Math.max(9, at.size),
        lineHeight: 1.12,
        textAlign: at.rtl ? 'right' : 'left',
      }}
    />
  );
}
