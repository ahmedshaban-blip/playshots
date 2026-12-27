import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EDIT_GLYPH_PX, editView } from '../src/domain/rules/edit-view.ts';
import { MAX_ZOOM, MIN_ZOOM } from '../src/domain/rules/zoom.ts';

const size = { key: 'phone', label: 'Phone', w: 1080, h: 1920 } as const;
const box = { left: 520, top: 100, right: 1000, bottom: 260 };

const fit = Math.min((412 - 56) / size.w, (381 - 56) / size.h);

test('editing zooms the copy up to a size a caret can live in', () => {
  const view = editView({ size, box, glyph: 79, cw: 412, ch: 381 });
  const glyph = 79 * fit * view.zoom;
  assert.ok(glyph >= EDIT_GLYPH_PX - 0.5, `glyph ${glyph} should reach ${EDIT_GLYPH_PX}`);
});

test('the zoom stays inside the canvas limits', () => {
  for (const glyph of [8, 40, 120, 400]) {
    const view = editView({ size, box, glyph, cw: 412, ch: 381 });
    assert.ok(view.zoom <= MAX_ZOOM + 1e-9);
    assert.ok(view.zoom >= MIN_ZOOM - 1e-9);
  }
});

test('the copy is brought to the middle of the stage, and stays fully on it', () => {
  const view = editView({ size, box, glyph: 79, cw: 412, ch: 381 });
  const scale = fit * view.zoom;
  const left = view.panX + (412 - size.w * scale) / 2 + box.left * scale;
  const right = view.panX + (412 - size.w * scale) / 2 + box.right * scale;
  const top = view.panY + (381 - size.h * scale) / 2 + box.top * scale;
  const bottom = view.panY + (381 - size.h * scale) / 2 + box.bottom * scale;
  // the design may not be wide enough to centre the copy exactly: clampPan keeps
  // the canvas on screen, so the copy lands as close to the middle as it can
  const mid = (left + right) / 2;
  assert.ok(mid > 412 * 0.35 && mid < 412 * 0.8, `copy centre ${mid}`);
  assert.ok(left >= 0 && right <= 412, `copy spans ${left}..${right}`);
  assert.ok(top >= 0 && bottom <= 381, `copy spans ${top}..${bottom}`);
});

test('a box taller than the stage never pushes the zoom past what fits', () => {
  const tall = { left: 520, top: 100, right: 1000, bottom: 1400 };
  const view = editView({ size, box: tall, glyph: 79, cw: 412, ch: 381 });
  const drawn = (tall.bottom - tall.top) * fit * view.zoom;
  assert.ok(drawn <= 381 - 100, `drawn height ${drawn} should leave room for the dock`);
});
