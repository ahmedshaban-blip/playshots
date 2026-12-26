import test from 'node:test';
import assert from 'node:assert/strict';
import { geometry } from '../src/domain/rules/layout.ts';
import { SIZES } from '../src/domain/model/sizes.ts';
import { DEFAULT_THEME } from '../src/domain/model/defaults.ts';
import type { Shot } from '../src/domain/model/types.ts';

function shot(over: Partial<Shot> = {}): Shot {
  return {
    id: 's1',
    src: 'shot.png',
    caption: 'كل أخبارك في مكان واحد',
    accent: '',
    badge: 'أسرع من التطبيقات',
    pills: ['كل المصادر في قائمة واحدة', 'وضع قراءة بدون تشتيت'],
    pillIcons: ['link', 'eye'],
    tilt: 0,
    phoneScale: 1,
    offsetX: 0,
    offsetY: 0,
    bg: null,
    bgStatus: 'idle',
    ...over,
  } as Shot;
}

const FEATURE = SIZES.find((s) => s.landscape)!;
const PORTRAIT = SIZES.filter((s) => !s.landscape);

test('a landscape canvas puts the phone beside the copy, never over it', () => {
  for (const rtl of [true, false]) {
    const geo = geometry(FEATURE, shot(), DEFAULT_THEME, rtl);
    const copy = geo.copy!;
    assert.ok(copy, 'landscape carries a fixed copy column');
    const phoneRight = geo.phone.cx + geo.phone.w / 2;
    const phoneLeft = geo.phone.cx - geo.phone.w / 2;
    if (rtl) {
      assert.ok(phoneRight < copy.left, `phone ends ${phoneRight}, copy starts ${copy.left}`);
    } else {
      assert.ok(phoneLeft > copy.left + copy.width, `phone starts ${phoneLeft}, copy ends ${copy.left + copy.width}`);
    }
  }
});

test('the copy column on a banner clears the lockup and reaches the canvas floor', () => {
  const geo = geometry(FEATURE, shot(), DEFAULT_THEME, true);
  const copy = geo.copy!;
  // the lockup sits inside the column, and finishes above the headline starts
  assert.ok(geo.brand.left >= copy.left - geo.brand.side);
  assert.ok(geo.brand.top + geo.brand.side < copy.top, 'the tile ends above the headline');
  // the floor is the canvas, not the phone's top edge - that was the collapse
  assert.ok(copy.bottom > geo.phone.cy, `floor ${copy.bottom} must be below the phone centre ${geo.phone.cy}`);
  assert.ok(copy.bottom <= geo.h, 'and inside the canvas');
  // two runs at the base size plus the badge have to fit, or the headline is cut
  const base = Math.round(geo.w * 0.062);
  const need = base * 1.12 * 2 + base * 0.76;
  assert.ok(copy.bottom - copy.top >= need, `room ${copy.bottom - copy.top} for ${Math.round(need)}`);
});

test('a banner leaves no room for the pill stack, so it is not drawn', () => {
  assert.equal(geometry(FEATURE, shot(), DEFAULT_THEME, true).pills, null);
});

test('the portrait presets keep the band they were designed with', () => {
  for (const size of PORTRAIT) {
    const geo = geometry(size, shot(), DEFAULT_THEME, true);
    assert.equal(geo.copy, null, `${size.key} measures the copy against the lockup`);
    assert.equal(geo.brand.rtl, false, `${size.key} keeps the lockup on the left`);
    assert.equal(geo.brand.left, geo.padX);
    assert.equal(geo.brand.scale, 1);
    assert.ok(geo.pills, `${size.key} keeps the pill stack`);
    assert.equal(geo.pills!.top, Math.round(size.h * 0.47));
    assert.equal(geo.phone.cx, Math.round(size.w * 0.5));
  }
});

test('the phone stays inside every canvas, so the podium is never cut off', () => {
  for (const size of SIZES) {
    const geo = geometry(size, shot(), DEFAULT_THEME, true);
    assert.ok(geo.phone.cy - geo.phone.h / 2 >= 0, `${size.key} top ${geo.phone.cy - geo.phone.h / 2}`);
    assert.ok(geo.phone.cy + geo.phone.h / 2 <= size.h, `${size.key} bottom ${geo.phone.cy + geo.phone.h / 2}`);
    assert.ok(geo.phone.cx - geo.phone.w / 2 >= 0, `${size.key} left`);
    assert.ok(geo.phone.cx + geo.phone.w / 2 <= size.w, `${size.key} right`);
  }
});
