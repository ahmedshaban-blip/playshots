import test from 'node:test';
import assert from 'node:assert/strict';
import { paletteFromPixels, toHex } from '../src/render/palette.ts';

function pixels(colors: [number, number, number, number][]): Uint8ClampedArray {
  const out = new Uint8ClampedArray(colors.length * 4);
  colors.forEach(([r, g, b, a], i) => {
    out[i * 4] = r;
    out[i * 4 + 1] = g;
    out[i * 4 + 2] = b;
    out[i * 4 + 3] = a;
  });
  return out;
}

function hslOf(color: string): [number, number, number] {
  const m = color.match(/hsl\((-?\d+(?:\.\d+)?) (\d+(?:\.\d+)?)% (\d+(?:\.\d+)?)%\)/);
  assert.ok(m, `not an hsl colour: ${color}`);
  return [Number(m![1]), Number(m![2]), Number(m![3])];
}

// his icon: deep teal, a greener half, and a white glyph
const icon = pixels([
  ...Array.from({ length: 190 }, () => [14, 71, 84, 255] as [number, number, number, number]),
  ...Array.from({ length: 70 }, () => [17, 104, 102, 255] as [number, number, number, number]),
  ...Array.from({ length: 40 }, () => [242, 251, 248, 255] as [number, number, number, number]),
]);

test('the primary keeps the icon hue, not a neighbouring one', () => {
  const [h] = hslOf(paletteFromPixels(icon).primary);
  assert.ok(h >= 180 && h <= 200, `hue ${h} left the teal range`);
});

test('the primary keeps the icon lightness instead of brightening it', () => {
  const [, , l] = hslOf(paletteFromPixels(icon).primary);
  assert.ok(l <= 28, `lightness ${l}% is brighter than the icon's own 19%`);
  assert.ok(l >= 16);
});

test('the second colour family survives as the accent', () => {
  const accent = paletteFromPixels(icon).accent;
  assert.ok(accent, 'no accent');
  const [h] = hslOf(accent!);
  assert.ok(h >= 165 && h <= 185, `accent hue ${h} is not the icon's green half`);
});

test('the pastel is a light tint of the same hue', () => {
  const p = paletteFromPixels(icon);
  const [hp, , lp] = hslOf(p.pastel);
  const [h1] = hslOf(p.primary);
  assert.ok(Math.abs(hp - h1) < 6);
  assert.ok(lp > 85);
});

test('a flat image falls back instead of inventing a colour', () => {
  const grey = pixels(Array.from({ length: 100 }, () => [128, 128, 128, 255] as [number, number, number, number]));
  const p = paletteFromPixels(grey);
  assert.ok(p.primary.startsWith('hsl'));
  assert.ok(p.pastel.startsWith('hsl'));
});

test('hex is what the swatch shows', () => {
  assert.equal(toHex('#0e4754'), '#0e4754');
  assert.equal(toHex('hsl(192 67% 19%)').length, 7);
});
