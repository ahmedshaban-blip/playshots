import { useEffect } from 'react';
import type { Studio } from '../../state/use-studio.ts';
import { sizeByKey } from '../../../domain/model/sizes.ts';
import { useI18n } from '../../../i18n/use-i18n.ts';
import { useStageGestures } from './use-stage-gestures.ts';
import { emptyShot } from '../../state/shot-factory.ts';
import type { StageApi } from './use-stage-view.ts';
import { TextInput } from './text-input.tsx';
import { TextOverlay } from './text-overlay.tsx';
import { TextToolbar } from './text-toolbar.tsx';
import { readHeadlineBox } from './text-selection.ts';
import { inside, pointToDesign, stageTransform } from '../../../domain/rules/stage-transform.ts';

export function CanvasStage({ studio, stage }: { studio: Studio; stage: StageApi }) {
  const { t } = useI18n();
  const size = sizeByKey(studio.sizeKey);
  const active = studio.active;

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

  // A click on the headline selects it; anywhere else clears the selection and
  // the gesture layer keeps doing what it did before.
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
      const box = readHeadlineBox();
      if (box && inside(box, point.x, point.y)) {
        studio.setSelected('headline');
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
      {active ? <TextOverlay studio={studio} stage={stage} size={size} /> : null}
      {active ? <TextInput studio={studio} stage={stage} size={size} /> : null}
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
