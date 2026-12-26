import type { Palette } from '../palette.ts';
import { deviceQuad, type Quad } from './homography.ts';
import { warpLayer, warpPlate, type WarpedPlate } from './warp.ts';
import { quadShift } from './quad-shift.ts';
import { roundRect } from './draw-brand.ts';
import { paintHomeBar, paintStatusBar } from './draw-status-bar.ts';
import { navBarHeight, paintNavBar } from './draw-nav-bar.ts';
import { fitScreen, type Chrome, chromeInk } from '../../domain/rules/screen-fit.ts';
import { glassGeometry } from '../../domain/rules/screen-gap.ts';
import { baseGradient, bounce, highlight, lightRig, occlusion, type Box } from './shading.ts';
import type { CaptureProfile } from './capture-profile.ts';
import { paintCylinder } from './showcase.ts';

/** The plate is drawn at this multiple of the design size, then sampled down. */
const PLATE_SCALE = 2;

export interface DeviceOpts {
  cx: number;
  cy: number;
  width: number;
  /** body height / body width */
  aspect: number;
  /** screen inset / body width */
  insetRatio: number;
  /** screen corner radius / body width */
  radiusRatio: number;
  screen: HTMLImageElement | null;
  frame: HTMLImageElement | null;
  tiltZ: number;
  tiltY: number;
  screenInset: number;
  cutout: 'island' | 'hole' | 'none';
  yaw: number;
  showcase: boolean;
  screenAspect: number;
  cutoutSpan: [number, number];
  cutoutBottom: number;
  homeBottom: number;
  profile: CaptureProfile;
  chrome: Chrome;
  palette: Palette;
  podium: boolean;
  shadow: boolean;
  /**
   * True while a gesture is moving the device: the plate and the warp are then
   * reused across frames instead of rebuilt, which is the same pixels for a
   * whole-pixel move. Off for every still render, including export.
   */
  interactive?: boolean;
}

const NAV_BLACK = '#000000';

/**
 * True when the capture's own bottom edge already is a navigation bar: a uniform
 * full-width dark band. Stacking our bar under one of those would show two.
 */
const ownBarCache = new WeakMap<HTMLImageElement, boolean>();

function captureEndsInOwnBar(screen: HTMLImageElement): boolean {
  const cached = ownBarCache.get(screen);
  if (cached !== undefined) return cached;
  const N = 96;
  const c = document.createElement('canvas');
  c.width = N;
  c.height = N;
  const cx = c.getContext('2d', { willReadFrequently: true });
  if (!cx) return false;
  cx.drawImage(screen, 0, 0, N, N);
  const rows = Math.max(2, Math.round(N * 0.08));
  const counts = new Map<string, number>();
  for (let y = N - rows; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const p = cx.getImageData(x, y, 1, 1).data;
      const k = `${p[0] >> 3},${p[1] >> 3},${p[2] >> 3}`;
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
  }
  let best = '';
  let n = 0;
  for (const [k, v] of counts) if (v > n) { best = k; n = v; }
  const [r, g, b] = best.split(',').map(Number).map((v) => v * 8);
  const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  const uniform = n / (rows * N) >= 0.9;
  const dark = luma < 0.2;
  // A bar has to stand out from the screen above it: a capture that is simply
  // dark all over (a black splash, a dark page) has no bar of its own, and
  // treating it as one would deny it the navigation bar.
  const above = Math.round(N * 0.8);
  const mid = cx.getImageData(Math.round(N / 2), above, 1, 1).data;
  const midLuma = (0.2126 * mid[0] + 0.7152 * mid[1] + 0.0722 * mid[2]) / 255;
  const stands = Math.abs(luma - midLuma) > 0.06;
  ownBarCache.set(screen, uniform && dark && stands);
  return uniform && dark && stands;
}

interface PlateEntry {
  key: string;
  canvas: HTMLCanvasElement;
}

/**
 * The plate is a pure function of the capture, the frame asset and the fit, and
 * it does not move when the phone does: the device's position lives in the quad,
 * not in the plate. Rebuilding it per frame cost a 7.5 MB readback of a
 * 933x2021 canvas plus the blurred strip fills, so the last one is kept and only
 * rebuilt when one of its own inputs changes.
 */
