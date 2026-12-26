import type { Geometry, PlaySize, Shot, StudioTheme } from '../model/types.ts';
import { isArabic } from './caption.ts';

const PHONE_RATIO = 0.4615; // width / height of a modern phone body

/**
 * The lockup's own type and tile sizes are fractions of the canvas width, which
 * is right for a poster but far too large on a 1024x500 banner: there the canvas
 * is wide and short, so the same fraction eats a third of the height. Landscape
 * canvases scale the whole lockup by this factor.
 */
const LANDSCAPE_LOCKUP = 0.62;

/** Share of the canvas width the phone may claim before the copy column starts. */
const LANDSCAPE_COPY = 0.38;

/** The headline's pixel size on this canvas. The store preview reads it too. */
export function headlineSize(size: PlaySize, theme: StudioTheme): number {
  const landscape = Boolean(size.landscape);
  return Math.round(size.w * (landscape ? 0.058 : 0.064) * theme.headlineScale);
}

export function geometry(size: PlaySize, shot: Shot, theme: StudioTheme, rtlIn?: boolean): Geometry {
  const { w, h } = size;
  const landscape = Boolean(size.landscape);
  const rtlFlag = rtlIn ?? isArabic(shot.caption);
  const padX = Math.round(w * (landscape ? 0.06 : 0.075));
  const headline = headlineSize(size, theme);

  if (landscape) {
    // A banner is wide, so the phone stands beside the copy instead of above it.
    // Its height is then only its own business: the copy's column never depends on
    // where the phone's top edge lands.
    const rtl = rtlFlag;
    const phoneH = Math.round(h * 0.82 * shot.phoneScale);
    const phoneW = Math.round(phoneH * PHONE_RATIO);
    const copyLeft = rtl ? Math.round(w * LANDSCAPE_COPY) : padX;
    const copyRight = rtl ? w - padX : Math.round(w * (1 - LANDSCAPE_COPY));
    const copyWidth = copyRight - copyLeft;
    const side = Math.round(w * 0.1444 * LANDSCAPE_LOCKUP);
    return {
      w,
      h,
      padX,
      textTop: Math.round(h * 0.22),
      textWidth: Math.round(w * 0.56),
      badgeY: 0,
      headline,
      landscape: true,
      brand: {
        left: rtl ? copyRight - side : copyLeft,
        top: Math.round(h * 0.085),
        side,
        width: copyWidth,
        rtl,
        scale: LANDSCAPE_LOCKUP,
      },
      copy: {
        left: copyLeft,
        top: Math.round(h * 0.47),
        width: copyWidth,
        bottom: Math.round(h * 0.93),
      },
      pills: null,
      phone: {
        cx: Math.round((rtl ? 0.2 : 0.8) * w + shot.offsetX * w),
        cy: Math.round(h * 0.5 + shot.offsetY * h),
        w: phoneW,
        h: phoneH,
      },
      radius: Math.round(phoneW * 0.115),
    };
  }

  const phoneW = Math.round(w * 0.54 * shot.phoneScale);
  const phoneH = Math.round(phoneW / PHONE_RATIO);
  return {
    w,
    h,
    padX,
    textTop: Math.round(h * 0.082),
    textWidth: Math.round(w - padX * 2),
    badgeY: 0,
    headline,
    landscape: false,
    brand: { left: padX, top: padX, side: Math.round(w * 0.1444), width: Math.round(w * 0.38), rtl: false, scale: 1 },
    copy: null,
    pills: { left: Math.round(w * 0.052), top: Math.round(h * 0.47), width: Math.round(w * 0.295) },
    phone: {
      cx: Math.round(w * 0.5 + shot.offsetX * w),
      cy: Math.round(h * 0.532 + shot.offsetY * h),
      w: phoneW,
      h: phoneH,
    },
    radius: Math.round(phoneW * 0.115),
  };
}

export function clampOffset(v: number): number {
  return Math.max(-0.45, Math.min(0.45, v));
}
