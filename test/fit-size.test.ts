import { test } from 'node:test';
import assert from 'node:assert/strict';
import { largestFitting } from '../src/domain/rules/fit-size.ts';

// A column whose ceiling is 86: anything above it does not fit.
const ceiling = 86;
const fits = (size: number) => size <= ceiling;

test('the ceiling does not depend on what was asked for', () => {
  assert.equal(largestFitting(200, 50, fits), ceiling);
  assert.equal(largestFitting(90, 50, fits), ceiling);
});

test('a request below the ceiling is kept as it is', () => {
  assert.equal(largestFitting(70, 50, fits), 70);
});

test('a copy that will not fit even at the floor returns the floor', () => {
  assert.equal(largestFitting(200, 50, (s) => s <= 20), 50);
});
