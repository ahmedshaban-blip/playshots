import { useEffect, useState } from 'react';
import { getImage, ensureImage } from '../../render/image-cache.ts';
import { paletteFromImage, type Palette } from '../../render/palette.ts';

export const FALLBACK: Palette = {
  primary: '#0f4c5c',
  primarySoft: '#16a37f',
  pastel: '#d9f2ec',
  ink: '#0f172a',
  muted: '#64748b',
};

/** Palette comes from the uploaded app icon; until then, the theme fallback. */
export function usePalette(iconSrc: string): Palette {
  const [palette, setPalette] = useState<Palette>(FALLBACK);

  useEffect(() => {
    if (!iconSrc) {
      setPalette(FALLBACK);
      return;
    }
    const cached = getImage(iconSrc);
    if (cached) {
      setPalette(paletteFromImage(cached));
      return;
    }
    ensureImage(iconSrc, () => {
      const img = getImage(iconSrc);
      if (img) setPalette(paletteFromImage(img));
    });
  }, [iconSrc]);

  return palette;
}

export const FRAME_SRC = 'device-frame.png';
