import test from 'node:test';
import assert from 'node:assert/strict';
import { contrastRatio, INK_DARK, readableInk } from '../src/render/palette.ts';

test('dark ink on the studio zone passes AA for large text', () => {
  const zone = '#ffffff';
  assert.ok(contrastRatio(INK_DARK, zone) >= 4.5, `ratio ${contrastRatio(INK_DARK, zone)}`);
});

test('a light preset pastel still gets dark ink', () => {
  for (const pastel of ['#d9f2ec', '#fde68a', '#fbcfe8', '#ffd8a8', '#e9d5ff']) {
    assert.equal(readableInk(pastel), INK_DARK, pastel);
    assert.ok(contrastRatio(readableInk(pastel), pastel) >= 4.5);
  }
});

test('a dark zone gets light ink', () => {
  assert.equal(readableInk('#07171d'), '#f8fafc');
});
