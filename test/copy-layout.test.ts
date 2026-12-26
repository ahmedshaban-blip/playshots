import test from 'node:test';
import assert from 'node:assert/strict';
import { copyColumns, ellipsize, sizeToFit, BRAND_SHARE } from '../src/domain/rules/copy-layout.ts';

const W = 1080;
const PAD = 81;
const GUTTER = 30;

test('the lockup and the copy keep separate columns with a gutter between them', () => {
  for (const width of [1080, 1200, 1600, 1024]) {
    const pad = Math.round(width * 0.075);
    const { brand, headline } = copyColumns(width, pad, GUTTER);
    assert.ok(brand.left + brand.width + GUTTER <= headline.left + 1e-9);
    assert.equal(brand.left, pad);
    assert.ok(brand.width <= width * BRAND_SHARE + 1);
  }
});

test('the copy column ends on the canvas padding, never past it', () => {
  const { headline } = copyColumns(W, PAD, GUTTER);
  assert.ok(Math.abs(headline.left + headline.width - (W - PAD)) < 1e-9);
});

test('sizeToFit never returns a size that measures wider than the column', () => {
  // a fixed 0.5em per character: 40 characters at 79px is far wider than 600px
  const measure = (size: number) => 40 * 0.5 * size;
  const size = sizeToFit(79, 600, 20, measure);
  assert.ok(size >= 20);
  assert.ok(measure(size) <= 600, `${measure(size)} > 600`);
});

test('sizeToFit leaves a size that already fits alone', () => {
  assert.equal(sizeToFit(79, 600, 40, () => 300), 79);
});

test('sizeToFit falls back to the floor when even the floor overflows', () => {
  assert.equal(sizeToFit(79, 100, 40, () => 1000), 40);
});

test('ellipsize only cuts when the text is too wide, and says so', () => {
  const measure = (text: string) => text.length * 10;
  assert.equal(ellipsize('short', 100, measure), 'short');
  const cut = ellipsize('a much longer caption than fits', 100, measure);
  assert.ok(cut.endsWith('…'));
  assert.ok(measure(cut) <= 100, `${measure(cut)} > 100`);
});
