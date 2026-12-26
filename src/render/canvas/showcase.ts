import type { Palette } from '../palette.ts';
import { mix } from './draw-waves.ts';
import { lightRig, type LightRig } from './shading.ts';
import { paintGlyph } from './glyphs.ts';

/**
 * Showcase preset: a lit studio set instead of a flat plate. Layered backdrop,
 * a real cylinder podium and glossy floating chips, all on one light rig.
 */
export function paintShowcaseBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: Palette,
  /** a banner keeps one whole column clear for the copy, so the decor moves aside */
  banner?: { rtl: boolean },
): void {
  const rig = lightRig(p);
  const sky = ctx.createLinearGradient(0, 0, w * 0.25, h);
  sky.addColorStop(0, '#ffffff');
  sky.addColorStop(0.45, mix(p.pastel, '#ffffff', 0.55));
  sky.addColorStop(1, mix(p.pastel, '#9fd8c8', 0.35));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // ground plane with one gentle wave, lit from the key side
  const horizon = h * 0.74;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, horizon + h * 0.05);
  ctx.bezierCurveTo(w * 0.3, horizon - h * 0.04, w * 0.7, horizon + h * 0.03, w, horizon - h * 0.02);
  ctx.lineTo(w, h);
  ctx.closePath();
  const ground = ctx.createLinearGradient(0, horizon, 0, h);
  ground.addColorStop(0, mix(p.pastel, '#ffffff', 0.35));
  ground.addColorStop(1, mix(p.primary, '#ffffff', 0.58));
  ctx.fillStyle = ground;
  ctx.fill();
  ctx.restore();

  // glossy spheres at three depths, rim light from the key side
  if (banner) {
    // On a banner the copy owns one half of the canvas, so the spheres sit on the
    // phone's side and in the far bottom corner instead of behind the headline.
    const away = (frac: number) => (banner.rtl ? frac : 1 - frac);
    glossySphere(ctx, w * away(0.1), h * 0.8, w * 0.11, p, rig);
    glossySphere(ctx, w * away(1.02), h * 1.06, w * 0.09, p, rig);
    return;
  }
  glossySphere(ctx, w * 0.905, h * 0.63, w * 0.13, p, rig);
  glossySphere(ctx, w * 0.085, h * 0.87, w * 0.1, p, rig);
  glossySphere(ctx, w * 0.95, h * 0.95, w * 0.055, p, rig);
}

