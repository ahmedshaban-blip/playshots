import test from 'node:test';
import assert from 'node:assert/strict';
import { glassGeometry, MAX_GAP } from '../src/domain/rules/screen-gap.ts';
import { DEVICE_FRAMES } from '../src/render/canvas/frames.ts';

const W = 583;
const H = Math.round(W * 2.086);
const FRAME = DEVICE_FRAMES[0];
const INSETS = [0, 0.0025, 0.005, 0.01, 0.02, 0.03, 0.04];

test('the capture is inset from the bezel by the same distance on every side', () => {
  for (const inset of INSETS) {
    const { glass, inner, gap } = glassGeometry(W, H, FRAME.inset, FRAME.radius, inset);
    assert.ok(Math.abs(inner.x - glass.x - gap) < 1e-9, `left at ${inset}`);
    assert.ok(Math.abs(glass.x + glass.w - (inner.x + inner.w) - gap) < 1e-9, `right at ${inset}`);
    assert.ok(Math.abs(inner.y - glass.y - gap) < 1e-9, `top at ${inset}`);
    assert.ok(Math.abs(glass.y + glass.h - (inner.y + inner.h) - gap) < 1e-9, `bottom at ${inset}`);
  }
});

test('the clip radius shrinks with the gap, so the two corner arcs stay concentric', () => {
  for (const inset of INSETS) {
    const { glass, inner, gap } = glassGeometry(W, H, FRAME.inset, FRAME.radius, inset);
    assert.ok(Math.abs(glass.r - inner.r - gap) < 1e-9, `radius offset at ${inset}`);
    // concentric means the corner centres coincide, which is what keeps the gap
    // the same width through the corner as along the sides
    const glassCentre = { x: glass.x + glass.r, y: glass.y + glass.r };
    const innerCentre = { x: inner.x + inner.r, y: inner.y + inner.r };
    assert.ok(Math.abs(glassCentre.x - innerCentre.x) < 1e-9);
    assert.ok(Math.abs(glassCentre.y - innerCentre.y) < 1e-9);
  }
});

test('zero inset puts the capture edge exactly on the glass edge', () => {
  const { glass, inner, gap } = glassGeometry(W, H, FRAME.inset, FRAME.radius, 0);
  assert.equal(gap, 0);
  assert.deepEqual(inner, glass);
});

test('the gap is capped and never inverts the inner rect', () => {
  const { inner, gap } = glassGeometry(W, H, FRAME.inset, FRAME.radius, 5);
  assert.ok(gap <= (W - W * FRAME.inset * 2) * MAX_GAP + 1e-9);
  assert.ok(inner.w > 0 && inner.h > 0);
});

test('every declared frame keeps the gap on all four sides', () => {
  for (const frame of DEVICE_FRAMES) {
    const h = Math.round(W * frame.aspect);
    const { glass, inner, gap } = glassGeometry(W, h, frame.inset, frame.radius, 0.04);
    const sides = [
      inner.x - glass.x,
      glass.x + glass.w - (inner.x + inner.w),
      inner.y - glass.y,
      glass.y + glass.h - (inner.y + inner.h),
    ];
    for (const side of sides) assert.ok(Math.abs(side - gap) < 1e-9, frame.id);
    assert.ok(gap > W * 0.01, `${frame.id} gap ${gap}`);
  }
});
