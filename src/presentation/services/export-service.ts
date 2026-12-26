import type { Shot, StudioTheme } from '../../domain/model/types.ts';
import { SIZES } from '../../domain/model/sizes.ts';
import { renderToCanvas } from '../../render/canvas/compose.ts';
import { canvasToPng, downloadBytes, slug } from '../../render/export/download.ts';
import { makeZip, type ZipEntry } from '../../render/export/zip.ts';
import { getImage } from '../../render/image-cache.ts';
import { loadImage } from '../../data/image/generate.ts';
import { DEVICE_FRAMES, frameForShot } from '../../render/canvas/frames.ts';
import { paletteFor } from '../../render/palette.ts';

const PORTRAIT = SIZES.filter((s) => !s.landscape);

/** The export must not depend on the machine's fallback font. */
async function readyFonts(): Promise<void> {
  await document.fonts.ready;
  if (!document.fonts.check('800 66px "Plus Jakarta Sans"')) throw new Error('font-latin-missing');
}

export async function buildZip(shots: Shot[], theme: StudioTheme, activeId: string, iconSrc = ''): Promise<Uint8Array> {
  await readyFonts();
  const icon = iconSrc ? await loadImage(iconSrc) : null;
  const palette = paletteFor(theme, icon);
  const frames = new Map<string, HTMLImageElement>();
  for (const f of DEVICE_FRAMES) frames.set(f.id, await loadImage(f.src));
  const entries: ZipEntry[] = [];
  for (let i = 0; i < shots.length; i++) {
    const shot = shots[i];
    const screen = await loadImage(shot.src);
    const background = shot.bg ? await loadImage(shot.bg) : null;
    for (const size of PORTRAIT) {
      const device = frameForShot(screen);
      const frame = frames.get(device.id) ?? null;
      const canvas = renderToCanvas({ size, shot, theme, screen, background, icon, frame, palette, device });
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
      frame: frames.get(frameForShot(await loadImage(hero.src)).id) ?? null,
      device: frameForShot(await loadImage(hero.src)),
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
  await readyFonts();
  const icon = iconSrc ? await loadImage(iconSrc) : null;
  const size = SIZES.find((s) => s.key === sizeKey) ?? SIZES[0];
  const screen = getImage(shot.src);
  const device = frameForShot(screen);
  const canvas = renderToCanvas({
    size,
    shot,
    theme,
    screen,
    background: getImage(shot.bg),
    icon,
    frame: getImage(device.src),
    device,
    palette: paletteFor(theme, icon),
  });
  const data = await canvasToPng(canvas);
  downloadBytes(`${size.key}-${size.w}x${size.h}.png`, data, 'image/png');
}
