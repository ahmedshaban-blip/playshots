import { useEffect, useRef, useState } from 'react';
import type { Studio } from '../../state/use-studio.ts';
import { sizeByKey } from '../../../domain/model/sizes.ts';
import { useI18n } from '../../../i18n/use-i18n.ts';
import { useStageGestures } from './use-stage-gestures.ts';
import { emptyShot } from '../../state/shot-factory.ts';
import type { StageApi } from './use-stage-view.ts';
import { TextInput } from './text-input.tsx';
import { TextOverlay, type Caret } from './text-overlay.tsx';
import { ColumnHandles } from './column-handles.tsx';
import { TextToolbar } from './text-toolbar.tsx';
import { readHeadlineLayout } from './text-selection.ts';
import { indexAt } from '../../../render/canvas/headline-layout.ts';
import { inside, pointToDesign, stageTransform } from '../../../domain/rules/stage-transform.ts';

export function CanvasStage({ studio, stage }: { studio: Studio; stage: StageApi }) {
  const { t } = useI18n();
  const size = sizeByKey(studio.sizeKey);
  const active = studio.active;
  const fieldRef = useRef<HTMLTextAreaElement | null>(null);
  const [caret, setCaret] = useState<Caret>({ start: 0, end: 0 });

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

  // A tap inside the headline puts the caret where the glyphs say it belongs, from
  // the same layout that drew them; the field is focused in the same gesture so the
  // keyboard opens on the tap itself.
  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const wrap = stage.wrapRef.current;
    if (wrap && active) {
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
      if (layout && inside(layout.box, point.x, point.y)) {
        const at = indexAt(layout, point.x, point.y);
        studio.setSelected('headline');
        const field = fieldRef.current;
        if (field) {
          field.focus({ preventScroll: true });
          field.setSelectionRange(at, at);
        }
        setCaret({ start: at, end: at });
        return;
      }
      studio.setSelected(null);
    }
    gestures.onPointerDown(event);
  };
  const { onWheel } = gestures;
  useEffect(() => {
    const canvas = stage.canvasRef.current;
    if (!canvas) return;
    const listener = (e: WheelEvent) => onWheel(e);
    canvas.addEventListener('wheel', listener, { passive: false });
    return () => canvas.removeEventListener('wheel', listener);
  }, [onWheel, stage.canvasRef]);

  return (
    <div className="stage" ref={stage.wrapRef} data-drag={gestures.dragging} onDoubleClick={stage.reset}>
      <canvas
        ref={stage.canvasRef}
        className="stage-canvas"
        onPointerDown={onPointerDown}
        onPointerMove={gestures.onPointerMove}
        onPointerUp={gestures.onPointerUp}
        onPointerCancel={gestures.onPointerUp}
      />
      {active ? <TextOverlay studio={studio} stage={stage} size={size} caret={caret} /> : null}
      {active ? (
        <TextInput studio={studio} stage={stage} size={size} caret={caret} onCaret={setCaret} fieldRef={fieldRef} />
      ) : null}
      {active ? <ColumnHandles studio={studio} stage={stage} size={size} /> : null}
      {active ? <TextToolbar studio={studio} stage={stage} size={size} /> : null}
      {active ? (
        <div className="stage-hint">
          <span>{t('hint')}</span>
        </div>
      ) : (
        <div className="empty-stage">
          <div className="glyph">🖼️</div>
          <b>{t('emptyTitle')}</b>
          <p>{t('emptyBody')}</p>
        </div>
      )}
    </div>
  );
}
