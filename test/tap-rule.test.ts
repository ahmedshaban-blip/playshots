import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDoubleTap } from '../src/domain/rules/tap-rule.ts';

const WINDOW = 320;
const SLOP = 12;
const tap = (at: number, x = 100, y = 100) => ({ at, x, y });

test('one tap on its own is not a double tap, however long the block has been selected', () => {
  assert.equal(isDoubleTap(null, tap(5000), WINDOW, SLOP), false);
});

test('a second tap soon after, in the same place, opens the text', () => {
  assert.equal(isDoubleTap(tap(1000), tap(1120), WINDOW, SLOP), true);
});

test('a second tap too late is a new tap, not a double tap', () => {
  assert.equal(isDoubleTap(tap(1000), tap(1400), WINDOW, SLOP), false);
});

test('a second tap too far away is a new tap', () => {
  assert.equal(isDoubleTap(tap(1000, 100, 100), tap(1120, 100 + SLOP + 1, 100), WINDOW, SLOP), false);
});

test('a tap exactly on the window and the slop still counts', () => {
  assert.equal(isDoubleTap(tap(1000, 100, 100), tap(1000 + WINDOW, 100 + SLOP, 100), WINDOW, SLOP), true);
});

import { canDrag } from '../src/domain/rules/tap-rule.ts';

test('the copy and the blocks the user added are draggable, the lockup is not', () => {
  assert.equal(canDrag('headline'), true);
  assert.equal(canDrag('free:abc123'), true);
  assert.equal(canDrag('appName'), false);
  assert.equal(canDrag('tagline'), false);
});