let plateEntry: PlateEntry | null = null;
let plateSerial = 0;

const imageIds = new WeakMap<HTMLImageElement, number>();
let nextImageId = 1;

function imageId(img: HTMLImageElement | null): number {
  if (!img) return 0;
  const known = imageIds.get(img);
  if (known) return known;
  const id = nextImageId++;
  imageIds.set(img, id);
  return id;
}

let warpEntry: { serial: number; quad: Quad; warped: WarpedPlate } | null = null;

/**
 * Reuses the warped layer when the device has only moved by whole pixels; a
 * whole-pixel move samples the same texels, so the layer is the same layer at a
 * new origin. Anything else (a tilt, a scale, a new plate) rebuilds it.
 */
function paintWarp(ctx: CanvasRenderingContext2D, plate: HTMLCanvasElement, quad: Quad, serial: number): void {
  const cached = warpEntry;
  if (cached && cached.serial === serial) {
    const shift = quadShift(cached.quad, quad);
    if (shift) {
      ctx.drawImage(cached.warped.layer, cached.warped.x0 + shift.dx, cached.warped.y0 + shift.dy);
      return;
    }
  }
  const warped = warpLayer(plate, quad);
  if (!warped) return;
  ctx.drawImage(warped.layer, warped.x0, warped.y0);
  warpEntry = { serial, quad, warped };
}

/**
 * Everything the plate is drawn from, as one comparable string. Anything in here
 * changing means the plate has to be rebuilt; nothing else does.
 */
function plateKeyFor(
  o: DeviceOpts,
  w: number,
  h: number,
  fit: ReturnType<typeof fitScreen>,
  bandH: number,
): string {
  const p = o.profile;
  return [
    w,
    h,
    o.insetRatio,
    o.radiusRatio,
    o.screenInset,
    imageId(o.screen),
    imageId(o.frame),
    p.aspect,
    p.contentTop,
    p.contentTopInCutout,
    p.contentBottom,
    p.bottomFree,
    p.photographic ? 1 : 0,
    p.ownBar ? 1 : 0,
    p.bandLuma,
    p.bottomColor,
    o.chrome,
    o.cutout,
    o.cutoutBottom,
    o.homeBottom,
    o.screenAspect,
    fit.bandTop,
    fit.cropTop,
    fit.scale,
    fit.gutter,
    fit.gutterBottom,
    fit.drawBar ? 1 : 0,
    fit.drawHome ? 1 : 0,
    bandH,
  ].join('|');
}

