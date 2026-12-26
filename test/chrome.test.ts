import test from 'node:test';
import assert from 'node:assert/strict';
import { fitScreen } from '../src/domain/rules/screen-fit.ts';
import type { CaptureProfile } from '../src/render/canvas/capture-profile.ts';

const FRAME = { screenAspect: 2.17, cutoutBottom: 0.058, homeBottom: 0.0195 };
const withBar = { aspect: 2.0, contentTop: 0.014, contentTopInCutout: 0.085, contentBottom: 0.98, bottomFree: 0.02, ownBar: true, photographic: false } as CaptureProfile;
const noBar = { aspect: 2.0, contentTop: 0.0, contentTopInCutout: 0.0, contentBottom: 0.98, bottomFree: 0.02, ownBar: false, photographic: false } as CaptureProfile;

test('on always draws a bar and reserves the band it occupies', () => {
  for (const p of [withBar, noBar]) {
    const fit = fitScreen(p, FRAME, 'on');
    assert.equal(fit.drawBar, true);
    assert.ok(fit.bandTop >= 0.034, 'the band is at least as tall as the bar');
  }
});

test('on replaces a capture\u2019s own bar instead of drawing a second one', () => {
  const fit = fitScreen(withBar, FRAME, 'on');
  assert.ok(fit.cropTop > 0, 'the capture\u2019s own bar rows are dropped');
  assert.ok(fit.bandTop >= fit.cropTop, 'the band covers exactly what was dropped');
});

test('off draws no bar and keeps the capture as uploaded', () => {
  for (const p of [withBar, noBar]) {
    const fit = fitScreen(p, FRAME, 'off');
    assert.equal(fit.drawBar, false);
    assert.equal(fit.cropTop, 0);
  }
});

test('auto defers to the capture: no bar over one that has its own', () => {
  const fit = fitScreen(withBar, FRAME, 'auto');
  assert.equal(fit.drawBar, false);
  assert.equal(fit.cropTop, 0);
});

test('auto draws a bar when the capture starts with content', () => {
  const fit = fitScreen(noBar, FRAME, 'auto');
  assert.equal(fit.drawBar, true);
});

test('the three states are distinct on a capture without its own bar', () => {
  const on = fitScreen(noBar, FRAME, 'on');
  const off = fitScreen(noBar, FRAME, 'off');
  const auto = fitScreen(noBar, FRAME, 'auto');
  assert.equal(on.drawBar, true);
  assert.equal(off.drawBar, false);
  assert.equal(auto.drawBar, true);
  assert.ok(on.bandTop >= off.bandTop, 'on never reserves less than off');
});

test('on and off differ even when the capture carries its own bar', () => {
  const on = fitScreen(withBar, FRAME, 'on');
  const off = fitScreen(withBar, FRAME, 'off');
  assert.equal(on.drawBar, true);
  assert.equal(off.drawBar, false);
  assert.ok(on.bandTop > off.bandTop, 'on must not collapse into off on a real screenshot');
  assert.ok(on.cropTop > 0, 'and the capture’s own bar is replaced, not doubled');
});
