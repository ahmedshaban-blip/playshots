import test from 'node:test';
import assert from 'node:assert/strict';
import { boxToStage, inside, pointToDesign, stageTransform } from '../src/domain/rules/stage-transform.ts';

const size = { key: 'phone', label: 'Phone', w: 1080, h: 1920 } as const;
const base = { cw: 800, ch: 900, size, zoom: 1, panX: 0, panY: 0 };

test('the design is centred and fits inside the padding', () => {
  const t = stageTransform(base);
  // the stage keeps 12px around the design, not 28: the design is the thing the
  // user came for and the old padding spent two points of display scale on nothing
  assert.ok(Math.abs(t.scale - (900 - 24) / 1920) < 1e-9);
  assert.ok(Math.abs(t.left - (800 - 1080 * t.scale) / 2) < 1e-6);
  assert.ok(Math.abs(t.top - 12) < 1e-6);
});

test('zoom scales around the same centre', () => {
  const one = stageTransform(base);
  const two = stageTransform({ ...base, zoom: 2 });
  assert.ok(Math.abs(two.scale - one.scale * 2) < 1e-9);
  assert.ok(Math.abs(two.left + 1080 * two.scale / 2 - 400) < 1e-6);
});

test('a design box maps to the stage and back', () => {
  const t = stageTransform(base);
  const box = { left: 100, top: 200, right: 500, bottom: 300 };
  const s = boxToStage(box, t);
  const p = pointToDesign(s.left, s.top, t);
  assert.ok(Math.abs(p.x - 100) < 1e-6);
  assert.ok(Math.abs(p.y - 200) < 1e-6);
});

test('inside tells a hit from a miss', () => {
  const box = { left: 0, top: 0, right: 10, bottom: 10 };
  assert.ok(inside(box, 5, 5));
  assert.ok(!inside(box, 11, 5));
  assert.ok(!inside(box, 5, -1));
});
