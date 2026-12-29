import { test } from 'node:test';
import assert from 'node:assert/strict';
import { duplicatePlace } from '../src/domain/rules/duplicate-place.ts';

const page = { w: 1080, h: 1920 };
const pad = 81;
const headline = { left: 510, top: 69, right: 1061, bottom: 334 };

test('a wide block is copied below itself, clear of its own height', () => {
  const at = duplicatePlace(headline, page, pad);
  assert.equal(at.y, 69 + 265 + 24);
  // and it is pulled back inside the page's margin, which the copy's own width allows
  assert.equal(at.x, 1080 - 81 - 551);
});

test('a block with no room below is copied beside itself', () => {
  const low = { left: 200, top: 1700, right: 500, bottom: 1800 };
  const at = duplicatePlace(low, page, pad);
  assert.equal(at.x, 500 + 24);
  assert.equal(at.y, 1700);
});

test('a copy never leaves the page margin', () => {
  const edge = { left: 700, top: 1700, right: 999, bottom: 1830 };
  const at = duplicatePlace(edge, page, pad);
  assert.ok(at.x >= pad && at.x <= page.w - pad - 299);
  assert.ok(at.y >= pad && at.y <= page.h - pad - 130);
});

test('a block the size of the page still gets a copy inside it', () => {
  const huge = { left: 81, top: 81, right: 999, bottom: 1839 };
  const at = duplicatePlace(huge, page, pad);
  assert.ok(at.x >= pad && at.x <= 999 && at.y >= pad && at.y <= 1839);
});
