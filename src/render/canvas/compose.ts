import type { PlaySize, Shot, StudioTheme } from '../../domain/model/types.ts';
import { accentInk, readableInk, type Palette } from '../palette.ts';
import { geometry } from '../../domain/rules/layout.ts';
import { isArabic } from '../../domain/rules/caption.ts';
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
}

export function compose(ctx: CanvasRenderingContext2D, a: ComposeArgs): void {
  const { size, shot, theme } = a;
  // The drawn background puts a bright studio zone behind the headline, so the
  // ink is chosen from that zone rather than from the preset's own text colour.
  const palette: Palette = a.background ? a.palette : { ...a.palette, ink: readableInk(a.palette.pastel) };
  const rtl = a.rtl ?? isArabic(shot.caption);
  const geo = geometry(size, shot, theme, rtl);
  ctx.clearRect(0, 0, geo.w, geo.h);

  const showcase = theme.preset === 'showcase';
  if (a.background) {
    ctx.drawImage(a.background, 0, 0, geo.w, geo.h);
  } else if (showcase) {
    paintShowcaseBackdrop(ctx, geo.w, geo.h, palette);
  } else {
    paintWaves(ctx, geo.w, geo.h, palette);
  }

  grain(ctx, geo.w, geo.h, 0.03);

  // The top band is two columns: the lockup on the left, the copy on the right.
  // Each block is measured and kept inside its own column, so neither can run over
  // the other whatever the app name or the caption turns out to be.
  const gutter = Math.round(geo.w * 0.028);
  // The lockup takes what its own text needs, up to a ceiling; the copy takes the
  // rest of the band. Measuring first is what keeps the two from sharing a column.
  const brandMax = Math.round(geo.w * 0.38);
  const brandBox = paintBrand(ctx, {
    padX: geo.padX,
    canvasW: geo.w,
    maxWidth: brandMax,
    name: theme.appName,
    tagline: theme.tagline,
    icon: a.icon,
    palette,
    latinFont: theme.latinFont ?? 'Plus Jakarta Sans',
    arabicFont: theme.arabicFont ?? 'Cairo',
    rtl: false,
  });

  // The copy has to clear the lockup and stop above the phone, so the size is the
  // largest that still fits its column in at most three runs. It is never clipped.
  const deviceAspect = a.device?.aspect ?? 2.086;
  const ceiling = Math.round(geo.phone.cy - (geo.phone.w * deviceAspect) / 2 - geo.w * 0.012);
  const baseSize = Math.round(geo.w * 0.073 * theme.headlineScale);
  const minSize = Math.round(geo.w * 0.046);
  const badge = theme.showBadge ? shot.badge : '';
  const columns = { headline: { left: brandBox.right + gutter, width: Math.max(1, geo.w - geo.padX - (brandBox.right + gutter)) } };
  const runsFor = (size: number) =>
    headlineRuns(ctx, {
      caption: shot.caption,
      accent: shot.accent,
      width: columns.headline.width,
      size,
      font: theme.arabicFont ?? theme.font,
      rtl,
    });
  const headTop = Math.round(geo.h * 0.052);
  const badgeH = (size: number) => (badge.trim() ? size * 0.76 : 0);
  const lineBudget = (size: number) =>
    Math.max(1, Math.floor((ceiling - headTop - badgeH(size)) / (size * 1.12)));
  let headSize = baseSize;
  let runs = runsFor(headSize);
  while (headSize > minSize && runs.length > lineBudget(headSize)) {
    headSize = Math.max(minSize, Math.floor(headSize * 0.94));
    runs = runsFor(headSize);
  }
  // Last resort only: a caption that will not fit even at the floor keeps its
  // first lines and ends with an ellipsis, so nothing is lost silently.
  const budget = lineBudget(headSize);
  if (runs.length > budget) {
    runs = runs.slice(0, budget);
    const last = runs[runs.length - 1];
    runs[runs.length - 1] = { ...last, text: `${last.text.replace(/[\s,.;:]+$/, '')}…` };
  }
  const headlineBox = paintShowcaseHeadline(ctx, {
    left: columns.headline.left,
    width: columns.headline.width,
    top: headTop,
    size: headSize,
    runs,
    caption: shot.caption,
    accent: shot.accent ? accentInk(shot.accent) : shot.accent,
    badge,
    palette,
    font: theme.arabicFont ?? theme.font,
    rtl,
  });
  const dbg = (globalThis as never as { __copy?: unknown[] }).__copy ?? [];
  dbg.push({ brand: brandBox, headline: headlineBox, size: headSize, base: baseSize, runs: runs.map((r) => r.text), ceiling, budget: lineBudget(headSize) });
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
    tiltZ: shot.tilt,
    tiltY: -6,
    screenInset: theme.screenInset ?? 0,
    chrome: theme.chrome ?? 'auto',
    yaw: showcase ? 12 : 0,
    showcase,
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

  if (showcase) {
    const chip = Math.round(geo.w * 0.115);
    paintChip(ctx, 'clock', geo.w * 0.882, geo.h * 0.275, chip * 0.9, palette);
    paintChip(ctx, 'link', geo.w * 0.898, geo.h * 0.435, chip * 0.78, palette);
    paintChip(ctx, 'mail', geo.w * 0.1, geo.h * 0.7, chip, palette);
  }

  paintFeaturePills(ctx, {
    left: Math.round(geo.w * 0.052),
    top: Math.round(geo.h * 0.47),
    width: Math.round(geo.w * 0.295),
    items: shot.pills,
    icons: shot.pillIcons,
    appIcon: a.icon,
    palette,
    font: theme.arabicFont ?? theme.font,
    rtl,
  });

}

export function renderToCanvas(a: ComposeArgs): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = a.size.w;
  canvas.height = a.size.h;
  const ctx = canvas.getContext('2d');
  if (ctx) compose(ctx, a);
  return canvas;
}
