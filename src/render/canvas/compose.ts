import type { PlaySize, Shot, StudioTheme } from '../../domain/model/types.ts';
import { accentInk, readableInk, type Palette } from '../palette.ts';
import { geometry } from '../../domain/rules/layout.ts';
import { isArabic } from '../../domain/rules/caption.ts';
import { largestFitting } from '../../domain/rules/fit-size.ts';
import { paintWaves } from './draw-waves.ts';
import { paintBrand } from './draw-brand.ts';
import { headlineRuns, paintShowcaseHeadline } from './draw-showcase-headline.ts';

import { paintFeaturePills } from './draw-pills.ts';
import { paintDevice } from './draw-device.ts';
import { analyzeCapture } from './capture-profile.ts';
import { grain } from './shading.ts';
import { paintChip, paintShowcaseBackdrop } from './showcase.ts';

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
  /** Layout direction follows the copy-language setting, not the detected script. */
  rtl?: boolean;
  /**
   * Set only by the stage while a gesture is moving the device: the plate and the
   * warp are then reused across frames. Still renders, including every export,
   * leave it unset and take the rebuild path.
   */
  interactive?: boolean;
}

/** The column's ceiling depends on the copy and the column, not on the request, so
 * one search serves every paint at the same copy - and the stage paints on every
 * keystroke. */
let fitCache: { key: string; value: number } = { key: '', value: 0 };

