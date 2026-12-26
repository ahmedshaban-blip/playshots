import { useEffect } from 'react';
import type { Studio } from '../../state/use-studio.ts';
import { sizeByKey } from '../../../domain/model/sizes.ts';
import { useI18n } from '../../../i18n/use-i18n.ts';
import { useStageGestures } from './use-stage-gestures.ts';
import { emptyShot } from '../../state/shot-factory.ts';
import type { StageApi } from './use-stage-view.ts';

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
        onPointerDown={gestures.onPointerDown}
        onPointerMove={gestures.onPointerMove}
        onPointerUp={gestures.onPointerUp}
        onPointerCancel={gestures.onPointerUp}
      />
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
