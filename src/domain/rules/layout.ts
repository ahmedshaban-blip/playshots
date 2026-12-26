import type { Geometry, PlaySize, Shot, StudioTheme } from '../model/types.ts';
import { isArabic } from './caption.ts';

const PHONE_RATIO = 0.4615; // width / height of a modern phone body

export function geometry(size: PlaySize, shot: Shot, theme: StudioTheme, rtlIn?: boolean): Geometry {
  const { w, h } = size;
  const landscape = Boolean(size.landscape);
  const rtlFlag = rtlIn ?? isArabic(shot.caption);
  const padX = Math.round(w * (landscape ? 0.06 : 0.075));
  const headline = Math.round(w * (landscape ? 0.058 : 0.064) * theme.headlineScale);

  if (landscape) {
    const rtl = rtlFlag;
    const phoneH = Math.round(h * 0.94 * shot.phoneScale);
    const phoneW = Math.round(phoneH * PHONE_RATIO);
    return {
      w,
      h,
      padX,
      textTop: Math.round(h * 0.22),
      textWidth: Math.round(w * 0.56),
      badgeY: 0,
      headline,
      phone: {
        cx: Math.round((rtl ? 0.19 : 0.81) * w + shot.offsetX * w),
        cy: Math.round(h * 0.52 + shot.offsetY * h),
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
    phone: {
      cx: Math.round(w * 0.55 + shot.offsetX * w),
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
