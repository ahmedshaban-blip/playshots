import { copyLangOf } from '../../../domain/rules/copy-lang.ts';
import { useEffect, useRef, useState } from 'react';
import type { Studio } from '../../state/use-studio.ts';
import { sizeByKey } from '../../../domain/model/sizes.ts';
import { ensureImage, getImage, subscribeImages } from '../../../render/image-cache.ts';
import { stageImages } from './stage-args.ts';
import { useStageView } from './use-stage-view.ts';
import { usePalette } from '../../state/use-palette.ts';
import { DEVICE_FRAMES, frameForShot } from '../../../render/canvas/frames.ts';
import { brandTheme } from '../../../domain/rules/brand.ts';
import { useI18n } from '../../../i18n/use-i18n.ts';
import { CanvasStage } from './canvas-stage.tsx';
import { StageToolbar } from './stage-toolbar.tsx';
import type { SizeKey } from '../../../domain/model/types.ts';
import type { TextBlockId } from '../../../domain/rules/text-runs.ts';

export function StagePanel({
  studio,
}: {
  studio: Studio;
}) {
  const { lang } = useI18n();
  const size = sizeByKey(studio.sizeKey);
  const active = studio.active;
  const theme = brandTheme(studio.theme, studio.settings);
  // The paint path reads this at paint time, so a mode change repaints without
  // the composer needing to be part of React's render.
  const editingRef = useRef<TextBlockId | null>(null);
  const palette = usePalette(studio.settings.icon, studio.theme);
  // The frame profile is chosen from the capture's own aspect, so it has to be
  // resolved at paint time too, not when this component last rendered.
  const buildArgs = () => {
    const frameSrc = active ? frameForShot(getImage(active.src)).src : null;
    const imgs = stageImages(
      { screen: active?.src ?? null, background: active?.bg ?? null, icon: studio.settings.icon, frame: frameSrc },
      getImage,
    );
    const device = frameForShot(imgs.screen);
    return active
      ? {
          size,
          shot: active,
          theme,
          screen: imgs.screen,
          background: imgs.background,
          icon: imgs.icon,
          frame: imgs.frame,
          device,
          palette,
          editing: editingRef.current,
                  rtl: copyLangOf(studio.settings.copyLang, lang) !== 'en',
        }
      : null;
  };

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
    active?.columnWidth,
    active?.columnOffset,
    active?.columnHold,
    active?.textX,
    active?.textY,
    // the styled pieces of the headline: a per-word colour or weight is a run
    // change, and without it here the state would change and the paint would not
    active?.runs,
    theme,
    studio.sizeKey,
      palette,
    studio.settings.icon,
  ]);

  // Any image that lands repaints the stage, whatever triggered the load: a new
  // shot, a background, the icon, or a device frame. Without this the paint made
  // while the bitmap was still missing stays on screen until some interaction.
  const [, bumpRender] = useState(0);
  useEffect(
    () =>
      subscribeImages(() => {
        bumpRender((n) => n + 1);
        stage.invalidate(1);
      }),
    [stage.invalidate],
  );

  if (active) {
    ensureImage(active.src);
    ensureImage(active.bg);
    ensureImage(studio.settings.icon);
    for (const f of DEVICE_FRAMES) ensureImage(f.src);
  }

  return (
    <>
      <StageToolbar
        sizeKey={studio.sizeKey}
        onSize={(key: SizeKey) => studio.setSizeKey(key)}
        zoomPct={stage.zoomPct}
        onReset={stage.reset}
      />
      <CanvasStage studio={studio} stage={stage} editingRef={editingRef} />
    </>
  );
}