/** Screenshot + device frame composited into one plate, then warped in 3D. */
export function paintDevice(ctx: CanvasRenderingContext2D, o: DeviceOpts): void {
  const w = o.width;
  const h = w * o.aspect;

  const baseQuad = deviceQuad(o.cx, o.cy, w, h, o.yaw, o.tiltZ);
  const baseCx = (baseQuad[3].x + baseQuad[2].x) / 2;
  const baseCy = (baseQuad[3].y + baseQuad[2].y) / 2;

  if (o.podium && !o.showcase) paintPodiumBack(ctx, o, w, h);
  if (o.podium && o.showcase) paintCylinder(ctx, cylinderFor(o, w, h, baseCx, baseCy), 'back');

  const { glass, inner } = glassGeometry(w, h, o.insetRatio, o.radiusRatio, o.screenInset);

  // Compose the screen as [band][capture][band] inside the gap: the capture is
  // translated and uniformly scaled, never cropped except through rows it leaves
  // empty. The fit is measured against the inner rect, so the gap can never eat
  // into the capture.
  const fit = fitScreen(o.profile, {
    screenAspect: inner.h / inner.w,
    cutoutBottom: o.cutoutBottom,
    homeBottom: o.homeBottom,
  }, o.chrome);
  const bandH = inner.h * fit.bandTop;

  const key = plateKeyFor(o, w, h, fit, bandH);
  let plate: HTMLCanvasElement;
  if (plateEntry && plateEntry.key === key) {
    plate = plateEntry.canvas;
  } else {
    plate = document.createElement('canvas');
    plate.width = Math.round(w * PLATE_SCALE);
    plate.height = Math.round(h * PLATE_SCALE);
    const pctx = plate.getContext('2d');
    if (!pctx) return;
    pctx.scale(PLATE_SCALE, PLATE_SCALE);
    paintPlate(pctx, o, w, h, glass, inner, fit, bandH);
    plateSerial++;
    plateEntry = { key, canvas: plate };
  }

  if (o.shadow) {
    ctx.save();
    ctx.filter = `blur(${Math.round(w * 0.06)}px)`;
    ctx.fillStyle = 'rgba(15,23,42,0.35)';
    ctx.beginPath();
    ctx.ellipse(o.cx, o.cy + h * 0.46, w * 0.42, h * 0.028, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.filter = 'none';
  }

  const quad = deviceQuad(o.cx, o.cy, w, h, o.yaw, o.tiltZ);
  // Turning the phone moves its base across the podium's cap. With the podium's
  // front rim painted after the phone, a turned phone's lower corner disappears
  // behind it and reads as cut or sunk in. So at any angle the phone is painted
  // over the rim; straight on, the rim still crosses the base as it always has.
  const turned = Math.abs(o.yaw) > 0.01;
  if (turned && o.podium && !o.showcase) paintPodiumFront(ctx, o, w, h);
  if (o.interactive) {
    paintWarp(ctx, plate, quad, plateSerial);
  } else {
    // A still render always rebuilds the warp, so the last layer is never reused
    // by a later still frame: export stays on exactly the old code path.
    warpEntry = null;
    warpPlate(ctx, plate, quad);
  }
  if (!turned && o.podium && !o.showcase) paintPodiumFront(ctx, o, w, h);
  if (o.podium && o.showcase) paintCylinder(ctx, cylinderFor(o, w, h, baseCx, baseCy), 'front');
}

/**
 * Draws the plate: the display's black margin, the reserved band, the capture,
 * its gutters and chrome, and the frame asset. Split out of paintDevice so the
 * same drawing can be kept and reused while only the device's position changes.
 */
function paintPlate(
  pctx: CanvasRenderingContext2D,
  o: DeviceOpts,
  w: number,
  h: number,
  glass: { x: number; y: number; w: number; h: number; r: number },
  inner: { x: number; y: number; w: number; h: number; r: number },
  fit: ReturnType<typeof fitScreen>,
  bandH: number,
): void {
  // The display's own black margin: the glass opening, plus a hairline under the
  // bezel so no background can show through the asset's antialiased opening.
  const bleed = o.frame?.naturalWidth ? Math.max(1, w * 0.003) : 0;
  pctx.save();
  glassPath(pctx, {
    x: glass.x - bleed,
    y: glass.y - bleed,
    w: glass.w + bleed * 2,
    h: glass.h + bleed * 2,
    r: glass.r + bleed,
  });
  pctx.clip();
  pctx.fillStyle = '#04060a';
  pctx.fillRect(0, 0, w, h);
  pctx.restore();

  let bandRowSy = -1;
  if (o.screen && o.screen.naturalWidth) {
    const drawW = inner.w * fit.scale;
    const drawH = inner.w * o.profile.aspect * (1 - fit.cropTop) * fit.scale;
    const dx = inner.x + inner.w * fit.gutter;
    // Nothing moves: the band keeps its reserved height and the capture keeps its
    // position below it. What changes is the fill (below).
    const dy = inner.y + bandH;
    const sy = Math.round(o.screen.naturalHeight * fit.cropTop);
    bandRowSy = sy;

    pctx.save();
    glassPath(pctx, inner);
    pctx.clip();

    // The reserved band continues the capture's own row at the boundary - the
    // first row we actually draw (sy) - stretched across the band: one row, exact
    // pixels, no blur and no averaging. A blurred strip or a sampled colour can
    // never equal that row, and on a gradient capture nothing else can either, so
    // the boundary showed as a hairline at the sides of the notch.
    if (bandH > 0) {
      pctx.drawImage(o.screen, 0, sy, o.screen.naturalWidth, 1, inner.x, inner.y, inner.w, bandH);
    }

    // gutters come from the capture's own edge strip, never a colour
    if (fit.gutter > 0) {
      fillFromStrip(pctx, o.screen, inner.x, dy, inner.w * fit.gutter, drawH, 'left');
      fillFromStrip(pctx, o.screen, dx + drawW, dy, inner.w * fit.gutter, drawH, 'right');
    }

    pctx.drawImage(
      o.screen,
      0,
      sy,
      o.screen.naturalWidth,
      o.screen.naturalHeight - sy,
      dx,
      dy,
      drawW,
      drawH,
    );
    // The band is the capture's first drawn row, taken from the pixels that were
    // just rendered rather than from the source row: once the capture is
    // resampled its first row is a blend, and on a white screen a one-level
    // difference across the full width reads as a hairline. Copying the rendered
    // row makes the boundary identical by construction.
    if (bandH > 0) {
      const S = PLATE_SCALE;
      pctx.drawImage(
        pctx.canvas,
        Math.round(inner.x * S),
        Math.round(dy * S),
        Math.max(1, Math.round(inner.w * S)),
        1,
        inner.x,
        inner.y,
        inner.w,
        bandH,
      );
    }
    if (fit.gutterBottom > 0) {
      // The space under a short capture is leftover fit space. It is painted the
      // navigation bar's own black, never a colour sampled from the capture, so
      // no app colour, button or card can leak into it. With no leftover band
      // nothing is painted and nothing is added: the capture owns the screen.
      pctx.fillStyle = NAV_BLACK;
      pctx.fillRect(inner.x, dy + drawH, inner.w, inner.y + inner.h - (dy + drawH));
    }

    // The nav bar sits inside the leftover band at whatever height the band has,
    // scaled rather than squashed or pushed over the capture: at gap 0 his
    // captures leave 52 px against a 70 px bar, so it draws at 74%. Below 45% of
    // the spec height the glyphs stop reading, and the band stays plain black.
    // Never drawn on a capture that already ends in its own dark bar.
    const band = inner.y + inner.h - (dy + drawH);
    const navH = navBarHeight(inner.w);
    const barH = Math.min(band, navH);
    const navScale = barH / navH;
    const showNav = band > 0 && navScale > 0.45 && !(o.screen && captureEndsInOwnBar(o.screen));
    if (showNav) {
      paintNavBar(pctx, {
        x: inner.x,
        y: inner.y + inner.h - barH,
        w: inner.w,
        h: barH,
        ink: '#f2f4f7',
        scale: navScale,
      });
    } else if (fit.drawHome) {
      // The iOS home indicator and the Android three-button bar never appear
      // together: the bar replaces it whenever the bar is drawn.
      paintHomeBar(pctx, inner.x, inner.y + inner.h - inner.h * o.homeBottom, inner.w, chromeInk(o.profile.bandLuma));
    }
    pctx.restore();
  }

  // The frame asset owns the body: bezel, outer silhouette and buttons. It must be
  // drawn outside the glass clip, or the whole body is clipped away and the device
  // reads as a black rectangle with the capture's own corners.
  if (o.frame && o.frame.naturalWidth) {
    pctx.drawImage(o.frame, 0, 0, w, h);
    // The frame asset carries a soft inner shadow inside its screen opening, which
    // fades the top of the screen and reads as a separator under the status bar.
    // The band is repainted with the capture's own row over it, and the island is
    // excluded by its measured column span rather than by a guessed rect, so the
    // notch keeps exactly the pixels the asset drew.
    if (bandH > 0 && o.screen && bandRowSy >= 0) {
      const span = notchSpan(o.frame, w, h);
      pctx.save();
      glassPath(pctx, inner);
      pctx.clip();
      pctx.beginPath();
      pctx.rect(inner.x, inner.y, inner.w, bandH);
      if (span) {
        const nx = inner.x + inner.w * span[0];
        const nw = inner.w * (span[1] - span[0]);
        pctx.rect(nx, inner.y, nw, inner.h * o.cutoutBottom + 2);
      }
      pctx.clip('evenodd');
      pctx.drawImage(o.screen, 0, bandRowSy, o.screen.naturalWidth, 1, inner.x, inner.y, inner.w, bandH);
      pctx.restore();
    }
  } else {
    pctx.strokeStyle = 'rgba(255,255,255,0.18)';
    pctx.lineWidth = Math.max(2, w * 0.006);
    roundRect(pctx, 1, 1, w - 2, h - 2, glass.r);
    pctx.stroke();
  }

  // The chrome goes on last: the frame and the band repaint both pass over the top
  // of the screen, and a clock drawn before them is a clock that can be covered.
  if (fit.drawBar) {
    pctx.save();
    glassPath(pctx, inner);
    pctx.clip();
    paintStatusBar(pctx, {
      x: inner.x,
      y: inner.y,
      w: inner.w,
      h: bandH,
      ink: chromeInk(o.profile.bandLuma),
      font: 'system-ui, -apple-system, sans-serif',
    });
    pctx.restore();
  }
}

/**
 * Where the frame asset draws its dark island, as fractions of the screen width,
 * measured from the asset's own pixels: the band repaint has to leave exactly that
 * area alone, and a rect derived from the profile does not line up with it.
 */
const notchCache = new WeakMap<HTMLImageElement, [number, number] | null>();

function notchSpan(frame: HTMLImageElement, w: number, h: number): [number, number] | null {
  const known = notchCache.get(frame);
  if (known !== undefined) return known;
  const iw = frame.naturalWidth;
  const ih = frame.naturalHeight;
  if (!iw || !ih) return null;
  const c = document.createElement('canvas');
  c.width = iw;
  c.height = ih;
  const cctx = c.getContext('2d', { willReadFrequently: true });
  if (!cctx) return null;
  cctx.drawImage(frame, 0, 0);
  // the island sits in the top few percent of the body: find its columns there
  const rows = Math.max(1, Math.round(ih * 0.03));
  const data = cctx.getImageData(0, Math.round(ih * 0.01), iw, rows).data;
  let first = -1;
  let last = -1;
  for (let x = 0; x < iw; x++) {
    let dark = 0;
    for (let y = 0; y < rows; y++) {
      const i = (y * iw + x) * 4;
      if (data[i] < 45 && data[i + 1] < 45 && data[i + 2] < 55) dark++;
    }
    if (dark > rows * 0.5) {
      if (first < 0) first = x;
      last = x;
    }
  }
  const span: [number, number] | null = first >= 0 && last > first ? [first / iw, (last + 1) / iw] : null;
  notchCache.set(frame, span);
  void w;
  void h;
  return span;
}

/**
 * Circular corner arcs, not the quadratic ones in draw-brand: the gap only stays
 * even through the corners when both rects are offset curves of the same arc, and
 * a quadratic corner offset by m does not give a quadratic of radius r - m.
 */
function glassPath(ctx: CanvasRenderingContext2D, r: { x: number; y: number; w: number; h: number; r: number }): void {
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, Math.max(0, Math.min(r.r, Math.min(r.w, r.h) / 2)));
}

