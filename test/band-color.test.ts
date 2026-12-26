import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bandColor } from '../src/render/canvas/band-color.ts';

type Rgb = [number, number, number];

/** A w x h buffer painted with a background, then a rectangle on top. */
function frame(w: number, h: number, bg: Rgb, rect?: { x: number; y: number; w: number; h: number; rgb: Rgb; alpha?: number }) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const inside = rect && x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
      const rgb = inside ? rect!.rgb : bg;
      data[i] = rgb[0];
      data[i + 1] = rgb[1];
      data[i + 2] = rgb[2];
      data[i + 3] = inside ? (rect!.alpha ?? 255) : 255;
    }
  }
  return { data, w, h };
}

const PAGE: Rgb = [12, 12, 16];
const GREEN: Rgb = [16, 200, 140];

test('a button sitting at the bottom does not decide the band colour', () => {
  // his dark article capture: page background, with a wide but inset button on the last rows
  const f = frame(200, 400, PAGE, { x: 20, y: 360, w: 160, h: 40, rgb: GREEN });
  assert.equal(bandColor(f.data, f.w, f.h), '#0c0c10');
});

test('an edge-to-edge bar at the bottom does decide it: that is app chrome', () => {
  const f = frame(200, 400, PAGE, { x: 0, y: 360, w: 200, h: 40, rgb: GREEN });
  assert.equal(bandColor(f.data, f.w, f.h), '#10c88c');
});

test('transparent bottom rows fall back to the page background, never to black', () => {
  const f = frame(200, 400, PAGE, { x: 0, y: 396, w: 200, h: 4, rgb: GREEN, alpha: 0 });
  assert.equal(bandColor(f.data, f.w, f.h), '#0c0c10');
});

test('a light page keeps its own light background', () => {
  const f = frame(200, 400, [242, 239, 233], { x: 20, y: 360, w: 160, h: 40, rgb: GREEN });
  assert.equal(bandColor(f.data, f.w, f.h), '#f0ece8');
});

test('an empty buffer still returns a colour instead of throwing', () => {
  assert.equal(bandColor(new Uint8ClampedArray(0), 0, 0), '#04060a');
});