function glossySphere(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  p: Palette,
  rig: LightRig,
): void {
  const body = mix(p.primary, '#ffffff', 0.42);
  const g = ctx.createRadialGradient(cx + rig.kx * r * 0.45, cy + rig.ky * r * 0.45, r * 0.04, cx, cy, r * 1.05);
  g.addColorStop(0, 'rgba(255,255,255,0.92)');
  g.addColorStop(0.35, mix(body, '#ffffff', 0.45));
  g.addColorStop(0.8, body);
  g.addColorStop(1, mix(body, '#123b34', 0.28));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // rim light along the key edge
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = Math.max(1.5, r * 0.035);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.97, Math.PI * 1.05, Math.PI * 1.62);
  ctx.stroke();
  ctx.restore();

  // contact shadow on the ground
  ctx.save();
  ctx.filter = `blur(${Math.round(r * 0.28)}px)`;
  ctx.fillStyle = 'rgba(16,52,46,0.28)';
  ctx.beginPath();
  ctx.ellipse(cx + r * 0.1, cy + r * 0.95, r * 0.85, r * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export interface CylinderOpts {
  cx: number;
  capY: number;
  rx: number;
  ry: number;
  depth: number;
  palette: Palette;
}

/** A real cylinder: cast shadow, side wall, top face, and an occlusion band. */
export function paintCylinder(ctx: CanvasRenderingContext2D, o: CylinderOpts, phase: 'back' | 'front'): void {
  const rig = lightRig(o.palette);
  const top = mix(o.palette.primary, '#ffffff', 0.66);
  const base = mix(o.palette.primary, '#ffffff', 0.5);

  if (phase === 'back') {
    // cast shadow on the ground, pushed away from the key light
    ctx.save();
    ctx.filter = `blur(${Math.round(o.rx * 0.09)}px)`;
    ctx.fillStyle = 'rgba(16,52,46,0.3)';
    ctx.beginPath();
    ctx.ellipse(o.cx - rig.kx * o.rx * 0.55, o.capY + o.depth + o.ry * 1.1, o.rx * 1.05, o.ry * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // side wall between the top and bottom ellipses
    const wall = ctx.createLinearGradient(o.cx - o.rx, 0, o.cx + o.rx, 0);
    wall.addColorStop(0, mix(base, '#ffffff', 0.3));
    wall.addColorStop(0.35, base);
    wall.addColorStop(1, mix(base, '#123b34', 0.22));
    ctx.fillStyle = wall;
    ctx.beginPath();
    ctx.ellipse(o.cx, o.capY + o.depth, o.rx, o.ry, 0, 0, Math.PI);
    ctx.lineTo(o.cx - o.rx, o.capY);
    ctx.ellipse(o.cx, o.capY, o.rx, o.ry, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fill();

    // occlusion where the wall meets the ground
    ctx.save();
    ctx.filter = `blur(${Math.round(o.ry * 0.4)}px)`;
    ctx.fillStyle = 'rgba(16,52,46,0.35)';
    ctx.beginPath();
    ctx.ellipse(o.cx, o.capY + o.depth, o.rx * 0.98, o.ry * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // top face
    const face = ctx.createRadialGradient(
      o.cx + rig.kx * o.rx * 0.4,
      o.capY + rig.ky * o.ry * 0.4,
      o.ry * 0.1,
      o.cx,
      o.capY,
      o.rx,
    );
    face.addColorStop(0, mix(top, '#ffffff', 0.5));
    face.addColorStop(0.7, top);
    face.addColorStop(1, mix(top, '#123b34', 0.1));
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.ellipse(o.cx, o.capY, o.rx, o.ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // contact shadow under the device on the top face
    ctx.save();
    ctx.filter = `blur(${Math.round(o.rx * 0.06)}px)`;
    ctx.fillStyle = 'rgba(16,52,46,0.45)';
    ctx.beginPath();
    ctx.ellipse(o.cx, o.capY - o.ry * 0.05, o.rx * 0.55, o.ry * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // front lip, drawn over the device so its base sits inside the disc
  const lip = ctx.createLinearGradient(0, o.capY, 0, o.capY + o.ry);
  lip.addColorStop(0, mix(top, '#ffffff', 0.2));
  lip.addColorStop(1, base);
  ctx.fillStyle = lip;
  ctx.beginPath();
  ctx.ellipse(o.cx, o.capY, o.rx, o.ry, 0, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = Math.max(1, o.rx * 0.006);
  ctx.beginPath();
  ctx.ellipse(o.cx, o.capY, o.rx, o.ry, 0, 0, Math.PI);
  ctx.stroke();
}

export const CHIPS = ['mail', 'clock', 'link', 'plus'] as const;

/** A glossy floating chip: bevelled body, inner highlight, white glyph, sparkle. */
export function paintChip(
  ctx: CanvasRenderingContext2D,
  name: string,
  cx: number,
  cy: number,
  size: number,
  p: Palette,
): void {
  const rig = lightRig(p);
  const r = size / 2;
  ctx.save();

  ctx.filter = `blur(${Math.round(size * 0.12)}px)`;
  ctx.fillStyle = 'rgba(16,52,46,0.25)';
  ctx.beginPath();
  ctx.ellipse(cx + size * 0.06, cy + size * 0.5, size * 0.44, size * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.filter = 'none';

  const body = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  body.addColorStop(0, mix(p.primary, '#ffffff', 0.28));
  body.addColorStop(0.42, p.primary);
  body.addColorStop(1, mix(p.primary, '#08231f', 0.55));
  ctx.fillStyle = body;
  roundedRect(ctx, cx - r, cy - r, size, size, size * 0.3);
  ctx.fill();

  // glass edge: a light rim on the lit side, a dark one on the shaded side, so
  // the chip keeps a readable silhouette even at a 200px thumbnail
  ctx.lineWidth = Math.max(1.2, size * 0.035);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  roundedRect(ctx, cx - r + ctx.lineWidth / 2, cy - r + ctx.lineWidth / 2, size - ctx.lineWidth, size - ctx.lineWidth, size * 0.3);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(4,32,28,0.35)';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.72, cy + r * 0.86);
  ctx.quadraticCurveTo(cx, cy + r * 0.98, cx + r * 0.72, cy + r * 0.86);
  ctx.stroke();

  // specular: one tight highlight at the top-left, a soft wash under it
  const gloss = ctx.createLinearGradient(0, cy - r, 0, cy + r * 0.35);
  gloss.addColorStop(0, 'rgba(255,255,255,0.62)');
  gloss.addColorStop(0.55, 'rgba(255,255,255,0.12)');
  gloss.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gloss;
  roundedRect(ctx, cx - r * 0.82, cy - r * 0.9, size * 0.8, size * 0.68, size * 0.24);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.34, cy - r * 0.56, size * 0.17, size * 0.075, -0.5, 0, Math.PI * 2);
  ctx.fill();

  paintGlyph(ctx, name, cx, cy, size * 0.46, '#ffffff', null);
  if (name === 'plus') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, size * 0.05);
    ctx.beginPath();
    ctx.moveTo(cx, cy - size * 0.14);
    ctx.lineTo(cx, cy + size * 0.14);
    ctx.moveTo(cx - size * 0.14, cy);
    ctx.lineTo(cx + size * 0.14, cy);
    ctx.stroke();
  }

  sparkle(ctx, cx + r * 0.95, cy - r * 0.9, size * 0.16);
  ctx.restore();
  void rig;
}

function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.quadraticCurveTo(x + s * 0.18, y - s * 0.18, x + s, y);
  ctx.quadraticCurveTo(x + s * 0.18, y + s * 0.18, x, y + s);
  ctx.quadraticCurveTo(x - s * 0.18, y + s * 0.18, x - s, y);
  ctx.quadraticCurveTo(x - s * 0.18, y - s * 0.18, x, y - s);
  ctx.fill();
  ctx.restore();
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.min(r, Math.min(w, h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
