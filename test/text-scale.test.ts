import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCALE_MAX, SCALE_MIN, scaleForTarget, stepped } from '../src/domain/rules/text-scale.ts';

test('a press moves the drawn size by a step the eye can see', () => {
  assert.equal(stepped(79, 1), 87);
  assert.equal(stepped(79, -1), 71);
});

test('a request that had drifted above the ceiling lands on the drawn size', () => {
  // scale 1.24 drew 98 requested px but the column capped the glyphs at 86:
  // one step down must ask for 77, not for a smaller fraction of 98.
  assert.equal(scaleForTarget(1.24, 98, 77), 0.974);
});

test('the request stays inside the scale range', () => {
  assert.equal(scaleForTarget(1.5, 100, 400), SCALE_MAX);
  assert.equal(scaleForTarget(0.7, 100, 10), SCALE_MIN);
});