/** Fills a reserved rect from the capture's own edge strip: same pixels, stretched. */
function fillFromStrip(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  edge: 'top' | 'bottom' | 'left' | 'right',
): void {
  if (w <= 0 || h <= 0) return;
  const sw = img.naturalWidth;
  const sh = img.naturalHeight;
  const band = Math.max(3, Math.min(40, Math.round(0.015 * sh)));
  ctx.save();
  if (edge === 'top' || edge === 'bottom') {
    // The top band is reserved hardware space, so it continues the capture's own
    // top softly. The bottom band is only leftover fit space, so it extends the
    // last single row: that keeps the colour and cannot smear a line of the
    // capture's own text into the band.
    const rows = edge === 'top' ? band : 1;
    const sy = edge === 'top' ? 0 : sh - 1;
    ctx.drawImage(img, 0, sy, sw, rows, x, y, w, h);
    if (edge === 'top') {
      ctx.filter = `blur(${Math.max(1, Math.round(h * 0.08))}px)`;
      ctx.drawImage(img, 0, sy, sw, rows, x, y, w, h);
    }
  } else {
    const column = Math.max(3, Math.min(40, Math.round(0.015 * sw)));
    const sx = edge === 'left' ? 0 : sw - column;
    ctx.drawImage(img, sx, 0, column, sh, x, y, w, h);
    ctx.filter = `blur(${Math.max(1, Math.round(w * 0.08))}px)`;
    ctx.drawImage(img, sx, 0, column, sh, x, y, w, h);
  }
  ctx.restore();
}

