import { useRef, useState } from 'react';
import type { PlaySize } from '../../../domain/model/types.ts';
import { boxToStage, stageTransform } from '../../../domain/rules/stage-transform.ts';
import { HANDLE_RING_PX, PILL_H_PX, PILL_TOUCH_H_PX, PILL_TOUCH_W_PX, PILL_W_PX, markBox, markSize, pillLeft, pillVisible } from '../../../domain/rules/selection-size.ts';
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

  const edge: 'left' | 'right' = layout?.rtl ? 'left' : 'right';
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

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!col) return;
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { startX: e.clientX, startShare: col.share, baseWidth: col.baseWidth, edge };
    setResizing(true);
  };

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || !col || !layout) return;
    const dxDesign = (e.clientX - d.startX) / tr.scale;
    const grow = d.edge === 'left' ? -dxDesign : dxDesign;
    const wanted = d.startShare + grow / d.baseWidth;
    const minShare = Math.min(1, Math.max(0.2, layout.minWidth / d.baseWidth));
    const maxShare = col.maxShare ?? 1;
    // the handle stops at the width below which the copy stops reading, and says
    // so while the finger is still on it - not after the drag has ended
    tell(wanted < minShare - 0.001);
    const share = Math.min(maxShare, Math.max(minShare, wanted));
    studio.updateShot(active.id, { columnWidth: Math.round(share * 1000) / 1000 });
  };

  const onUp = () => {
    drag.current = null;
    setResizing(false);
  };

  // the marks sit outside the frame, so they never cover the glyphs it hugs
  const corners: { x: number; y: number; sx: -1 | 1; sy: -1 | 1 }[] = [
    { x: shown.left, y: shown.top, sx: -1, sy: -1 },
    { x: shown.right, y: shown.top, sx: 1, sy: -1 },
    { x: shown.left, y: shown.bottom, sx: -1, sy: 1 },
    { x: shown.right, y: shown.bottom, sx: 1, sy: 1 },
  ];
  // the handle sits clear of the ink, on the outside of the edge it grows
  const pillX = pillLeft(edge, edge === 'left' ? b.left : b.right, PILL_W_PX);

  return (
    <>
      <div className={resizing ? 'sel-frame sel-frame-resizing' : 'sel-frame'} style={{ left: shown.left, top: shown.top, width, height }} />
      {corners.map((c, i) => {
        const at = markBox(c, mark);
        return <span key={i} className="sel-mark" style={{ left: at.left, top: at.top, width: mark, height: mark, borderWidth: HANDLE_RING_PX }} />;
      })}
      {col && pillVisible(stage.view.zoom) ? (
        <div
          className="sel-pill-hit"
          role="separator"
          aria-label="column width"
          style={{ left: pillX - PILL_TOUCH_W_PX / 2, top: b.top + height / 2 - PILL_TOUCH_H_PX / 2, width: PILL_TOUCH_W_PX, height: PILL_TOUCH_H_PX }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          <span className="sel-pill" style={{ width: PILL_W_PX, height: PILL_H_PX }} />
        </div>
      ) : null}
    </>
  );
}
