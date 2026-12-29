import { useCallback, useEffect, useRef, useState } from 'react';
import type { PlaySize } from '../../../domain/model/types.ts';
import type { HeadlineLayout } from '../../../render/canvas/headline-layout.ts';
import { indexAt } from '../../../render/canvas/headline-layout.ts';
import type { BlockId } from '../../../domain/rules/text-runs.ts';
import type { BrandLine } from '../../../render/canvas/draw-brand.ts';
import { readBlockBox, readCopy } from './text-selection.ts';
import { inkCtx } from './ink-canvas.ts';
import type { Studio } from '../../state/use-studio.ts';
import type { StageApi, StageView } from './use-stage-view.ts';

export type StageMode = 'idle' | 'transform' | 'edit';

/** The caret's place inside a one-line block, as a character index. */
export function indexInLine(text: string, x: number, ctx: CanvasRenderingContext2D | null): number {
  if (!ctx || !text) return text.length;
  let best = 0;
  let bestD = Infinity;
  for (let k = 0; k <= text.length; k += 1) {
    const w = ctx.measureText(text.slice(0, k)).width;
    const d = Math.abs(w - x);
    if (d < bestD) {
      bestD = d;
      best = k;
    }
  }
  return best;
}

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

/** The face a lockup line was drawn in, for measuring where its caret goes. */
function lineCtx(line: BrandLine): CanvasRenderingContext2D | null {
  const c = inkCtx();
  if (!c) return null;
  c.font = `${line.weight} ${line.size}px "${line.font}", system-ui, sans-serif`;
  return c;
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
  // which block's field is open: the headline is a wrapped block, the app name
  // and the tagline are one line each, and they edit differently
  const [block, setBlock] = useState<BlockId | null>(null);
  // the mode a handler can trust inside the gesture that changed it
  const modeRef = useRef<StageMode>('idle');
  const lastTap = useRef<{ at: number; x: number; y: number } | null>(null);
  const caretAsk = useRef<number | null>(null);
  const before = useRef<StageView | null>(null);
  const lastLayout = useRef<HeadlineLayout | null>(null);

  const clear = useCallback(() => {
    modeRef.current = 'idle';
    setMode('idle');
    setBlock(null);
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
    (e: React.PointerEvent, point: { x: number; y: number }, layout: HeadlineLayout, which: BlockId) => {
      const now = e.timeStamp || Date.now();
      const prev = lastTap.current;
      // A tap on the block that is already selected opens it for editing, however
      // long ago it was selected: that is the rule in the editor this follows, and
      // a 320ms window made a deliberate second tap look ignored. The window still
      // covers the other case, a tap on a block that was not selected yet.
      // A block the user added is dragged by its first press: only a real double tap
      // opens it for typing, or the copy could never be moved once it was selected.
      const free = which.startsWith('free:');
      const already = studio.selected === which && !free;
      const quick = already || (prev !== null && now - prev.at < DOUBLE_TAP_MS);
      const near = already || (prev !== null && Math.abs(prev.x - e.clientX) < DOUBLE_TAP_SLOP_PX && Math.abs(prev.y - e.clientY) < DOUBLE_TAP_SLOP_PX);
      lastTap.current = { at: now, x: e.clientX, y: e.clientY };
      studio.setSelected(which);
      if (!quick || !near) {
        modeRef.current = 'transform';
        setMode('transform');
        return;
      }
      // The headline wraps, so its caret comes from the line the tap landed on;
      // a lockup line is one line, so the caret comes from the tap's own x.
      const line = which === 'headline' || which.startsWith('free:') ? null : readCopy()?.lines?.[which as 'appName' | 'tagline'] ?? null;
      const box = which === 'headline' ? layout.box : readBlockBox(which);
      // a block the user added is drawn at the copy's size, so it has glyphs to edit
      const glyph = which === 'headline' ? layout.size : free ? readCopy()?.size ?? 0 : line?.size ?? 0;
      if (!box || !glyph) return;
      const local = line ? (line.align === 'right' ? line.box.right - point.x : point.x - line.box.left) : 0;
      caretAsk.current = free ? 0 : line ? indexInLine(line.text, local, lineCtx(line)) : indexAt(layout, point.x, point.y);
      lastLayout.current = layout;
      // The view does not move. Canva edits the text where it sits, at the size it
      // is drawn, and the zoom this used to do (a fit for a 22px glyph) broke the
      // page under it: the design jumped, the browser scrolled to follow the
      // field, and the keyboard then covered what the zoom had moved. `before`
      // still holds the view so leaving can restore it if anything else moves it.
      before.current = stage.view;
      setBlock(which);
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
    if (!field) return;
    field.focus({ preventScroll: true });
    const node = field.firstChild;
    // a one-line block holds a single text node: its caret is an offset in that
    // node. A wrapped block is one element per line, and its index is resolved
    // to a line and then to an offset inside it.
    if (node && node.nodeType === Node.TEXT_NODE) {
      const range = document.createRange();
      range.setStart(node, Math.min(at, (node as Text).length));
      range.collapse(true);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      return;
    }
    const layout = lastLayout.current;
    if (layout) placeCaret(field, layout, at);
  }, [fieldRef]);

  /**
   * The field is a new element on the render that follows the tap, so the release
   * that should focus it can run before it exists: the caret was placed in nothing
   * and the keyboard never opened. Once the mode is edit and a caret is still
   * waiting, the same focus is run again on the next frame, when the field is there.
   */
  useEffect(() => {
    if (mode !== 'edit' || caretAsk.current === null) return;
    const id = requestAnimationFrame(() => release());
    return () => cancelAnimationFrame(id);
  }, [mode, release]);

  return { mode, modeRef, block, press, release, clear };
}