function cylinderFor(o: DeviceOpts, w: number, h: number, baseCx: number, baseCy: number) {
  const rx = w * 0.62;
  const ry = w * 0.105;
  const depth = w * 0.2;
  // The cap's front rim sits just below the projected base: the phone stands on
  // the surface and the rim never crosses the capture. Occluding the screen is
  // never acceptable, so the rim is kept clear by a small margin.
  const capY = baseCy - ry * 0.1;
  void h;
  return { cx: baseCx, capY, rx, ry, depth, palette: o.palette };
}

function podiumGeometry(o: DeviceOpts, w: number, h: number) {
  const rx = w * 0.68;
  const ry = w * 0.105;
  const depth = w * 0.16;
  // The phone's base sits slightly above the cap centre, so the cap's front rim
  // crosses it a little and the device reads as standing on the podium.
  const capY = o.cy + h * 0.5 + ry * 0.34;
  const rig = lightRig(o.palette);
  return { rx, ry, depth, capY, rig };
}

function paintPodiumBack(ctx: CanvasRenderingContext2D, o: DeviceOpts, w: number, h: number): void {
  const { rx, ry, depth, capY, rig } = podiumGeometry(o, w, h);

  ctx.save();
  ctx.filter = `blur(${Math.round(w * 0.05)}px)`;
  ctx.fillStyle = 'rgba(15,23,42,0.16)';
  ctx.beginPath();
  ctx.ellipse(o.cx, capY + depth + ry * 0.5, rx * 1.02, ry * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.filter = 'none';

  // Cylinder wall: the rig's base gradient, settling toward the base.
  const wall = baseGradient(ctx, { x: o.cx - rx, y: capY, w: rx * 2, h: depth + ry }, rig);
  ctx.fillStyle = wall;
  ctx.beginPath();
  ctx.ellipse(o.cx, capY + depth, rx, ry, 0, 0, Math.PI);
  ctx.lineTo(o.cx - rx, capY);
  ctx.ellipse(o.cx, capY, rx, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fill();

  // The cap, visibly a surface the phone can sit on.
  const cap = baseGradient(ctx, { x: o.cx - rx, y: capY - ry, w: rx * 2, h: ry * 2 }, rig);
  ctx.fillStyle = cap;
  ctx.beginPath();
  ctx.ellipse(o.cx, capY, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = Math.max(1, w * 0.0022);
  ctx.stroke();

  // Contact shadow where the phone meets the cap: the rig's occlusion layer.
  const baseBox: Box = { x: o.cx - w * 0.52, y: capY - ry * 1.4, w: w * 1.04, h: ry * 2.6 };
  occlusion(ctx, baseBox, 0.6);
  bounce(ctx, baseBox, rig);
  highlight(ctx, { x: o.cx - rx, y: capY - ry, w: rx * 2, h: ry * 2 }, rig, 0.42);
  ctx.restore();
}

/** The front rim of the cap, drawn over the phone so its base sits behind it. */
function paintPodiumFront(ctx: CanvasRenderingContext2D, o: DeviceOpts, w: number, h: number): void {
  const { rx, ry, capY, rig } = podiumGeometry(o, w, h);
  ctx.save();
  const lip = baseGradient(ctx, { x: o.cx - rx, y: capY, w: rx * 2, h: ry }, rig);
  ctx.fillStyle = lip;
  ctx.beginPath();
  ctx.ellipse(o.cx, capY, rx, ry, 0, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = Math.max(1, w * 0.002);
  ctx.beginPath();
  ctx.ellipse(o.cx, capY, rx, ry, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();
}
