import test from 'node:test';
import assert from 'node:assert/strict';
import { chromeInk } from '../src/domain/rules/screen-fit.ts';
import { luminanceOf as luminance } from '../src/render/palette.ts';

test('the status bar is dark ink on a light capture', () => {
  assert.equal(chromeInk(0.92), '#0b1220', 'white ink on a white app would be invisible');
  assert.ok(luminance(chromeInk(0.92)) < 0.2);
});

test('the status bar stays white on a dark capture', () => {
  assert.equal(chromeInk(0.12), '#ffffff');
  assert.ok(luminance(chromeInk(0.12)) > 0.8);
});

test('either side of the threshold the ink is readable, never the same as the band', () => {
  for (const luma of [0, 0.3, 0.54, 0.56, 0.8, 1]) {
    const ink = luminance(chromeInk(luma));
    assert.ok(Math.abs(ink - luma) > 0.3, `ink ${ink} on band ${luma} has no contrast`);
  }
});
