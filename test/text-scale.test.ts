import { test } from 'node:test';
import assert from 'node:assert/strict';
import { atLimit, SCALE_MAX, SCALE_MIN, stepScale } from '../src/domain/rules/text-scale.ts';

test('a press moves the size by a step the eye can see', () => {
  assert.equal(stepScale(1, 1), 1.1);
  assert.equal(stepScale(1, -1), 0.9);
});

test('the size stops at the ends instead of running away', () => {
  assert.equal(stepScale(SCALE_MAX, 1), SCALE_MAX);
  assert.equal(stepScale(SCALE_MIN, -1), SCALE_MIN);
});

test('a press at an end is reported as one that does nothing', () => {
  assert.equal(atLimit(SCALE_MAX, 1), true);
  assert.equal(atLimit(SCALE_MIN, -1), true);
  assert.equal(atLimit(1, 1), false);
});
