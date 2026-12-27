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
  assert.ok(HANDLE_TIGHT_PX < HANDLE_PX);
});