export function compose(ctx: CanvasRenderingContext2D, a: ComposeArgs): void {
  const { size, shot, theme } = a;
  // The drawn background puts a bright studio zone behind the headline, so the
  // ink is chosen from that zone rather than from the preset's own text colour.
  const palette: Palette = a.background ? a.palette : { ...a.palette, ink: readableInk(a.palette.pastel) };
  const rtl = a.rtl ?? isArabic(shot.caption);
  const geo = geometry(size, shot, theme, rtl);
  ctx.clearRect(0, 0, geo.w, geo.h);

  const showcase = theme.preset === 'showcase';
  // A landscape canvas gives the copy its own column, so the drawn decor has to
  // keep clear of it; a portrait one has the copy in the bright band above.
  const banner = geo.landscape ? { rtl } : undefined;
  if (a.background) {
    ctx.drawImage(a.background, 0, 0, geo.w, geo.h);
  } else if (showcase) {
    paintShowcaseBackdrop(ctx, geo.w, geo.h, palette, banner);
  } else {
    paintWaves(ctx, geo.w, geo.h, palette, banner);
  }

  grain(ctx, geo.w, geo.h, 0.03);

  // The band comes from the geometry, because a portrait canvas and a landscape one
  // put it together differently: portrait shares one row between the lockup and the
  // copy, landscape stacks them in a column beside the phone.
  const gutter = Math.round(geo.w * 0.028);
  const brandBox = paintBrand(ctx, {
    padX: geo.padX,
    canvasW: geo.w,
    left: geo.brand.left,
    top: geo.brand.top,
    scale: geo.brand.scale,
    maxWidth: geo.brand.width,
    name: theme.appName,
    tagline: theme.tagline,
    taglineWeight: theme.taglineWeight,
    taglineColor: theme.taglineColor,
    icon: a.icon,
    palette,
    latinFont: theme.latinFont ?? 'Plus Jakarta Sans',
    arabicFont: theme.arabicFont ?? 'Cairo',
    rtl: geo.brand.rtl,
  });

  // Portrait: the copy clears the measured lockup and stops above the phone, so the
  // size is the largest that still fits its column in at most three runs.
  // Landscape: the column is fixed, and its floor is the canvas, not the phone's top.
  const deviceAspect = a.device?.aspect ?? 2.086;
  const column = geo.copy ?? {
    left: brandBox.right + gutter,
    width: Math.max(1, geo.w - geo.padX - (brandBox.right + gutter)),
    top: Math.round(geo.h * 0.052),
    bottom: Math.round(geo.phone.cy - (geo.phone.w * deviceAspect) / 2 - geo.w * 0.012),
  };
  const ceiling = column.bottom;
  const baseSize = Math.round(geo.w * (geo.landscape ? 0.062 : 0.073) * theme.headlineScale);
  const minSize = Math.round(geo.w * (geo.landscape ? 0.04 : 0.046));
  const badge = theme.showBadge ? shot.badge : '';
  const runsFor = (size: number) =>
    headlineRuns(ctx, {
      caption: shot.caption,
      accent: shot.accent,
      width: column.width,
      size,
      font: theme.arabicFont ?? theme.font,
      rtl,
    });
  const headTop = column.top;
  const badgeH = (size: number) => (badge.trim() ? size * 0.76 : 0);
  const lineBudget = (size: number) =>
    Math.max(1, Math.floor((ceiling - headTop - badgeH(size)) / (size * 1.12)));
  // The ceiling is a property of the copy and the column alone - the search starts
  // well above any request the control can make, so the answer never depends on
  // what was asked for. The drawn size is then min(request, ceiling): a press can
  // only move it the way it was meant.
  const searchTop = Math.round(geo.w * 0.16);
  const fitKey = [shot.caption, shot.accent, column.width, headTop, ceiling, badge, theme.arabicFont, theme.font, rtl, geo.w].join('\u0001');
  if (fitCache.key !== fitKey) {
    fitCache = { key: fitKey, value: largestFitting(searchTop, minSize, (size) => runsFor(size).length <= lineBudget(size)) };
  }
  const maxFit = fitCache.value;
  const headSize = Math.min(baseSize, maxFit);
  let runs = runsFor(headSize);
  // Last resort only: a caption that will not fit even at the floor keeps its
  // first lines and ends with an ellipsis, so nothing is lost silently.
  const budget = lineBudget(headSize);
  if (runs.length > budget) {
    runs = runs.slice(0, budget);
    const last = runs[runs.length - 1];
    runs[runs.length - 1] = { ...last, text: `${last.text.replace(/[\s,.;:]+$/, '')}…` };
  }
  const headlineBox = paintShowcaseHeadline(ctx, {
    left: column.left,
    width: column.width,
    top: headTop,
    size: headSize,
    runs,
    caption: shot.caption,
    accent: shot.accent ? accentInk(shot.accent) : shot.accent,
    badge,
    palette,
    font: theme.arabicFont ?? theme.font,
    rtl,
    weight: theme.headlineWeight || undefined,
    color: theme.headlineColor || undefined,
  });
  const dbg = (globalThis as never as { __copy?: unknown[] }).__copy ?? [];
  dbg.push({
    brand: brandBox,
    headline: headlineBox,
    size: headSize,
    base: baseSize,
    maxFit,
    floor: minSize,
    runs: runs.map((r) => r.text),
    ceiling,
    budget: lineBudget(headSize),
  });
  (globalThis as never as { __copy?: unknown[] }).__copy = dbg;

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
    // The tilt control is a real rotation about the vertical axis: the plate is
    // projected through deviceQuad's perspective, so the body turns and the
    // screen turns with it. 0 is straight on; there is no decorative starting
    // tilt. tiltZ (in-plane roll) is left at 0.
    tiltZ: 0,
    tiltY: 0,
    screenInset: theme.screenInset ?? 0,
    chrome: theme.chrome ?? 'auto',
    yaw: shot.tilt,
    showcase,
    cropTopPx: shot.cropTopPx,
    profile,
    cutout: a.device?.cutout ?? 'island',
    screenAspect: a.device?.screenAspect ?? 2.1741,
    cutoutBottom: a.device?.cutoutBottom ?? 0.058,
    homeBottom: a.device?.homeBottom ?? 0.0195,
    cutoutSpan,
    palette,
    podium: true,
    shadow: theme.showShadow,
    interactive: a.interactive,
  });

  if (showcase && !geo.landscape) {
    const chip = Math.round(geo.w * 0.115);
    paintChip(ctx, 'clock', geo.w * 0.882, geo.h * 0.275, chip * 0.9, palette);
    paintChip(ctx, 'link', geo.w * 0.898, geo.h * 0.435, chip * 0.78, palette);
    paintChip(ctx, 'mail', geo.w * 0.1, geo.h * 0.7, chip, palette);
  }

  // The pills are a portrait device: a stacked column beside the phone. A banner has
  // no column left for them, so they are not drawn there.
  if (geo.pills) {
    paintFeaturePills(ctx, {
      left: geo.pills.left,
      top: geo.pills.top,
      width: geo.pills.width,
      items: shot.pills,
      icons: shot.pillIcons,
      appIcon: a.icon,
      palette,
      font: theme.arabicFont ?? theme.font,
      rtl,
    });
  }

}

export function renderToCanvas(a: ComposeArgs): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = a.size.w;
  canvas.height = a.size.h;
  const ctx = canvas.getContext('2d');
  if (ctx) compose(ctx, a);
  return canvas;
}
