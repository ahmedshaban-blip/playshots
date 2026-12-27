import { useEffect, useRef, useState } from 'react';
import type { Studio } from '../../state/use-studio.ts';
import { sizeByKey } from '../../../domain/model/sizes.ts';
import { useI18n } from '../../../i18n/use-i18n.ts';
import { useStageGestures } from './use-stage-gestures.ts';
import { emptyShot } from '../../state/shot-factory.ts';
import type { StageApi } from './use-stage-view.ts';
import { TextInput } from './text-input.tsx';
import { SelectionFrame } from './selection-frame.tsx';
import { TextDock } from './text-dock.tsx';
import { StageNotice } from './stage-notice.tsx';
import { useStageEditing } from './use-stage-editing.ts';
import { readHeadlineLayout } from './text-selection.ts';
import { inside, pointToDesign, stageTransform } from '../../../domain/rules/stage-transform.ts';

export function CanvasStage({ studio, stage, editingRef }: { studio: Studio; stage: StageApi; editingRef: React.RefObject<boolean> }) {
  const { t } = useI18n();
  const size = sizeByKey(studio.sizeKey);
  const active = studio.active;
  const fieldRef = useRef<HTMLDivElement | null>(null);
  const editing = useStageEditing(studio, stage, size, fieldRef);
  const [notice, setNotice] = useState('');

  const gestures = useStageGestures({
    size,
    shot: active ?? emptyShot(''),
    theme: studio.theme,
    view: stage.view,
    setView: stage.setView,
    wrapRef: stage.wrapRef,
    scale: stage.scale,
    onShot: (patch) => {
      if (active) studio.updateShot(active.id, patch);
    },
    invalidate: stage.invalidate,
    reset: stage.reset,
  });

  /** The press, in design pixels, and the layout that says where the copy is. */
  const hit = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const wrap = stage.wrapRef.current;
    if (!wrap || !active) return null;
    const rect = wrap.getBoundingClientRect();
    const tr = stageTransform({
      cw: wrap.clientWidth,
      ch: wrap.clientHeight,
      size,
      zoom: stage.view.zoom,
      panX: stage.view.panX,
      panY: stage.view.panY,
    });
    const point = pointToDesign(event.clientX - rect.left, event.clientY - rect.top, tr);
    const layout = readHeadlineLayout();
    if (!layout || !inside(layout.box, point.x, point.y)) return null;
    // the painted column: what the block occupies, and what a move keeps inside
    const box = layout.box;
    return { point, layout, box };
  };

  const leave = () => {
    setNotice('');
    editing.clear();
  };

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const at = hit(event);
    if (editing.mode === 'edit') {
      // the field covers the copy, so a press here is a press outside it
      if (!at) leave();
      return;
    }
    if (!at) {
      leave();
      gestures.onPointerDown(event);
      return;
    }
    editing.press(event, at.point, at.layout);
    // In block mode the copy is an object: a drag from here moves it, and a tap
    // that opened the field must not also start a move.
    if (editing.modeRef.current !== 'edit') gestures.beginCopy(event, at.box);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (editing.mode !== 'edit') gestures.onPointerMove(event);
  };

  const onPointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    gestures.onPointerUp(event);
    editing.release();
  };

  const { onWheel } = gestures;
  useEffect(() => {
    const canvas = stage.canvasRef.current;
    if (!canvas) return;
    const listener = (e: WheelEvent) => onWheel(e);
    canvas.addEventListener('wheel', listener, { passive: false });
    return () => canvas.removeEventListener('wheel', listener);
  }, [onWheel, stage.canvasRef]);

  const selected = studio.selected === 'headline';
  const editingNow = editing.mode === 'edit';

  // The canvas must stop drawing the glyphs while the field is the visible text,
  // and it must do that before the field appears, or one frame shows both.
  useEffect(() => {
    editingRef.current = editingNow;
    stage.invalidate(1);
  }, [editingNow, editingRef, stage]);

  return (
    <div className="stage" ref={stage.wrapRef} data-drag={gestures.dragging} data-mode={editing.mode} onDoubleClick={() => {
        if (editing.modeRef.current !== 'edit') stage.reset();
      }}>
      <canvas
        ref={stage.canvasRef}
        className="stage-canvas"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      />
      {active && selected ? <SelectionFrame studio={studio} stage={stage} size={size} onNotice={setNotice} /> : null}
      {active && editingNow ? <TextInput studio={studio} stage={stage} size={size} fieldRef={fieldRef} /> : null}
      {active && selected ? <TextDock studio={studio} stage={stage} size={size} onDone={leave} /> : null}
      <StageNotice text={notice} />
      {active && !selected ? (
        <div className="stage-hint">
          <span>{t('hint')}</span>
        </div>
      ) : null}
      {active ? null : (
        <div className="empty-stage">
          <div className="glyph">🖼️</div>
          <b>{t('emptyTitle')}</b>
          <p>{t('emptyBody')}</p>
        </div>
      )}
    </div>
  );
}
