import { useEffect, useRef } from 'react';
import type { PlaySize } from '../../../domain/model/types.ts';
import { isArabic } from '../../../domain/rules/caption.ts';
import { boxToStage, stageTransform } from '../../../domain/rules/stage-transform.ts';
import type { Studio } from '../../state/use-studio.ts';
import type { StageApi } from './use-stage-view.ts';
import { readHeadlineLayout } from './text-selection.ts';
import type { Caret } from './text-overlay.tsx';

/**
 * The keyboard end of the inline editor.
 *
 * The glyphs are the canvas's own, so this field is invisible: it holds the value,
 * the focus and the selection, and the caret and the highlight are painted from
 * the same layout the glyphs came from. That is why a tap can put the caret
 * exactly under the finger on any line - the field never has to guess where the
 * text is.
 */
export function TextInput({
  studio,
  stage,
  size,
  caret,
  onCaret,
  fieldRef,
}: {
  studio: Studio;
  stage: StageApi;
  size: PlaySize;
  caret: Caret;
  onCaret: (next: Caret) => void;
  fieldRef: React.RefObject<HTMLTextAreaElement | null>;
}) {
  const selected = studio.selected === 'headline';
  const active = studio.active;
  const layout = readHeadlineLayout();
  const wrap = stage.wrapRef.current;
  const last = useRef<{ left: number; top: number; width: number; height: number }>({ left: 0, top: 0, width: 1, height: 1 });

  if (layout && wrap) {
    const tr = stageTransform({
      cw: wrap.clientWidth,
      ch: wrap.clientHeight,
      size,
      zoom: stage.view.zoom,
      panX: stage.view.panX,
      panY: stage.view.panY,
    });
    const b = boxToStage(layout.box, tr);
    last.current = { left: b.left, top: b.top, width: Math.max(2, b.right - b.left), height: Math.max(2, b.bottom - b.top) };
  }

  // keep the field's selection in step with the one the overlay draws
  useEffect(() => {
    const el = fieldRef.current;
    if (!el || document.activeElement !== el) return;
    if (el.selectionStart !== caret.start || el.selectionEnd !== caret.end) el.setSelectionRange(caret.start, caret.end);
  }, [caret.start, caret.end, fieldRef]);

  if (!selected || !active) return null;

  const at = last.current;
  const rtl = isArabic(active.caption);

  return (
    <textarea
      ref={fieldRef}
      className="text-input"
      aria-label="headline"
      dir={rtl ? 'rtl' : 'ltr'}
      value={active.caption}
      spellCheck={false}
      autoCorrect="off"
      autoCapitalize="sentences"
      onChange={(e) => studio.updateShot(active.id, { caption: e.target.value })}
      onSelect={(e) => {
        const el = e.currentTarget;
        onCaret({ start: el.selectionStart, end: el.selectionEnd });
      }}
      onDoubleClick={(e) => e.stopPropagation()}
      style={{ left: at.left, top: at.top, width: at.width, height: at.height }}
    />
  );
}
