import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alignX, alignY } from '../src/domain/rules/block-align.ts';

const box = { left: 448, right: 999, top: 100, bottom: 337 };
const page = 1080;
const pad = 81;

test('a block aligned to the page start sits at the page edge, less the margin', () => {
  assert.equal(alignX(box, page, pad, 'start'), 1080 - 81 - 551 - 448);
});

test('a block aligned to the page end sits at the far margin', () => {
  assert.equal(box.left + alignX(box, page, pad, 'end'), pad);
});

test('a block aligned to the middle is centred on the page', () => {
  const left = box.left + alignX(box, page, pad, 'middle');
  assert.equal(left, Math.round((page - (box.right - box.left)) / 2));
});

test('a block aligned to the top and bottom of the page keeps the margin', () => {
  assert.equal(box.top + alignY(box, 1920, pad, 'start'), pad);
  assert.equal(box.bottom + alignY(box, 1920, pad, 'end'), 1920 - pad);
  assert.equal(box.top + alignY(box, 1920, pad, 'middle'), Math.round((1920 - (box.bottom - box.top)) / 2));
});
