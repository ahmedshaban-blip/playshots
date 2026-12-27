import { useRef, useState } from 'react';
import type { PlaySize } from '../../../domain/model/types.ts';
import { boxToStage, stageTransform } from '../../../domain/rules/stage-transform.ts';
import { DOT_TOUCH_PX, HANDLE_RING_PX, PILL_H_PX, PILL_W_PX, handleSize, pillVisible } from '../../../domain/rules/selection-size.ts';
import type { Studio } from '../../state/use-studio.ts';
import type { StageApi } from './use-stage-view.ts';
import { readCopy, readHeadlineLayout } from './text-selection.ts';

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
  // While the width handle is being dragged the frame shows the column being set,
  // not the ink: the ink does not move when a short line gets a wider column, so a
  // frame on the ink gives the finger no feedback at all and reads as a dead handle.
  const [resizing, setResizing] = useState(false);
  const below = useRef(false);
  const layout = readHeadlineLayout();
  const record = readCopy();
  const wrap = stage.wrapRef.current;
  const active = studio.active;
  if (!layout || !record?.column || !wrap || !active) return null;

  const tr = stageTransform({
    cw: wrap.clientWidth,
    ch: wrap.clientHeight,
    size,
    zoom: stage.view.zoom,
    panX: stage.view.panX,
    panY: stage.view.panY,
  });
  const b = boxToStage(layout.tight ?? layout.box, tr);
  const col = record.column;
  const columnBox = boxToStage(
    { left: col.left, right: col.left + col.width, top: layout.box.top, bottom: layout.box.bottom },
    tr,
  );

  const mark = handleSize(stage.view.zoom);
  const shown = resizing ? columnBox : b;
  const width = Math.max(1, shown.right - shown.left);
  const height = Math.max(1, shown.bottom - shown.top);

  const tell = (min: boolean) => {
    if (min === below.current) return;
    below.current = min;
    onNotice(min ? 'minWidth' : '');
  };

  const onSideDown = (e: React.PointerEvent<HTMLSpanElement>, side: 'left' | 'right') => {
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { startX: e.clientX, startShare: col.share, baseWidth: col.baseWidth, edge: side };
    setResizing(true);
  };

  const onMove = (e: React.PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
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

  const onUp = () => {
    drag.current = null;
    scaleDrag.current = null;
    setResizing(false);
  };

  const corners: [number, number][] = [
    [shown.left, shown.top],
    [shown.right, shown.top],
    [shown.left, shown.bottom],
    [shown.right, shown.bottom],
  ];
  // The handle sits on the box's edge, not on the ink: the frame hugs the glyphs,
  // and the gap between the frame and the handle is exactly the width the copy has
  // been given and not used. A handle pinned to the ink would show neither, and it
  // would not move when the finger does.

  return (
    <>
      <div className={resizing ? 'sel-frame sel-frame-resizing' : 'sel-frame'} style={{ left: shown.left, top: shown.top, width, height }} />
      {corners.map(([x, y], i) => (
        <span
          key={i}
          className="sel-dot-hit"
          role="button"
          aria-label="scale"
          style={{ left: x - DOT_TOUCH_PX / 2, top: y - DOT_TOUCH_PX / 2, width: DOT_TOUCH_PX, height: DOT_TOUCH_PX }}
          onPointerDown={(e) => onCornerDown(e, x, y)}
          onPointerMove={onCornerMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          <span className="sel-mark" style={{ width: mark, height: mark, borderWidth: HANDLE_RING_PX }} />
        </span>
      ))}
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
