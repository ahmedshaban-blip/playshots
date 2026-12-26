import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_THEME } from '../src/domain/model/defaults.ts';
import { SIZES } from '../src/domain/model/sizes.ts';
import {
  STORE_MIN_PT,
  STORE_TILE_PT,
  headlineScaleForFloor,
  sizeSlots,
  storeIssues,
  storeReadability,
  floorFix,
} from '../src/domain/rules/store-preview.ts';

const theme = { ...DEFAULT_THEME, headlineScale: 1 };
const shot = { id: 'a', src: '', caption: 'x', accent: '', badge: '', pills: [] } as never;

test('the default headline reads at 7.2pt in the store row', () => {
  const r = storeReadability(SIZES[0], theme);
  assert.equal(r.pt, 7.2);
  assert.ok(Math.abs(r.pct - 0.064) < 0.001);
});

test('a bigger headline scale lifts the number with it', () => {
  const r = storeReadability(SIZES[0], { ...theme, headlineScale: 1.4 });
  assert.ok(r.pt > 10);
});

test('the floor scale lands on or just over 10pt', () => {
  const scale = headlineScaleForFloor(theme);
  assert.ok(scale > 1);
  const pt = storeReadability(SIZES[0], { ...theme, headlineScale: scale }).pt;
  assert.ok(pt >= STORE_MIN_PT);
  assert.ok(pt < STORE_MIN_PT + 0.3);
});

test('a set with shots but a small headline reports the headline issue', () => {
  const issues = storeIssues([shot], theme);
  assert.equal(issues.length, 1);
  assert.equal(issues[0].kind, 'headline');
  assert.deepEqual(issues[0].shotIds, ['a']);
  assert.equal(issues[0].pt, 7.2);
});

test('a readable set with shots has no issues', () => {
  assert.deepEqual(storeIssues([shot], { ...theme, headlineScale: 1.6 }), []);
});

test('no shots means the banner is the missing size', () => {
  const slots = sizeSlots([]);
  assert.deepEqual(
    slots.map((s) => [s.key, s.ok]),
    [
      ['phone', false],
      ['tab7', false],
      ['tab10', false],
      ['feature', false],
    ],
  );
  assert.deepEqual(storeIssues([], theme).map((i) => i.kind), ['feature']);
});

test('with shots every size is ready', () => {
  assert.ok(sizeSlots([shot]).every((s) => s.ok));
});

test('the tile width is the 393pt phone row', () => {
  assert.equal(STORE_TILE_PT, 113);
});

test('a headline under the floor says the exact scale that clears it', () => {
  // Tajawal ink at 69px is 86px: 86/1080*113 = 9.0pt, so the floor needs 10/9.0.
  const theme = { ...DEFAULT_THEME, headlineScale: 1, arabicFont: 'Tajawal' };
  const fix = floorFix(SIZES[0], theme, 86);
  assert.ok(fix, 'a fix is offered');
  assert.equal(fix!.pct, 112);
  assert.equal(fix!.reachable, true);
  const after = storeReadability(SIZES[0], { ...theme, headlineScale: fix!.scale }, 86 * fix!.scale);
  assert.ok(after.pt >= STORE_MIN_PT - 0.05, `clears the floor, got ${after.pt}`);
});

test('a fix that the slider cannot reach is not offered as a number', () => {
  const theme = { ...DEFAULT_THEME, headlineScale: 1 };
  const fix = floorFix(SIZES[0], theme, 40); // 40/1080*113 = 4.2pt
  assert.ok(fix);
  assert.equal(fix!.reachable, false);
});
