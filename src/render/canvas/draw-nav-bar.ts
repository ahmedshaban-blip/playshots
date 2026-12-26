/**
 * Android three-button navigation bar, drawn in the leftover band under a short
 * capture so the space reads as a real device's nav bar instead of a black gap.
 *
 * Spec, not eyeballed: Android's 3-button navigation bar is 48 dp tall, the
 * three buttons share the width in equal thirds, and the glyphs are about 22 dp
 * inside it. Scaled by the screen width (360 dp on a standard Android phone), so
 * 48/360 = 0.1333 of the width is the bar height and 22/360 is the glyph box.
 */

export const NAV_BAR_DP = 48;
export const NAV_SCREEN_DP = 360;

/** The height the bar needs at this screen width, in canvas px. */
export function navBarHeight(screenW: number): number {
  return screenW * (NAV_BAR_DP / NAV_SCREEN_DP);
}

export interface NavBarOpts {
  x: number;
  y: number;
  w: number;
  h: number;
  ink: string;
  /** 1 is the spec size; below 1 the glyphs shrink with the bar they sit in. */
  scale?: number;
}

export function paintNavBar(ctx: CanvasRenderingContext2D, o: NavBarOpts): void {
  const g = o.w * (22 / NAV_SCREEN_DP) * (o.scale ?? 1);
  // The glyphs sit centred on the band: the drawn box (the home circle plus its
  // stroke, 0.43 of the glyph box) is symmetric about the row, so equal space
  // above and below means the row is exactly at the band's middle. It used to sit
  // at 40%, which left more air above than below.
  const cy = o.y + o.h * 0.5;
  ctx.save();
  ctx.fillStyle = o.ink;
  ctx.strokeStyle = o.ink;
  ctx.lineWidth = Math.max(1, g * 0.14);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // back: a triangle pointing left
  const bx = o.x + o.w / 6;
  ctx.beginPath();
  ctx.moveTo(bx - g * 0.34, cy);
  ctx.lineTo(bx + g * 0.3, cy - g * 0.38);
  ctx.lineTo(bx + g * 0.3, cy + g * 0.38);
  ctx.closePath();
  ctx.fill();

  // home: a circle
  ctx.beginPath();
  ctx.arc(o.x + o.w / 2, cy, g * 0.36, 0, Math.PI * 2);
  ctx.stroke();

  // recents: a rounded square
  const sx = o.x + (o.w * 5) / 6;
  ctx.beginPath();
  ctx.roundRect(sx - g * 0.32, cy - g * 0.32, g * 0.64, g * 0.64, g * 0.12);
  ctx.stroke();
  ctx.restore();
}
