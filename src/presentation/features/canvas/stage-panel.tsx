import type { Studio } from '../../state/use-studio.ts';
import { sizeByKey } from '../../../domain/model/sizes.ts';
import { ensureImage, getImage } from '../../../render/image-cache.ts';
import { useStageView } from './use-stage-view.ts';
import { usePalette } from '../../state/use-palette.ts';
import { DEVICE_FRAMES, frameForShot } from '../../../render/canvas/frames.ts';
import { brandTheme } from '../../../domain/rules/brand.ts';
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
  const theme = brandTheme(studio.theme, studio.settings);
  const palette = usePalette(studio.settings.icon, studio.theme);
  const screenImage = getImage(active?.src ?? null);
  const device = frameForShot(screenImage);
  const buildArgs = () =>
    active
      ? {
          size,
          shot: active,
          theme,
          screen: screenImage,
          background: getImage(active.bg),
          icon: getImage(studio.settings.icon),
          frame: getImage(device.src),
          device,
          palette,
          safeZone,
          rtl: studio.settings.copyLang !== 'en',
        }
      : null;

  const stage = useStageView(buildArgs, [
    active?.id,
    active?.src,
    active?.bg,
    active?.caption,
    studio.settings.copyLang,
    active?.accent,
    active?.badge,
    active?.tilt,
    active?.phoneScale,
    theme,
    studio.sizeKey,
    safeZone,
    palette,
    studio.settings.icon,
  ]);

  if (active) {
    const bump = () => stage.invalidate(1);
    ensureImage(active.src, bump);
    ensureImage(active.bg, bump);
    ensureImage(studio.settings.icon, bump);
    for (const f of DEVICE_FRAMES) ensureImage(f.src, bump);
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
