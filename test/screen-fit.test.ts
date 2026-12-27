import test from 'node:test';
import assert from 'node:assert/strict';
import { fitScreen } from '../src/domain/rules/screen-fit.ts';
import type { CaptureProfile } from '../src/render/canvas/capture-profile.ts';

const IPHONE = { screenAspect: 2.1741, cutoutBottom: 0.058, homeBottom: 0.0195 };
const PIXEL = { screenAspect: 2.2313, cutoutBottom: 0.053, homeBottom: 0.0195 };

function profile(over: Partial<CaptureProfile>): CaptureProfile {
  return {
    aspect: 2340 / 1080,
    contentTop: 0.039,
    contentTopInCutout: 0.039,
    contentBottom: 1,
    bottomFree: 0,
    photographic: false,
    ownBar: false,
    bandLuma: 0.5,
    ...over,
    bottomColor: over.bottomColor ?? '#ffffff',
  };
}

test('his capture: header at 1.6% gets a 5.2% band, never zero', () => {
  const fit = fitScreen(profile({ contentTop: 0.016, contentTopInCutout: 0.016 }), IPHONE, 'auto');
  assert.ok(Math.abs(fit.bandTop - 0.052) < 0.0005, `band ${fit.bandTop}`);
  // the reserved band is tall enough for the bar, so auto draws it for free
  assert.equal(fit.drawBar, true);
});

test('a capture with its own bar never shows two bars, in any mode', () => {
  // Auto and Off leave the capture's own bar alone; On draws ours instead of it,
  // so the rows the capture used for its bar are replaced, never doubled up.
  const autoFit = fitScreen(profile({ contentTop: 0.014, contentTopInCutout: 0.085, ownBar: true }), IPHONE, 'auto');
  assert.equal(autoFit.drawBar, false);
  assert.equal(autoFit.bandTop, 0, 'auto takes the capture as it is');
  // off hides the bar but keeps the space the bar occupies, so the screen does
  // not jump up under the notch
  const offFit = fitScreen(profile({ contentTop: 0.014, contentTopInCutout: 0.085, ownBar: true }), IPHONE, 'off');
  assert.equal(offFit.drawBar, false);
  assert.equal(offFit.cropTop, 0);
  assert.ok(Math.abs(offFit.bandTop - 0.044) < 0.0005, `off band ${offFit.bandTop}`);
  const on = fitScreen(profile({ contentTop: 0.014, contentTopInCutout: 0.085, ownBar: true }), IPHONE, 'on');
  assert.equal(on.drawBar, true, 'on draws the phone bar');
  assert.ok(on.cropTop > 0, 'and replaces the rows the capture used for its own bar');
  assert.ok(on.bandTop >= on.cropTop, 'the band covers what was replaced');
});

test('a photographic top needs no band, and chrome on still reserves the bar', () => {
  const photo = profile({ contentTop: 0, contentTopInCutout: 0, photographic: true });
  assert.equal(fitScreen(photo, IPHONE, 'auto').bandTop, 0);
  assert.equal(fitScreen(photo, IPHONE, 'auto').drawBar, false);
  const on = fitScreen(photo, IPHONE, 'on');
  assert.ok(Math.abs(on.bandTop - 0.044) < 0.0005);
  assert.equal(on.drawBar, true);
  assert.equal(on.mode, 'contain');
});

test('the demo keeps a free bar in auto mode', () => {
  const fit = fitScreen(profile({ contentTop: 0.039, contentTopInCutout: 0.039 }), IPHONE, 'auto');
  assert.equal(fit.drawBar, true);
  assert.ok(Math.abs(fit.bandTop - 0.029) < 0.0005);
});

test('a desktop capture is contained, never squeezed', () => {
  const fit = fitScreen(profile({ aspect: 1080 / 1440, contentTop: 0.025, contentTopInCutout: 0.167 }), IPHONE, 'auto');
  assert.equal(fit.mode, 'contain');
  assert.equal(fit.scale, 1); // every pixel kept; the space under it is filled from its own edge
  assert.ok(fit.gutterBottom > 0.5);
  assert.equal(fit.bandTop, 0);
});

test('content to the bottom edge is contained rather than trimmed', () => {
  const fit = fitScreen(profile({ contentTop: 0.016, contentTopInCutout: 0.016, contentBottom: 1, bottomFree: 0 }), IPHONE, 'auto');
  assert.equal(fit.mode, 'contain');
});

test('the pixel frame reserves its own cutout', () => {
  const fit = fitScreen(profile({ contentTop: 0.02, contentTopInCutout: 0.02 }), PIXEL, 'auto');
  assert.ok(Math.abs(fit.bandTop - 0.043) < 0.0005);
});

test('chrome off still reserves the hardware space', () => {
  const fit = fitScreen(profile({ contentTop: 0.016, contentTopInCutout: 0.016 }), IPHONE, 'off');
  assert.ok(fit.bandTop > 0.05);
  assert.equal(fit.drawBar, false);
});
