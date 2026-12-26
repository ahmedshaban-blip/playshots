import type { Shot, StudioTheme } from '../../domain/model/types.ts';
import { renderToCanvas } from '../../render/canvas/compose.ts';
import { getImage } from '../../render/image-cache.ts';
import { loadImage } from '../../data/image/generate.ts';
import { DEVICE_FRAMES, frameForShot } from '../../render/canvas/frames.ts';
import { paletteFor } from '../../render/palette.ts';

/**
 * The store preview shows the screenshots the store would show, so it renders
 * the real composition at a small width instead of shrinking the export: the
 * preview and the zip then come from one paint path and cannot drift apart.
 */
export async function renderThumbs(shots: Shot[], theme: StudioTheme, iconSrc: string, width: number): Promise<string[]> {
  if (!shots.length) return [];
  const icon = iconSrc ? await loadImage(iconSrc) : null;
  const palette = paletteFor(theme, icon);
  const frames = new Map<string, string>();
  for (const f of DEVICE_FRAMES) frames.set(f.id, f.src);
  const size = { key: 'phone' as const, label: 'Phone', w: width, h: Math.round((width * 16) / 9) };
  const out: string[] = [];
  for (const shot of shots) {
    const screen = getImage(shot.src) ?? (await loadImage(shot.src));
    const device = frameForShot(screen);
    const src = frames.get(device.id);
    const frame = src ? await loadImage(src) : null;
    const canvas = renderToCanvas({ size, shot, theme, screen, background: getImage(shot.bg), icon, frame, device, palette });
    out.push(canvas.toDataURL('image/jpeg', 0.9));
  }
  return out;
}
