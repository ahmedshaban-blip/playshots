import { useRef, useState } from 'react';
import type { PlaySize } from '../../../domain/model/types.ts';
import { boxToStage, stageTransform } from '../../../domain/rules/stage-transform.ts';
import type { Studio } from '../../state/use-studio.ts';
import type { StageApi } from './use-stage-view.ts';
import { readCopy, readHeadlineLayout } from './text-selection.ts';

/** The grab strip is 44 CSS px wide - a finger's width - whatever the frame's line looks like. */
const GRAB = 44;

/**
 * The frame's own control: a strip on the edge the column grows towards, which
 * widens or narrows the copy's column and nothing else. The drag is captured on
 * the strip, so it never turns into a stage pan, and it stops at the width below
 * which the copy would stop reading - and says so, instead of sliding quietly.
 */
export function ColumnHandles({ studio, stage, size }: { studio: Studio; stage: StageApi; size: PlaySize }) {
  const drag = useRef<{ startX: number; startShare: number; baseWidth: number; edge: 'left' | 'right' } | null>(null);
  const [note, setNote] = useState('');
  const layout = readHeadlineLayout();
  const record = readCopy();
  const wrap = stage.wrapRef.current;
  const active = studio.active;
  if (!layout || !record?.column || !wrap || !active || studio.selected !== 'headline') return null;

  const tr = stageTransform({
    cw: wrap.clientWidth,
    ch: wrap.clientHeight,
    size,
    zoom: stage.view.zoom,
    panX: stage.view.panX,
    panY: stage.view.panY,
  });
  const b = boxToStage(layout.box, tr);
  const col = record.column;
  const edge: 'left' | 'right' = layout.rtl ? 'left' : 'right';
  const top = Math.max(0, b.top);
  const height = Math.max(24, b.bottom - b.top);

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { startX: e.clientX, startShare: col.share, baseWidth: col.baseWidth, edge };
    setNote('');
  };

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const dxDesign = (e.clientX - d.startX) / tr.scale;
    const grow = d.edge === 'left' ? -dxDesign : dxDesign;
    const wanted = d.startShare + grow / d.baseWidth;
    const minShare = Math.min(1, Math.max(0.2, layout.minWidth / d.baseWidth));
    const maxShare = col.maxShare ?? 1;
    const share = Math.min(maxShare, Math.max(minShare, wanted));
    if (wanted < minShare - 0.001) setNote('min');
    else setNote('');
    studio.updateShot(active.id, { columnWidth: Math.round(share * 1000) / 1000 });
  };

  const onUp = () => {
    drag.current = null;
  };

  const style = edge === 'left' ? { left: b.left - GRAB / 2 } : { left: b.right - GRAB / 2 };

  return (
    <>
      <div
        className="column-grab"
        role="separator"
        aria-label="column width"
        style={{ ...style, top, height, width: GRAB }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onDoubleClick={(e) => e.stopPropagation()}
      >
        <span className="column-grip" />
      </div>
      {note === 'min' ? (
        <div className="column-note" style={{ left: Math.max(6, Math.min(b.left, wrap.clientWidth - 240)), top: Math.max(6, b.top - 34) }}>
          أضيق من كده النص مش هيتقرأ
        </div>
      ) : null}
    </>
  );
}
