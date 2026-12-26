import test from 'node:test';
import assert from 'node:assert/strict';
import { quadShift } from '../src/render/canvas/quad-shift.ts';
import type { Quad } from '../src/render/canvas/homography.ts';

const rect = (cx: number, cy: number, w = 583, h = 1263): Quad => [
  { x: cx - w / 2, y: cy - h / 2 },
  { x: cx + w / 2, y: cy - h / 2 },
  { x: cx + w / 2, y: cy + h / 2 },
  { x: cx - w / 2, y: cy + h / 2 },
];

test('a whole-pixel move of the same shape is a reusable shift', () => {
  assert.deepEqual(quadShift(rect(540, 1020), rect(553, 1031)), { dx: 13, dy: 11 });
  assert.deepEqual(quadShift(rect(540, 1020), rect(540, 1020)), { dx: 0, dy: 0 });
});

test('a fractional move is not reusable: it samples different texels', () => {
  assert.equal(quadShift(rect(540, 1020), rect(540.5, 1020)), null);
});

test('a change of shape is not reusable', () => {
  assert.equal(quadShift(rect(540, 1020), rect(553, 1020, 600, 1263)), null);
  const tilted: Quad = rect(540, 1020).map((p) => ({ x: p.x, y: p.y })) as Quad;
  tilted[1] = { x: tilted[1].x - 20, y: tilted[1].y };
  assert.equal(quadShift(rect(540, 1020), tilted), null);
});

test('one corner moved on its own is not a shift', () => {
  const moved: Quad = rect(540, 1020).map((p) => ({ ...p })) as Quad;
  moved[2] = { x: moved[2].x + 5, y: moved[2].y };
  assert.equal(quadShift(rect(540, 1020), moved), null);
});
