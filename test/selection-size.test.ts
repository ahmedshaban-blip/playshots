import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FRAME_PX, HANDLE_PX, HANDLE_TIGHT_PX, PILL_H_PX, PILL_W_PX, TIGHT_ZOOM, handleSize, pillVisible } from '../src/domain/rules/selection-size.ts';

test('the frame is one hairline at every zoom', () => {
  assert.equal(FRAME_PX, 1);
});

test('the handles keep their size on screen instead of following the zoom', () => {
  assert.equal(handleSize(3), HANDLE_PX);
  assert.equal(handleSize(1), HANDLE_PX);
  assert.equal(handleSize(TIGHT_ZOOM), HANDLE_PX);
  assert.equal(handleSize(TIGHT_ZOOM - 0.001), HANDLE_TIGHT_PX);
  assert.equal(handleSize(0.35), HANDLE_TIGHT_PX);
});

test('the width handle is there at every zoom', () => {
  // it used to vanish below 60%, and the corner marks left behind are decoration:
  // dragging them did nothing, which read as a dead resize handle
  assert.equal(pillVisible(1), true);
  assert.equal(pillVisible(TIGHT_ZOOM), true);
  assert.equal(pillVisible(0.35), true);
  assert.equal(pillVisible(0.143), true);
});

test('the pill stays thin next to the marks', () => {
  assert.ok(PILL_W_PX <= 4);
  assert.ok(PILL_H_PX <= 24);
  // the corner mark is one size at every zoom: 14px, measured off Canva's dot and
  // kept there when the design is small, so it never becomes a blob or a speck
  assert.equal(HANDLE_TIGHT_PX, HANDLE_PX);
});

test('a corner mark shrinks to fit the box it marks', async () => {
  const { markSize, handleSize } = await import('../src/domain/rules/selection-size.ts');
  // the headline: plenty of room, the full mark
  assert.equal(markSize(1, 300, 120), handleSize(1));
  // one line of lockup type: the mark fits inside the line, never a blob
  const mark = markSize(1, 60, 9);
  assert.ok(mark < 9, `mark ${mark} must be smaller than the box`);
  assert.ok(mark >= 3);
  assert.equal(markSize(0.3, 20, 3), 3);
});

test('a corner mark sits outside the frame, not on its corner', async () => {
  const { markBox } = await import('../src/domain/rules/selection-size.ts');
  const mark = 8;
  // top-left: the mark is entirely above and left of the corner, with the gap
  assert.deepEqual(markBox({ x: 100, y: 50, sx: -1, sy: -1 }, mark), { left: 100 - 8 - 2, top: 50 - 8 - 2 });
  // bottom-right: entirely below and right
  assert.deepEqual(markBox({ x: 100, y: 50, sx: 1, sy: 1 }, mark), { left: 102, top: 52 });
  // and it never overlaps the frame's corner
  const at = markBox({ x: 0, y: 0, sx: 1, sy: -1 }, mark);
  assert.ok(at.left >= 0 && at.top + mark <= 0);
});

test('the column handle sits outside the edge it grows', async () => {
  const { pillLeft } = await import('../src/domain/rules/selection-size.ts');
  // right edge: entirely to the right of the frame, with the same 2px gap
  assert.equal(pillLeft('right', 200, 4), 202);
  // left edge: entirely to the left
  assert.equal(pillLeft('left', 100, 4), 94);
});
