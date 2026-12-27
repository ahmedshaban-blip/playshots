import type { CaptureProfile } from '../../render/canvas/capture-profile.ts';

export type Chrome = 'auto' | 'on' | 'off';

export interface FrameGeometry {
  screenAspect: number;
  cutoutBottom: number;
  homeBottom: number;
}

export interface ScreenFit {
  /** reserved band at the top of the screen, as a fraction of screen height */
  bandTop: number;
  bandBottom: number;
  drawBar: boolean;
  /** fraction of the capture's own top rows replaced by our bar */
  cropTop: number;
  drawHome: boolean;
  mode: 'fit' | 'trim-bottom' | 'contain';
  /** capture px per screen px, 1 = width-fit */
  scale: number;
  /** side gutter width, as a fraction of screen width, in contain mode */
  gutter: number;
  /** space left under a short capture, as a fraction of screen height */
  gutterBottom: number;
}

const MARGIN = 0.01;

/** A status bar is only chrome if you can see it: ink has to contrast with the band. */
export function chromeInk(bandLuma: number): string {
  return bandLuma > 0.55 ? '#0b1220' : '#ffffff';
}
/** our status bar's ink occupies rows 0..3.4% of the screen height */
const BAR_BOTTOM = 0.034;

/**
 * The screen rule: reserve the hardware's space, never paint over the capture,
 * never crop content. Pure, so the decision table is a unit test.
 */
export function fitScreen(
  profile: CaptureProfile,
  frame: FrameGeometry,
  chrome: Chrome,
): ScreenFit {
  const bandHardware = profile.photographic
    ? 0
    : Math.max(0, frame.cutoutBottom + MARGIN - profile.contentTopInCutout);
  const barFree = !profile.ownBar && !profile.photographic && profile.contentTop >= BAR_BOTTOM + 0.002;

  // The band and the bar are one decision. Whatever state is chosen, the space
  // reserved is exactly the space the bar occupies, so On never eats content that
  // Off shows. On always draws our bar; when the capture carries its own, the rows
  // it occupied are replaced by our band rather than shown twice.
  const barBand = Math.max(bandHardware, BAR_BOTTOM + MARGIN);
  let bandTop: number;
  let drawBar: boolean;
  let cropTop = 0;
  if (chrome === 'on') {
    bandTop = barBand;
    drawBar = true;
    cropTop = profile.ownBar ? barBand : 0;
  } else if (chrome === 'off') {
    // Turning the chrome off hides the bar; it does not move the capture. The
    // same space stays reserved, so the screen starts in the same place either
    // way and the notch cannot cut into content that sat under the bar.
    bandTop = barBand;
    drawBar = false;
  } else {
    bandTop = bandHardware;
    drawBar = !profile.ownBar && (barFree || bandHardware >= BAR_BOTTOM + MARGIN);
  }

  const drawHome = chrome !== 'off' && profile.contentBottom <= 1 - (frame.homeBottom + MARGIN);

  const avail = Math.max(0.1, 1 - bandTop);
  const visible = profile.aspect * (1 - cropTop);
  const need = visible / (avail * frame.screenAspect);
  let mode: ScreenFit['mode'] = 'fit';
  let scale = 1;
  let gutter = 0;
  let gutterBottom = 0;

  if (need < 0.9995) {
    // A wide capture: keep every pixel and fill the space under it from its own edge.
    mode = 'contain';
    gutterBottom = avail - need;
  } else if (need > 1.0005) {
    const overflow = need - 1;
    if (overflow <= profile.bottomFree) {
      mode = 'trim-bottom';
    } else {
      mode = 'contain';
      scale = 1 / need;
      gutter = (1 - scale) / 2;
    }
  }

  return { bandTop, bandBottom: 0, drawBar, cropTop, drawHome, mode, scale, gutter, gutterBottom };
}
