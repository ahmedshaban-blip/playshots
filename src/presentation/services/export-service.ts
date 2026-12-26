import type { Shot, StudioTheme } from '../../domain/model/types.ts';
import { SIZES } from '../../domain/model/sizes.ts';
import { renderToCanvas } from '../../render/canvas/compose.ts';
import { canvasToPng, downloadBytes, slug } from '../../render/export/download.ts';
import { makeZip, type ZipEntry } from '../../render/export/zip.ts';
import { getImage } from '../../render/image-cache.ts';
import { loadImage } from '../../data/image/generate.ts';
import { FALLBACK, FRAME_SRC } from '../state/use-palette.ts';
import { paletteFromImage } from '../../render/palette.ts';

const PORTRAIT = SIZES.filter((s) => !s.landscape);

export async function buildZip(shots: Shot[], theme: StudioTheme, activeId: string, iconSrc = ''): Promise<Uint8Array> {
  const icon = iconSrc ? await loadImage(iconSrc) : null;
  const palette = icon ? paletteFromImage(icon) : FALLBACK;
  const frame = await loadImage(FRAME_SRC);
  const entries: ZipEntry[] = [];
  for (let i = 0; i < shots.length; i++) {
    const shot = shots[i];
    const screen = await loadImage(shot.src);
    const background = shot.bg ? await loadImage(shot.bg) : null;
    for (const size of PORTRAIT) {
      const canvas = renderToCanvas({ size, shot, theme, screen, background, icon, frame, palette });
      const data = await canvasToPng(canvas);
      entries.push({ name: `${String(i + 1).padStart(2, '0')}-${size.key}-${size.w}x${size.h}.png`, data });
    }
  }

  const hero = shots.find((s) => s.id === activeId) ?? shots[0];
  if (hero) {
    const size = SIZES.find((s) => s.landscape) ?? SIZES[3];
    const canvas = renderToCanvas({
      size,
      shot: hero,
      theme,
      screen: await loadImage(hero.src),
      background: hero.bg ? await loadImage(hero.bg) : null,
      icon,
      frame,
      palette,
    });
    entries.push({ name: 'feature-graphic-1024x500.png', data: await canvasToPng(canvas) });
  }
  return makeZip(entries);
}

export async function exportAll(shots: Shot[], theme: StudioTheme, activeId: string, iconSrc = ''): Promise<void> {
  const bytes = await buildZip(shots, theme, activeId, iconSrc);
  downloadBytes(`playshots-${slug(shots[0]?.caption ?? 'set')}.zip`, bytes, 'application/zip');
}

export async function exportOne(shot: Shot, theme: StudioTheme, sizeKey: string, iconSrc = ''): Promise<void> {
  const icon = iconSrc ? await loadImage(iconSrc) : null;
  const size = SIZES.find((s) => s.key === sizeKey) ?? SIZES[0];
  const canvas = renderToCanvas({
    size,
    shot,
    theme,
    screen: getImage(shot.src),
    background: getImage(shot.bg),
    icon,
    frame: getImage(FRAME_SRC),
    palette: icon ? paletteFromImage(icon) : FALLBACK,
  });
  const data = await canvasToPng(canvas);
  downloadBytes(`${size.key}-${size.w}x${size.h}.png`, data, 'image/png');
}
