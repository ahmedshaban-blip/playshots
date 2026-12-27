import { useEffect, useRef, useState } from 'react';
import type { PlaySize } from '../../../domain/model/types.ts';
import { boxToStage, stageTransform } from '../../../domain/rules/stage-transform.ts';
import { DOT_TOUCH_PX, HANDLE_RING_PX, PILL_H_PX, PILL_W_PX, markSize, pillVisible } from '../../../domain/rules/selection-size.ts';
import type { Studio } from '../../state/use-studio.ts';
import type { StageApi } from './use-stage-view.ts';
import { readBlockBox, readCopy, readHeadlineLayout } from './text-selection.ts';

/**
 * The selected headline's frame: one hairline, four small corner marks, and the
 * column-width handle on the edge the column grows towards.
 *
 * It is drawn in CSS pixels over the canvas rather than inside it, which is what
 * makes it scale-invariant: the border is one pixel at 35% zoom and at 300%, the
 * marks keep their size, and their touch targets keep theirs. Everything is
 * positioned from the box the composer actually painted, so the frame cannot
 * drift away from the glyphs it frames.
 */
export function SelectionFrame({ studio, stage, size, onNotice }: { studio: Studio; stage: StageApi; size: PlaySize; onNotice: (text: string) => void }) {
  const drag = useRef<{ startX: number; startShare: number; baseWidth: number; edge: 'left' | 'right' } | null>(null);
  // a corner drag scales the block: the type grows and the box grows with it, so
  // the copy keeps its wrap while everything about it gets bigger
  const scaleDrag = useRef<{ dist: number; scale: number; share: number } | null>(null);
  // the height handle: the bottom edge of the box, dragged to say how many lines
  const heightDrag = useRef<{ startY: number; height: number } | null>(null);
  // While the width handle is being dragged the frame shows the column being set,
  // not the ink: the ink does not move when a short line gets a wider column, so a
  // frame on the ink gives the finger no feedback at all and reads as a dead handle.
  const [resizing, setResizing] = useState(false);
  const below = useRef(false);
  const block = studio.selected;
  const record = readCopy();
  const wrap = stage.wrapRef.current;
  const active = studio.active;
  if (!block || !wrap || !active) return null;
  // The frame outlines whichever block is selected: the headline hugs its ink,
  // and so do the app name and the tagline, each from its own painted box.
  const layout = block === 'headline' ? readHeadlineLayout() : null;
  const ink = block === 'headline' ? layout?.tight ?? layout?.box ?? null : readBlockBox(block);
  if (!ink) return null;

  const tr = stageTransform({
    cw: wrap.clientWidth,
    ch: wrap.clientHeight,
    size,
    zoom: stage.view.zoom,
    panX: stage.view.panX,
    panY: stage.view.panY,
  });
  const b = boxToStage(ink, tr);
  // the column and its handle belong to the headline: it is the block that wraps
  const col = layout ? record?.column : undefined;
  const columnBox = col && layout
    ? boxToStage(
        { left: col.left, right: col.left + col.width, top: layout.box.top, bottom: layout.box.bottom },
        tr,
      )
    : b;

  const shown = resizing && col ? columnBox : b;
  const width = Math.max(1, shown.right - shown.left);
  const height = Math.max(1, shown.bottom - shown.top);
  // the marks fit the box: a lockup line is one line of small type, and a
  // full-size mark would cover the glyphs it points at
  const mark = markSize(stage.view.zoom, width, height);

  const tell = (min: boolean) => {
    if (min === below.current) return;
    below.current = min;
    onNotice(min ? 'minWidth' : '');
  };

  const onSideDown = (e: React.PointerEvent<HTMLSpanElement>, side: 'left' | 'right') => {
    if (!col) return;
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { startX: e.clientX, startShare: col.share, baseWidth: col.baseWidth, edge: side };
    setResizing(true);
  };

  const onMove = (e: React.PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || !col || !layout) return;
    const dxDesign = (e.clientX - d.startX) / tr.scale;
    const grow = d.edge === 'left' ? -dxDesign : dxDesign;
    const wanted = d.startShare + grow / d.baseWidth;
    // The composer keeps the copy at or above the store floor on its own, so the
    // handle may narrow the column; refusing to move is what made it feel dead.
    const minShare = Math.min(1, Math.max(0.35, layout.minWidth / d.baseWidth));
    const maxShare = col.maxShare ?? 1;
    // the handle stops at the width below which the copy stops reading, and says
    // so while the finger is still on it - not after the drag has ended
    tell(wanted < minShare - 0.001);
    const share = Math.min(maxShare, Math.max(minShare, wanted));
    studio.updateShot(active.id, { columnWidth: Math.round(share * 1000) / 1000 });
  };

  const onCornerDown = (e: React.PointerEvent<HTMLSpanElement>, x: number, y: number) => {
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const cx = shown.left + width / 2;
    const cy = shown.top + height / 2;
    scaleDrag.current = {
      dist: Math.max(8, Math.hypot(e.clientX - cx, e.clientY - cy)),
      scale: studio.theme.headlineScale || 1,
      share: col?.share ?? 1,
    };
    void x;
    void y;
    setResizing(true);
  };

  const onCornerMove = (e: React.PointerEvent<HTMLSpanElement>) => {
    const d = scaleDrag.current;
    if (!d || !col) return;
    const cx = shown.left + width / 2;
    const cy = shown.top + height / 2;
    const ratio = Math.max(0.2, Math.hypot(e.clientX - cx, e.clientY - cy) / d.dist);
    const nextScale = Math.min(2.5, Math.max(0.3, Math.round(d.scale * ratio * 1000) / 1000));
    const maxShare = col.maxShare ?? 1;
    const nextShare = Math.min(maxShare, Math.max(0.35, d.share * ratio));
    studio.patchTheme({ headlineScale: nextScale });
    studio.updateShot(active.id, { columnWidth: Math.round(nextShare * 1000) / 1000 });
  };

  const onHeightDown = (e: React.PointerEvent<HTMLSpanElement>) => {
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    heightDrag.current = { startY: e.clientY, height: Math.max(1, columnBox.bottom - columnBox.top) };
    setResizing(true);
  };

  const onHeightMove = (e: React.PointerEvent<HTMLSpanElement>) => {
    const d = heightDrag.current;
    if (!d) return;
    const next = d.height + (e.clientY - d.startY) / tr.scale;
    // a box is at least one line tall, and never taller than the room it has
    const floor = Math.max(8, layout?.lineHeight ?? 8);
    studio.updateShot(active.id, { textHeight: Math.round(Math.max(floor, next)) });
  };

  const onUp = () => {
    drag.current = null;
    scaleDrag.current = null;
    heightDrag.current = null;
    setResizing(false);
  };

  // A pointerup can be missed when the element under the finger is re-rendered
  // mid-drag (a height or width change repaints the block), and the frame would
  // then stay on the box instead of going back to the ink. One window listener
  // ends the drag whatever the element did.
  useEffect(() => {
    if (!resizing) return;
    const end = () => onUp();
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    return () => {
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
  });

  // Canva puts every dot centred on the frame's own line, so the marks sit on the
  // corners and not beside them: the dot's centre is the corner, and its 32px hit
  // area reaches out past it in every direction.
  const corners: { x: number; y: number; sx: -1 | 1; sy: -1 | 1 }[] = [
    { x: shown.left, y: shown.top, sx: -1, sy: -1 },
    { x: shown.right, y: shown.top, sx: 1, sy: -1 },
    { x: shown.left, y: shown.bottom, sx: -1, sy: 1 },
    { x: shown.right, y: shown.bottom, sx: 1, sy: 1 },
  ];
  // The side handles sit on the box's edges, not on the ink: the frame hugs the
  // glyphs, and the gap between the frame and a handle is exactly the width the
  // copy has been given and not used.

  return (
    <>
      <div className={resizing ? 'sel-frame sel-frame-resizing' : 'sel-frame'} style={{ left: shown.left, top: shown.top, width, height }} />
      {corners.map((c, i) => {
        const at = { left: c.x - mark / 2, top: c.y - mark / 2 };
        return (
          <span
            key={i}
            className="sel-dot-hit"
            role="button"
            aria-label="scale"
            style={{ left: at.left + mark / 2 - DOT_TOUCH_PX / 2, top: at.top + mark / 2 - DOT_TOUCH_PX / 2, width: DOT_TOUCH_PX, height: DOT_TOUCH_PX }}
            onPointerDown={(e) => onCornerDown(e, c.x, c.y)}
            onPointerMove={onCornerMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          >
            <span className="sel-mark" style={{ width: mark, height: mark, borderWidth: HANDLE_RING_PX }} />
          </span>
        );
      })}
      {col ? (
        <span
          className="sel-dot-hit"
          role="separator"
          aria-label="block height"
          style={{
            left: columnBox.left + (columnBox.right - columnBox.left) / 2 - DOT_TOUCH_PX / 2,
            top: columnBox.bottom - DOT_TOUCH_PX / 2,
            width: DOT_TOUCH_PX,
            height: DOT_TOUCH_PX,
          }}
          onPointerDown={onHeightDown}
          onPointerMove={onHeightMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          <span className="sel-mark" style={{ width: mark, height: mark, borderWidth: HANDLE_RING_PX }} />
        </span>
      ) : null}
      {col && pillVisible(stage.view.zoom)
        ? (['left', 'right'] as const).map((side) => (
            <span
              key={side}
              className="sel-dot-hit"
              role="separator"
              aria-label="column width"
              style={{
                left: (side === 'left' ? columnBox.left : columnBox.right) - DOT_TOUCH_PX / 2,
                top: columnBox.top + (columnBox.bottom - columnBox.top) / 2 - DOT_TOUCH_PX / 2,
                width: DOT_TOUCH_PX,
                height: DOT_TOUCH_PX,
              }}
              onPointerDown={(e) => onSideDown(e, side)}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
            >
              <span className="sel-pill" style={{ width: PILL_W_PX, height: PILL_H_PX }} />
            </span>
          ))
        : null}
    </>
  );
}
