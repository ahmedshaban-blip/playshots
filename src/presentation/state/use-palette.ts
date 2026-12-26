import { useEffect, useMemo, useState } from 'react';
import { getImage, ensureImage } from '../../render/image-cache.ts';
import { paletteFromColors, paletteFor, type Palette } from '../../render/palette.ts';
import type { StudioTheme } from '../../domain/model/types.ts';

export const FALLBACK: Palette = paletteFromColors('#07171d', '#0f4c5c', '#1ed1a3', '#f1f5f9');

/** The icon image, loaded once per source, so the palette can be recomputed on any colour change. */
function useIconImage(iconSrc: string): HTMLImageElement | null {
  const [icon, setIcon] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!iconSrc) {
      setIcon(null);
      return;
    }
    const cached = getImage(iconSrc);
    if (cached) {
      setIcon(cached);
      return;
    }
    ensureImage(iconSrc, () => {
      const img = getImage(iconSrc);
      if (img) setIcon(img);
    });
  }, [iconSrc]);
  return icon;
}

/** Colours follow the chosen source: icon pixels, the preset, or the manual four. */
export function usePalette(iconSrc: string, theme: StudioTheme): Palette {
  const icon = useIconImage(iconSrc);
  return useMemo(
    () => paletteFor(theme, icon),
    [icon, theme.paletteSource, theme.bg1, theme.bg2, theme.accent, theme.textColor],
  );
}

export const FRAME_SRC = 'device-frame.png';
