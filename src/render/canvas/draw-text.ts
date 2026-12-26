import type { Geometry, Shot, StudioTheme } from '../../domain/model/types.ts';
import { captionLines, isArabic } from '../../domain/rules/caption.ts';

interface Word {
  text: string;
  accent: boolean;
}

function words(shot: Shot): Word[][] {
  return captionLines(shot.caption, shot.accent).map((line) =>
    line.segments.flatMap((seg) =>
      seg.text
        .split(/\s+/)
        .filter(Boolean)
        .map((text) => ({ text, accent: seg.accent })),
    ),
  );
}

export function paintHeadline(ctx: CanvasRenderingContext2D, geo: Geometry, shot: Shot, theme: StudioTheme): void {
  const rtl = isArabic(shot.caption);
  const size = geo.headline;
  const weight = rtl ? 800 : 700;
  ctx.save();
  ctx.font = `${weight} ${size}px "${theme.font}", system-ui, sans-serif`;
  ctx.textBaseline = 'top';
  ctx.textAlign = rtl ? 'right' : 'left';
  ctx.direction = rtl ? 'rtl' : 'ltr';
  ctx.shadowColor = 'rgba(0,0,0,0.42)';
  ctx.shadowBlur = size * 0.22;
  ctx.shadowOffsetY = size * 0.05;

  const maxWidth = geo.textWidth;
  const lineHeight = size * 1.24;
  const anchorX = rtl ? geo.w - geo.padX : geo.padX;
  let y = geo.textTop;

  for (const source of words(shot)) {
    const lines: Word[][] = [];
    let current: Word[] = [];
    for (const word of source) {
      const probe = [...current, word].map((w) => w.text).join(' ');
      if (ctx.measureText(probe).width > maxWidth && current.length) {
        lines.push(current);
        current = [word];
      } else {
        current.push(word);
      }
    }
    if (current.length) lines.push(current);

    for (const line of lines) {
      drawLine(ctx, line, anchorX, y, rtl, theme);
      y += lineHeight;
    }
    y += size * 0.12;
  }

  if (theme.showBadge && shot.badge.trim()) paintBadge(ctx, geo, shot, theme, y + size * 0.18);
  ctx.restore();
}

function drawLine(
  ctx: CanvasRenderingContext2D,
  line: Word[],
  anchorX: number,
  y: number,
  rtl: boolean,
  theme: StudioTheme,
): void {
  let cursor = anchorX;
  for (let i = 0; i < line.length; i++) {
    const word = line[i];
    const text = i === line.length - 1 ? word.text : `${word.text} `;
    ctx.fillStyle = word.accent ? theme.accent : theme.textColor;
    ctx.fillText(text, cursor, y);
    const width = ctx.measureText(text).width;
    cursor += rtl ? -width : width;
  }
}

function paintBadge(ctx: CanvasRenderingContext2D, geo: Geometry, shot: Shot, theme: StudioTheme, y: number): void {
  const size = geo.headline * 0.34;
  ctx.save();
  ctx.font = `600 ${size}px "${theme.font}", system-ui, sans-serif`;
  const text = shot.badge.trim();
  const dot = size * 0.9;
  const padX = size * 1.15;
  const width = ctx.measureText(text).width + padX * 2 + dot;
  const height = size * 2.05;
  const rtl = isArabic(text);
  const x = rtl ? geo.w - geo.padX - width : geo.padX;

  ctx.shadowColor = 'rgba(0,0,0,0.3)';
  ctx.shadowBlur = size;
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = Math.max(1, size * 0.055);
  roundRectPath(ctx, x, y, width, height, height / 2);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  const cy = y + height / 2;
  ctx.fillStyle = theme.accent;
  ctx.beginPath();
  ctx.arc(rtl ? x + width - padX * 0.62 : x + padX * 0.62, cy, size * 0.24, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = theme.textColor;
  ctx.textBaseline = 'middle';
  ctx.textAlign = rtl ? 'right' : 'left';
  ctx.direction = rtl ? 'rtl' : 'ltr';
  ctx.fillText(text, rtl ? x + width - padX * 1.15 : x + padX * 1.15, cy + size * 0.04);
  ctx.restore();
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
