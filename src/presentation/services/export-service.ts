import type { Shot, StudioTheme } from '../../domain/model/types.ts';
import { SIZES } from '../../domain/model/sizes.ts';
import { renderToCanvas } from '../../render/canvas/compose.ts';
import { canvasToPng, downloadBytes, slug } from '../../render/export/download.ts';
import { makeZip, type ZipEntry } from '../../render/export/zip.ts';
import { getImage } from '../../render/image-cache.ts';
import { loadImage } from '../../data/image/generate.ts';

const PORTRAIT = SIZES.filter((s) => !s.landscape);

export async function buildZip(shots: Shot[], theme: StudioTheme, activeId: string): Promise<Uint8Array> {
  const entries: ZipEntry[] = [];
  for (let i = 0; i < shots.length; i++) {
    const shot = shots[i];
    const screen = await loadImage(shot.src);
    const background = shot.bg ? await loadImage(shot.bg) : null;
    for (const size of PORTRAIT) {
      const canvas = renderToCanvas({ size, shot, theme, screen, background });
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
    });
    entries.push({ name: 'feature-graphic-1024x500.png', data: await canvasToPng(canvas) });
  }
  return makeZip(entries);
}

export async function exportAll(shots: Shot[], theme: StudioTheme, activeId: string): Promise<void> {
  const bytes = await buildZip(shots, theme, activeId);
  downloadBytes(`playshots-${slug(shots[0]?.caption ?? 'set')}.zip`, bytes, 'application/zip');
}

export async function exportOne(shot: Shot, theme: StudioTheme, sizeKey: string): Promise<void> {
  const size = SIZES.find((s) => s.key === sizeKey) ?? SIZES[0];
  const canvas = renderToCanvas({
    size,
    shot,
    theme,
    screen: getImage(shot.src),
    background: getImage(shot.bg),
  });
  const data = await canvasToPng(canvas);
  downloadBytes(`${size.key}-${size.w}x${size.h}.png`, data, 'image/png');
}
