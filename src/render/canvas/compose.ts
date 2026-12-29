import type { PlaySize, Shot, StudioTheme } from '../../domain/model/types.ts';
import type { BlockId } from '../../domain/rules/text-runs.ts';
import type { Box } from '../../domain/rules/stage-transform.ts';
import { headlineInk, type Palette } from '../palette.ts';
import { geometry } from '../../domain/rules/layout.ts';
import { drawFreeText, measureFreeText } from './free-text.ts';
import { isArabic } from '../../domain/rules/caption.ts';
import { layoutHeadline } from './headline-layout.ts';
import { shotBlocks } from '../../domain/model/blocks.ts';
import { paintWaves } from './draw-waves.ts';
import { lockupBox, paintLockup, paintTagline } from './draw-brand.ts';
import { paintShowcaseHeadline } from './draw-showcase-headline.ts';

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
  /**
   * The block whose field is open for editing: the canvas stops drawing that
   * block's glyphs, because the editable element is then the one and only visible
   * text layer. Every box is still measured, so the field and the frame still know
   * where the text is.
   */
  editing?: BlockId | null;
}

export function compose(ctx: CanvasRenderingContext2D, a: ComposeArgs): void {
  const { size, shot, theme } = a;
  // The drawn background puts a bright studio zone behind the headline, so the
  // ink is chosen from that zone rather than from the preset's own text colour.
  const palette: Palette = a.background ? a.palette : { ...a.palette, ink: headlineInk(a.palette, false) };
  const rtl = a.rtl ?? isArabic(shot.caption);
  const geo = geometry(size, shot, theme, rtl);
  // The painter reads the text it draws from the block list, not from the fields
  // behind it: one place decides what the copy is, and the blocks that are not
  // drawn are not painted. The lockup still paints name and tagline together,
  // because the icon, the name and the tagline are one unit on the page.
  const blocks = shotBlocks(shot, theme);
  const headlineBlock = blocks.find((b) => b.id === 'headline') ?? null;
  const nameBlock = blocks.find((b) => b.id === 'appName') ?? null;
  const taglineBlock = blocks.find((b) => b.id === 'tagline') ?? null;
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
  const lockup = paintLockup(ctx, {
    padX: geo.padX,
    canvasW: geo.w,
    left: geo.brand.left,
    top: geo.brand.top,
    scale: geo.brand.scale,
    maxWidth: geo.brand.width,
    name: nameBlock?.text ?? '',
    icon: a.icon,
    palette,
    latinFont: theme.latinFont ?? 'Plus Jakarta Sans',
    arabicFont: theme.arabicFont ?? 'Cairo',
    rtl: geo.brand.rtl,
    hidden: a.editing === 'appName' ? 'appName' : null,
  });

  // The tagline is its own draw job, hanging from the name's baseline. It is painted
  // after the lockup and before anything that measures the whole block.
  const tagLine = taglineBlock?.visible
    ? paintTagline(ctx, {
        tagline: taglineBlock.text,
        nameBaseline: lockup.name.baseline,
        maxWidth: geo.brand.width,
        canvasW: geo.w,
        padX: geo.padX,
        rtl: geo.brand.rtl,
        arabicFont: theme.arabicFont ?? 'Cairo',
        weight: theme.taglineWeight,
        color: theme.taglineColor,
        hidden: a.editing === 'tagline' ? 'tagline' : null,
        scale: geo.brand.scale,
      })
    : null;
  const brand = { ...lockup, tagline: tagLine, box: lockupBox(lockup.box, tagLine) };

  // Portrait: the copy clears the measured lockup and stops above the phone, so the
  // size is the largest that still fits its column in at most three runs.
  // Landscape: the column is fixed, and its floor is the canvas, not the phone's top.
  const deviceAspect = a.device?.aspect ?? 2.086;
  // The frame is placed from the app name's measured bottom, not from two independent
  // percentages of the canvas: at the tablet aspect ratios those crossed and the
  // frame sat on top of the name. One gap, in design px, at every size.
  // 8.9% of the width is the gap the 1080x1920 layout already had; the tablet sizes
  // keep the same measured gap instead of the negative one the two percentages gave.
  const frameGap = Math.round(geo.w * 0.089);
  // the podium under the frame needs its own room, or the frame sits on it
  const bottomMargin = Math.max(Math.round(geo.h * 0.06), Math.round(geo.w * 0.18));
  const roomForFrame = geo.landscape ? geo.phone.h : Math.max(1, geo.h - brand.box.bottom - frameGap - bottomMargin);
  // the frame keeps the size it always had; it only shrinks when the room left
  // between the name and the bottom margin cannot hold it
  const naturalH = geo.landscape ? geo.phone.h : Math.round(geo.phone.w * deviceAspect);
  const frameH = geo.landscape ? geo.phone.h : Math.min(naturalH, roomForFrame);
  const frameW = geo.landscape ? geo.phone.w : Math.round(frameH / deviceAspect);
  const frameTop = geo.landscape ? Math.round(geo.h * 0.5 - frameH / 2) : Math.round(brand.box.bottom + frameGap);
  const frameCx = geo.phone.cx;
  const frameCy = geo.landscape ? geo.phone.cy : Math.round(frameTop + frameH / 2);
  const column = geo.copy ?? {
    left: brand.box.right + gutter,
    width: Math.max(1, geo.w - geo.padX - (brand.box.right + gutter)),
    top: Math.round(geo.h * 0.052),
    bottom: Math.round(frameTop - geo.w * 0.012),
  };
  // The block is the user's to place: the layout gives it a column, and these
  // offsets move that column without touching its width or the type size.
  const shiftX = Math.round(shot.textX ?? 0);
  const shiftY = Math.round(shot.textY ?? 0);
  // The box's height is the user's too: the bottom handle sets how many lines the
  // copy may use, and the rest is clipped rather than run over the design.
  const roomHeight = Math.max(1, column.bottom - column.top);
  const boxHeight = Math.max(1, Math.round(shot.textHeight ?? roomHeight));
  const ceiling = Math.min(column.bottom + shiftY, column.top + shiftY + boxHeight);
  const badge = theme.showBadge ? shot.badge : '';
  const headTop = column.top + shiftY;
  // The shot owns its column width: the frame's handles write it, the composer and
  // the selection frame both read it, so the box and the pixels cannot disagree.
  // The copy's column may grow past its default share, all the way to the canvas's
  // safe area: a narrow column is the reason a headline reads under the floor, so
  // the fix has to be able to widen it.
  // The box may grow as far as the canvas's safe area on the side it grows
  // towards. It is the user's box: whether it runs over the lockup is their call,
  // the same way it is in the editor this follows.
  const maxWidth = rtl ? column.left + shiftX + column.width - geo.padX : geo.w - geo.padX - (column.left + shiftX);
  const maxShare = Math.max(1, maxWidth / Math.max(1, column.width));
  const share = Math.min(maxShare, Math.max(0.3, shot.columnWidth ?? 1));
  const columnWidth = Math.max(80, Math.round(column.width * share));
  // The column's start edge (right in RTL, left in LTR) is where the layout puts
  // it unless the shot says otherwise: the side handle on that edge writes an
  // offset, so the edge the user drags is the edge that stays, and the far edge
  // is the one that moves. It is clamped to the canvas, not to the safe margin,
  // so that edge has somewhere to go.
  const columnBase = (rtl ? column.left + column.width - columnWidth : column.left) + shiftX;
  const columnOffset = Math.round(shot.columnOffset ?? 0);
  const columnLeft = Math.round(Math.min(Math.max(columnBase + columnOffset, 0), Math.max(0, geo.w - columnWidth)));
  // The column is a box, not a scale: the side handle changes how wide the copy
  // may run and the type keeps the size it was set to, so widening re-flows the
  // words instead of blowing them up. Scaling the type is the corners' job.
  const baseSize = Math.round(geo.w * (geo.landscape ? 0.062 : 0.073) * theme.headlineScale);
  const layout = layoutHeadline({
    ctx,
    caption: headlineBlock?.text ?? '',
    accent: shot.accent,
    runs: headlineBlock?.runs,
    badge,
    left: columnLeft,
    width: columnWidth,
    maxWidth,
    top: headTop,
    ceiling,
    canvasW: geo.w,
    font: theme.arabicFont ?? theme.font,
    rtl,
    weight: theme.headlineWeight || undefined,
    base: baseSize,
    holdSize: shot.columnHold,
  });
  const headSize = layout.size;
  // Last resort only: when even the floor does not fit the column, the copy keeps
  // its first lines and ends with an ellipsis, and the bar offers to widen.
  const budget = Math.max(1, Math.floor((ceiling - headTop - (badge.trim() ? headSize * 0.76 : 0)) / (headSize * 1.12)));
  // The layout is what the pixels are drawn from and what the frame, the caret and
  // the field are positioned by. When the copy has to be cut, the cut is made here
  // - in the layout - so the box cannot describe a line that was never painted.
  let drawn = layout;
  if (layout.runs.length > budget) {
    const kept = layout.runs.slice(0, budget);
    const last = kept[kept.length - 1];
    kept[kept.length - 1] = { ...last, text: `${last.text.replace(/[\s,.;:]+$/, '')}…` };
    drawn = {
      ...layout,
      runs: kept,
      box: { ...layout.box, bottom: headTop + kept.length * layout.lineHeight + (badge.trim() ? headSize * 0.76 : 0) },
    };
  }
  // The block turns about its own centre, and only the block: the frame, the dots
  // and the hit test read the same angle from this record, so the chrome and the
  // pixels cannot end up at different angles.
  const rotate = (shot.textRotate ?? 0) * (Math.PI / 180);
  const pivotX = columnLeft + columnWidth / 2;
  const pivotY = (drawn.box.top + drawn.box.bottom) / 2;
  ctx.save();
  if (rotate) {
    ctx.translate(pivotX, pivotY);
    ctx.rotate(rotate);
    ctx.translate(-pivotX, -pivotY);
  }
  paintShowcaseHeadline(ctx, {
    left: columnLeft,
    width: columnWidth,
    top: headTop,
    size: headSize,
    runs: drawn.runs,
    lineHeight: layout.lineHeight,
    text: a.editing !== 'headline',
    lines: drawn.runs.length,
    badge,
    palette,
    font: theme.arabicFont ?? theme.font,
    rtl,
    weight: theme.headlineWeight || undefined,
    color: theme.headlineColor || undefined,
  });
  ctx.restore();
  // Text the user added: measured before the record is written, and painted last, so
  // a copy the user drags over the phone stays on the page instead of going under it.
  const freeStyle = (t: { x: number; y: number; w?: number }) => ({
    text: '',
    x: t.x,
    y: t.y,
    size: headSize,
    lineHeight: layout.lineHeight,
    font: theme.arabicFont ?? theme.font,
    weight: String(theme.headlineWeight || 700),
    color: theme.headlineColor || palette.ink,
    maxWidth: Math.max(80, Math.min(t.w ?? Infinity, geo.w - geo.padX - t.x)),
    rtl,
  });
  const freeBoxes: Record<string, Box> = {};
  const freeTexts = (shot.texts ?? [])
    .filter((t) => t.text.trim())
    .map((t) => ({ t, style: freeStyle(t), m: measureFreeText(ctx, { ...freeStyle(t), text: t.text }) }));
  for (const one of freeTexts) freeBoxes[`free:${one.t.id}`] = one.m.box;
  const headlineBox = drawn.box;
  const dbg = (globalThis as never as { __copy?: unknown[] }).__copy ?? [];
  dbg.push({
    brand: brand.box,
    headline: headlineBox,
    // every text element, keyed by the block it belongs to: the name and the
    // tagline are their own boxes, not one lockup box, because each of them is
    // its own thing to select, frame and edit
    blocks: {
      headline: headlineBox,
      ...freeBoxes,
      appName: brand.name.box,
      ...(brand.tagline ? { tagline: brand.tagline.box } : {}),
    },
    lines: { appName: brand.name, ...(brand.tagline ? { tagline: brand.tagline } : {}) },
    tile: brand.tile,
    layout: drawn,
    // the block's own turn, and the point it turns about, for the frame
    rotate: shot.textRotate ?? 0,
    pivot: { x: pivotX, y: pivotY },
    size: headSize,
    rtl,
    font: theme.arabicFont ?? theme.font,
    ink: theme.headlineColor || palette.ink,
    base: baseSize,
    holdSize: shot.columnHold,
    maxFit: layout.maxFit,
    floor: layout.floor,
    needsWider: layout.needsWider,
    cannotFit: layout.cannotFit,
    // the copy had to lose lines to fit the column: it is being cut on screen
    clipped: layout.runs.length > budget,
    widenTo: layout.widenTo,
    column: { left: columnLeft, width: columnWidth, share, baseWidth: column.width, maxShare, safeRight: geo.w - geo.padX, pageW: geo.w, anchor: rtl ? column.left + column.width : column.left },
    frame: { top: frameTop, height: frameH, width: frameW, gap: frameGap, brandBottom: Math.round(brand.box.bottom) },
    runs: drawn.runs.map((r) => r.text),
    ceiling,
    budget,
  });
  (globalThis as never as { __copy?: unknown[] }).__copy = dbg;

  // One measurement pass decides the reserved band, the chrome and the fit.
  const cutoutSpan = a.device?.cutoutSpan ?? ([0.344, 0.656] as [number, number]);
  const profile = analyzeCapture(a.screen, cutoutSpan);

  paintDevice(ctx, {
    cx: frameCx,
    cy: frameCy,
    width: frameW,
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

  for (const one of freeTexts) {
    // the field is the text while it is open, so the page does not draw it twice
    if (a.editing === `free:${one.t.id}`) continue;
    drawFreeText(ctx, one.style, one.m);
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
