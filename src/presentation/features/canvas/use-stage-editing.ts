import { useCallback, useRef, useState } from 'react';
import type { PlaySize } from '../../../domain/model/types.ts';
import { editView } from '../../../domain/rules/edit-view.ts';
import type { HeadlineLayout } from '../../../render/canvas/headline-layout.ts';
import { indexAt } from '../../../render/canvas/headline-layout.ts';
import type { TextBlockId } from '../../../domain/rules/text-runs.ts';
import type { Studio } from '../../state/use-studio.ts';
import type { StageApi, StageView } from './use-stage-view.ts';

export type StageMode = 'idle' | 'transform' | 'edit';

/**
 * Puts the caret at a caption index inside the editable layer.
 *
 * The caption's index space counts a line break once; the editable layer holds
 * one block per drawn line, so the index is resolved to its line and then to an
 * offset inside that line's text node.
 */
function placeCaret(field: HTMLElement, layout: HeadlineLayout, index: number): void {
  const run = layout.runs.find((r) => index >= r.from && index <= r.to) ?? layout.runs[layout.runs.length - 1];
  if (!run) return;
  const line = field.children[layout.runs.indexOf(run)] as HTMLElement | undefined;
  if (!line) return;
  const offset = Math.max(0, Math.min(run.text.length, index - run.from));
  const node = line.firstChild;
  const range = document.createRange();
  if (node && node.nodeType === Node.TEXT_NODE) range.setStart(node, Math.min(offset, (node as Text).length));
  else range.setStart(line, Math.min(offset, line.childNodes.length));
  range.collapse(true);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

const DOUBLE_TAP_MS = 320;
const DOUBLE_TAP_SLOP_PX = 32;

/**
 * The two modes the canvas has, and the tap that moves between them.
 *
 * A tap selects: the frame and its handles appear and the text is a thing to
 * transform. A second tap on the selected text opens it for editing: the stage
 * zooms to an editing size, the frame gives way to the field, and the caret lands
 * where the finger is. Tapping outside leaves both and puts the stage back where
 * it was, so editing never costs the user their view of the design.
 */
export function useStageEditing(studio: Studio, stage: StageApi, size: PlaySize, fieldRef: React.RefObject<HTMLDivElement | null>) {
  const [mode, setMode] = useState<StageMode>('idle');
  // the mode a handler can trust inside the gesture that changed it
  const modeRef = useRef<StageMode>('idle');
  const lastTap = useRef<{ at: number; x: number; y: number } | null>(null);
  const caretAsk = useRef<number | null>(null);
  const before = useRef<StageView | null>(null);
  const lastLayout = useRef<HeadlineLayout | null>(null);

  const clear = useCallback(() => {
    modeRef.current = 'idle';
    setMode('idle');
    studio.setSelected(null);
    lastTap.current = null;
    fieldRef.current?.blur();
    const back = before.current;
    before.current = null;
    if (back) {
      stage.setView(back);
      // the canvas only repaints when it is asked to: a view change without this
      // moves the overlays and leaves the design behind
      stage.invalidate(1);
    }
  }, [studio, stage, fieldRef]);

  /** A press inside a block: the first selects it, the second opens it for editing. */
  const press = useCallback(
    (e: React.PointerEvent, point: { x: number; y: number }, layout: HeadlineLayout, block: TextBlockId) => {
      const now = e.timeStamp || Date.now();
      const prev = lastTap.current;
      const quick = prev !== null && now - prev.at < DOUBLE_TAP_MS;
      const near = prev !== null && Math.abs(prev.x - e.clientX) < DOUBLE_TAP_SLOP_PX && Math.abs(prev.y - e.clientY) < DOUBLE_TAP_SLOP_PX;
      lastTap.current = { at: now, x: e.clientX, y: e.clientY };
      studio.setSelected(block);
      // Only the headline has an editable field so far: a tap on the name or the
      // tagline selects it, and the field follows in the next step.
      if (block !== 'headline') {
        lastTap.current = null;
        modeRef.current = 'transform';
        setMode('transform');
        return;
      }
      if (!quick || !near) {
        modeRef.current = 'transform';
        setMode('transform');
        return;
      }
      caretAsk.current = indexAt(layout, point.x, point.y);
      lastLayout.current = layout;
      before.current = stage.view;
      const wrap = stage.wrapRef.current;
      if (wrap) {
        stage.setView(editView({ size, box: layout.box, glyph: layout.size, cw: wrap.clientWidth, ch: wrap.clientHeight }));
        stage.invalidate(1);
      }
      modeRef.current = 'edit';
      setMode('edit');
    },
    [studio, stage, size],
  );

  /**
   * The field is focused on release, not on press: a mobile browser only opens
   * the keyboard for a focus that happens inside a completed gesture.
   */
  const release = useCallback(() => {
    const at = caretAsk.current;
    if (at === null) return;
    caretAsk.current = null;
    const field = fieldRef.current;
    const layout = lastLayout.current;
    if (!field || !layout) return;
    field.focus({ preventScroll: true });
    placeCaret(field, layout, at);
  }, [fieldRef]);

  return { mode, modeRef, press, release, clear };
}
