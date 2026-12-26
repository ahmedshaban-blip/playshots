import type { Studio } from '../../state/use-studio.ts';
import { sizeByKey } from '../../../domain/model/sizes.ts';
import { ensureImage, getImage } from '../../../render/image-cache.ts';
import { useStageView } from './use-stage-view.ts';
import { CanvasStage } from './canvas-stage.tsx';
import { StageToolbar } from './stage-toolbar.tsx';
import type { SizeKey } from '../../../domain/model/types.ts';

export function StagePanel({
  studio,
  safeZone,
  onSafeZone,
}: {
  studio: Studio;
  safeZone: boolean;
  onSafeZone: (next: boolean) => void;
}) {
  const size = sizeByKey(studio.sizeKey);
  const active = studio.active;
  const theme = studio.theme;
  const buildArgs = () =>
    active
      ? {
          size,
          shot: active,
          theme,
          screen: getImage(active.src),
          background: getImage(active.bg),
          safeZone,
        }
      : null;

  const stage = useStageView(buildArgs, [
    active?.id,
    active?.src,
    active?.bg,
    active?.caption,
    active?.accent,
    active?.badge,
    active?.tilt,
    active?.phoneScale,
    theme,
    studio.sizeKey,
    safeZone,
  ]);

  if (active) {
    const bump = () => stage.invalidate(1);
    ensureImage(active.src, bump);
    ensureImage(active.bg, bump);
  }

  return (
    <>
      <StageToolbar
        sizeKey={studio.sizeKey}
        onSize={(key: SizeKey) => studio.setSizeKey(key)}
        safeZone={safeZone}
        onSafeZone={onSafeZone}
        zoomPct={stage.zoomPct}
        onReset={stage.reset}
      />
      <CanvasStage studio={studio} stage={stage} />
    </>
  );
}
