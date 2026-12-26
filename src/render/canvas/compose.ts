import type { PlaySize, Shot, StudioTheme } from '../../domain/model/types.ts';
import { accentInk, readableInk, type Palette } from '../palette.ts';
import { geometry } from '../../domain/rules/layout.ts';
import { isArabic } from '../../domain/rules/caption.ts';
import { paintWaves } from './draw-waves.ts';
import { paintBrand } from './draw-brand.ts';
import { paintShowcaseHeadline } from './draw-showcase-headline.ts';
import { paintFeaturePills } from './draw-pills.ts';
import { paintDevice } from './draw-device.ts';
import { analyzeCapture } from './capture-profile.ts';

export interface ComposeArgs {
  size: PlaySize;
  shot: Shot;
  theme: StudioTheme;
  screen: HTMLImageElement | null;
  background: HTMLImageElement | null;
  icon: HTMLImageElement | null;
  frame: HTMLImageElement | null;
  device?: { aspect: number; inset: number; radius: number; cutout: 'island' | 'hole' | 'none'; screenAspect: number; cutoutBottom: number; homeBottom: number; cutoutSpan: [number, number] };
  palette: Palette;
  safeZone?: boolean;
  /** Layout direction follows the copy-language setting, not the detected script. */
  rtl?: boolean;
}

export function compose(ctx: CanvasRenderingContext2D, a: ComposeArgs): void {
  const { size, shot, theme } = a;
  // The drawn background puts a bright studio zone behind the headline, so the
  // ink is chosen from that zone rather than from the preset's own text colour.
  const palette: Palette = a.background ? a.palette : { ...a.palette, ink: readableInk(a.palette.pastel) };
  const rtl = a.rtl ?? isArabic(shot.caption);
  const geo = geometry(size, shot, theme, rtl);
  ctx.clearRect(0, 0, geo.w, geo.h);

  if (a.background) {
    ctx.drawImage(a.background, 0, 0, geo.w, geo.h);
  } else {
    paintWaves(ctx, geo.w, geo.h, palette);
  }

  paintBrand(ctx, {
    padX: geo.padX,
    canvasW: geo.w,
    name: theme.appName,
    tagline: theme.tagline,
    icon: a.icon,
    palette,
    latinFont: theme.latinFont ?? 'Plus Jakarta Sans',
    arabicFont: theme.arabicFont ?? 'Cairo',
    rtl: false,
  });

  paintShowcaseHeadline(ctx, {
    right: geo.w - geo.padX,
    top: Math.round(geo.h * 0.052),
    maxWidth: Math.round(geo.w * 0.56),
    caption: shot.caption,
    accent: shot.accent ? accentInk(shot.accent) : shot.accent,
    badge: theme.showBadge ? shot.badge : '',
    palette,
    font: theme.arabicFont ?? theme.font,
    rtl,
    size: Math.round(geo.w * 0.073 * theme.headlineScale),
  });

  // One measurement pass decides the reserved band, the chrome and the fit.
  const cutoutSpan = a.device?.cutoutSpan ?? ([0.344, 0.656] as [number, number]);
  const profile = analyzeCapture(a.screen, cutoutSpan);

  paintDevice(ctx, {
    cx: geo.phone.cx,
    cy: geo.phone.cy,
    width: geo.phone.w,
    aspect: a.device?.aspect ?? 2.086,
    insetRatio: a.device?.inset ?? 0.03687,
    radiusRatio: a.device?.radius ?? 0.14286,
    screen: a.screen,
    frame: a.frame,
    tiltZ: shot.tilt,
    tiltY: -6,
    screenInset: theme.screenInset ?? 0,
    chrome: theme.chrome ?? 'auto',
    profile,
    cutout: a.device?.cutout ?? 'island',
    screenAspect: a.device?.screenAspect ?? 2.1741,
    cutoutBottom: a.device?.cutoutBottom ?? 0.058,
    homeBottom: a.device?.homeBottom ?? 0.0195,
    cutoutSpan,
    palette,
    podium: true,
    shadow: theme.showShadow,
  });

  paintFeaturePills(ctx, {
    left: Math.round(geo.w * 0.075),
    top: Math.round(geo.h * 0.47),
    width: Math.round(geo.w * 0.34),
    items: shot.pills,
    icons: shot.pillIcons,
    appIcon: a.icon,
    palette,
    font: theme.arabicFont ?? theme.font,
    rtl,
  });

  if (a.safeZone) paintSafeZone(ctx, geo.w, geo.h);
}

export function renderToCanvas(a: ComposeArgs): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = a.size.w;
  canvas.height = a.size.h;
  const ctx = canvas.getContext('2d');
  if (ctx) compose(ctx, a);
  return canvas;
}

function paintSafeZone(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const inset = Math.round(w * 0.06);
  ctx.save();
  ctx.setLineDash([w * 0.018, w * 0.014]);
  ctx.strokeStyle = 'rgba(15,23,42,0.35)';
  ctx.lineWidth = Math.max(2, w * 0.003);
  ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
  ctx.restore();
}
