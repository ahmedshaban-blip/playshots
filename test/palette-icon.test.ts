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
  assert.ok(h >= 160 && h <= 200, `hue ${h} left the teal-green range`);
});

test('the primary is the gradient tone, not the dark field behind it', () => {
  const p = paletteFromPixels(icon);
  const [, , l] = hslOf(p.primary);
  assert.ok(l >= 22, `lightness ${l}% is the dark field, not the gradient`);
  assert.ok(l <= 55);
  // the dark field survives as the deep tone, and is darker than the primary
  assert.ok(p.deep, 'no deep tone');
  const [, , ld] = hslOf(p.deep!);
  assert.ok(ld < l);
});

test('the second colour family survives as the accent', () => {
  const p = paletteFromPixels(icon);
  assert.ok(p.accent, 'no accent');
  const [hp] = hslOf(p.primary);
  const [ha] = hslOf(p.accent!);
  assert.ok(Math.abs(hp - ha) > 4, `accent hue ${ha} is the same family as ${hp}`);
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
