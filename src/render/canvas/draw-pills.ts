import type { Palette } from '../palette.ts';
import { roundRect } from './draw-brand.ts';
import { paintGlyph } from './glyphs.ts';

export interface PillsOpts {
  left: number;
  top: number;
  width: number;
  items: string[];
  icons?: string[];
  appIcon?: HTMLImageElement | null;
  palette: Palette;
  font: string;
  rtl: boolean;
}

/** Glassmorphic feature pills stacked along the left edge, tilted against the phone. */
export function paintFeaturePills(ctx: CanvasRenderingContext2D, o: PillsOpts): void {
  const items = o.items.map((t) => t.trim()).filter(Boolean).slice(0, 5);
  if (!items.length) return;
  const cardH = o.width * 0.26;
  const gap = cardH * 0.22;

  ctx.save();
  ctx.translate(o.left, o.top);
  ctx.rotate((6 * Math.PI) / 180);
  items.forEach((text, index) => {
    const y = index * (cardH + gap);
    ctx.save();
    ctx.shadowColor = 'rgba(15,23,42,0.16)';
    ctx.shadowBlur = cardH * 0.5;
    ctx.shadowOffsetY = cardH * 0.14;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    roundRect(ctx, 0, y, o.width, cardH, cardH * 0.28);
    ctx.fill();
    // The pill's shadow ends here. Leaving shadowOffsetY set while the chip is
    // filled paints a second, offset copy of the chip - the dark smudge under it.
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.shadowColor = 'transparent';

    const dotR = cardH * 0.2;
    const dotX = o.rtl ? o.width - cardH * 0.34 : cardH * 0.34;
    // One soft shadow on the chip, cast the same way the key light falls.
    ctx.save();
    ctx.shadowColor = 'rgba(15,23,42,0.22)';
    ctx.shadowBlur = cardH * 0.14;
    ctx.shadowOffsetX = dotR * 0.1;
    ctx.shadowOffsetY = dotR * 0.26;
    ctx.fillStyle = o.palette.primary;
    ctx.beginPath();
    ctx.arc(dotX, y + cardH / 2, dotR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    paintGlyph(ctx, o.icons?.[index] ?? 'app', dotX, y + cardH / 2, dotR * 1.25, '#ffffff', o.appIcon ?? null);

    ctx.save();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    roundRect(ctx, cardH * 0.16, y + cardH * 0.1, o.width - cardH * 0.32, cardH * 0.8, cardH * 0.2);
    ctx.clip();
    ctx.fillStyle = o.palette.ink;
    ctx.font = `700 ${Math.round(cardH * 0.26)}px "${o.font}", system-ui, sans-serif`;
    ctx.textAlign = o.rtl ? 'right' : 'left';
    ctx.textBaseline = 'middle';
    ctx.direction = o.rtl ? 'rtl' : 'ltr';
    const textX = o.rtl ? o.width - cardH * 0.62 : cardH * 0.62;
    const lines = wrapText(ctx, text, o.width - cardH * 1.05).slice(0, 2);
    lines.forEach((line, i) => {
      const offset = lines.length === 1 ? 0 : i === 0 ? -cardH * 0.15 : cardH * 0.17;
      ctx.fillText(line, textX, y + cardH / 2 + offset);
    });
    ctx.restore();
  });
  ctx.restore();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let line = '';
  for (const word of words) {
    const probe = line ? `${line} ${word}` : word;
    if (ctx.measureText(probe).width > maxWidth && line) {
      out.push(line);
      line = word;
    } else {
      line = probe;
    }
  }
  if (line) out.push(line);
  return out;
}
