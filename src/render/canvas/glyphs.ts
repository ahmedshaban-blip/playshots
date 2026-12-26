/** Line icons for the pill slots, drawn as vectors so they stay crisp at any size. */
export const GLYPHS = ['app', 'image', 'refresh', 'calendar', 'bell', 'star', 'lock', 'bolt', 'check'] as const;
export const CHIP_GLYPHS = ['mail', 'clock', 'link', 'plus'] as const;
export type GlyphName = (typeof GLYPHS)[number];

export function paintGlyph(
  ctx: CanvasRenderingContext2D,
  name: string,
  cx: number,
  cy: number,
  size: number,
  colour: string,
  appIcon: HTMLImageElement | null,
): void {
  const r = size / 2;
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.fillStyle = colour;
  ctx.lineWidth = Math.max(1.4, size * 0.13);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  switch (name) {
    case 'mail':
      ctx.rect(cx - r * 0.78, cy - r * 0.52, r * 1.56, r * 1.08);
      ctx.moveTo(cx - r * 0.78, cy - r * 0.52);
      ctx.lineTo(cx, cy + r * 0.12);
      ctx.lineTo(cx + r * 0.78, cy - r * 0.52);
      ctx.stroke();
      break;
    case 'clock':
      ctx.arc(cx, cy, r * 0.76, 0, Math.PI * 2);
      ctx.moveTo(cx, cy - r * 0.42);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + r * 0.34, cy + r * 0.18);
      ctx.stroke();
      break;
    case 'link':
      ctx.moveTo(cx - r * 0.1, cy + r * 0.1);
      ctx.lineTo(cx + r * 0.42, cy - r * 0.42);
      ctx.moveTo(cx - r * 0.62, cy - r * 0.18);
      ctx.arc(cx - r * 0.34, cy - r * 0.46, r * 0.36, Math.PI * 0.75, Math.PI * 1.75);
      ctx.moveTo(cx + r * 0.34, cy + r * 0.46);
      ctx.arc(cx + r * 0.34, cy + r * 0.46, r * 0.36, Math.PI * 1.75, Math.PI * 0.75);
      ctx.stroke();
      break;
    case 'plus':
      ctx.moveTo(cx, cy - r * 0.66);
      ctx.lineTo(cx, cy + r * 0.66);
      ctx.moveTo(cx - r * 0.66, cy);
      ctx.lineTo(cx + r * 0.66, cy);
      ctx.stroke();
      break;
    case 'image':
      ctx.rect(cx - r * 0.78, cy - r * 0.68, r * 1.56, r * 1.36);
      ctx.moveTo(cx - r * 0.7, cy + r * 0.45);
      ctx.lineTo(cx - r * 0.1, cy - r * 0.15);
      ctx.lineTo(cx + r * 0.3, cy + r * 0.25);
      ctx.lineTo(cx + r * 0.55, cy);
      ctx.lineTo(cx + r * 0.78, cy + r * 0.45);
      ctx.moveTo(cx + r * 0.34, cy - r * 0.3);
      ctx.arc(cx + r * 0.34, cy - r * 0.3, r * 0.12, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'refresh':
      ctx.arc(cx, cy, r * 0.72, Math.PI * 0.35, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.34, cy - r * 0.86);
      ctx.lineTo(cx + r * 0.72, cy - r * 0.42);
      ctx.lineTo(cx + r * 0.2, cy - r * 0.2);
      ctx.stroke();
      break;
    case 'calendar':
      ctx.rect(cx - r * 0.72, cy - r * 0.6, r * 1.44, r * 1.32);
      ctx.moveTo(cx - r * 0.72, cy - r * 0.18);
      ctx.lineTo(cx + r * 0.72, cy - r * 0.18);
      ctx.moveTo(cx - r * 0.34, cy - r * 0.86);
      ctx.lineTo(cx - r * 0.34, cy - r * 0.5);
      ctx.moveTo(cx + r * 0.34, cy - r * 0.86);
      ctx.lineTo(cx + r * 0.34, cy - r * 0.5);
      ctx.stroke();
      break;
    case 'bell':
      ctx.moveTo(cx - r * 0.66, cy + r * 0.4);
      ctx.quadraticCurveTo(cx - r * 0.4, cy + r * 0.1, cx - r * 0.4, cy - r * 0.2);
      ctx.quadraticCurveTo(cx - r * 0.4, cy - r * 0.72, cx, cy - r * 0.72);
      ctx.quadraticCurveTo(cx + r * 0.4, cy - r * 0.72, cx + r * 0.4, cy - r * 0.2);
      ctx.quadraticCurveTo(cx + r * 0.4, cy + r * 0.1, cx + r * 0.66, cy + r * 0.4);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.6, r * 0.16, 0, Math.PI);
      ctx.stroke();
      break;
    case 'star': {
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 ? r * 0.36 : r * 0.82;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const px = cx + Math.cos(a) * rad;
        const py = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'lock':
      ctx.rect(cx - r * 0.62, cy - r * 0.1, r * 1.24, r * 0.86);
      ctx.moveTo(cx - r * 0.36, cy - r * 0.1);
      ctx.lineTo(cx - r * 0.36, cy - r * 0.5);
      ctx.arc(cx, cy - r * 0.5, r * 0.36, Math.PI, 0);
      ctx.lineTo(cx + r * 0.36, cy - r * 0.1);
      ctx.stroke();
      break;
    case 'bolt':
      ctx.moveTo(cx + r * 0.18, cy - r * 0.86);
      ctx.lineTo(cx - r * 0.5, cy + r * 0.1);
      ctx.lineTo(cx - r * 0.02, cy + r * 0.1);
      ctx.lineTo(cx - r * 0.18, cy + r * 0.86);
      ctx.lineTo(cx + r * 0.5, cy - r * 0.12);
      ctx.lineTo(cx + r * 0.02, cy - r * 0.12);
      ctx.closePath();
      ctx.fill();
      break;
    case 'check':
      ctx.moveTo(cx - r * 0.62, cy + r * 0.02);
      ctx.lineTo(cx - r * 0.14, cy + r * 0.5);
      ctx.lineTo(cx + r * 0.64, cy - r * 0.46);
      ctx.stroke();
      break;
    default:
      if (appIcon?.naturalWidth) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2);
        ctx.clip();
        const side = r * 1.84;
        ctx.drawImage(appIcon, cx - side / 2, cy - side / 2, side, side);
        ctx.restore();
      } else {
        ctx.font = `800 ${Math.round(size * 0.9)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('•', cx, cy + size * 0.02);
      }
  }
  ctx.restore();
}
