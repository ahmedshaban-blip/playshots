import type { Palette } from '../palette.ts';

/** Brand anchor: the app icon in a squircle, name under it, tagline below. */
export function paintBrand(
  ctx: CanvasRenderingContext2D,
  opts: { x: number; y: number; size: number; name: string; tagline: string; icon: HTMLImageElement | null; palette: Palette; font: string },
): void {
  const { x, y, size, name, tagline, icon, palette, font } = opts;

  ctx.save();
  ctx.shadowColor = 'rgba(15,23,42,0.18)';
  ctx.shadowBlur = size * 0.28;
  ctx.shadowOffsetY = size * 0.08;
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, x, y, size, size, size * 0.28);
  ctx.fill();
  ctx.shadowBlur = 0;
  if (icon) {
    ctx.save();
    roundRect(ctx, x, y, size, size, size * 0.28);
    ctx.clip();
    ctx.drawImage(icon, x, y, size, size);
    ctx.restore();
  } else {
    ctx.fillStyle = palette.primary;
    roundRect(ctx, x, y, size, size, size * 0.28);
    ctx.fill();
  }
  ctx.restore();

  let cursorY = y + size + size * 0.34;
  ctx.textAlign = 'left';
  ctx.direction = 'ltr';
  ctx.fillStyle = palette.ink;
  ctx.font = `800 ${Math.round(size * 0.32)}px "${font}", system-ui, sans-serif`;
  ctx.fillText(name || 'App name', x, cursorY);

  if (tagline.trim()) {
    ctx.fillStyle = palette.muted;
    ctx.font = `500 ${Math.round(size * 0.22)}px "${font}", system-ui, sans-serif`;
    const words = tagline.trim().split(/\s+/);
    const lines: string[] = [];
    let line = '';
    const maxWidth = size * 2.6;
    for (const word of words) {
      const probe = line ? `${line} ${word}` : word;
      if (ctx.measureText(probe).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = probe;
      }
    }
    if (line) lines.push(line);
    for (const text of lines.slice(0, 2)) {
      cursorY += size * 0.28;
      ctx.fillText(text, x, cursorY);
    }
  }
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
