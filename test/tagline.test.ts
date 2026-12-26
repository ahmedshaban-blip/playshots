import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TAGLINE_IMAGE_CAP,
  TAGLINE_MAX,
  buildTaglinePrompt,
  isTaglineStale,
  parseTagline,
  taglineImages,
  taglineSignature,
} from '../src/domain/rules/tagline.ts';

const shot = (id: string, caption: string) => ({ id, caption }) as never;

test('the prompt carries the whole set in order, not one screen', () => {
  const p = buildTaglinePrompt({ appName: 'Quivox Reader', headlines: ['كل أذكارك', 'بدون تشتيت'], lang: 'ar' });
  assert.ok(p.includes('Quivox Reader'));
  assert.ok(p.indexOf('1. كل أذكارك') < p.indexOf('2. بدون تشتيت'));
  assert.ok(p.includes(String(TAGLINE_MAX)));
});

test('an empty set still builds a prompt', () => {
  assert.ok(buildTaglinePrompt({ appName: '', headlines: [], lang: 'en' }).includes('no headlines yet'));
});

test('the parse takes one line and drops quotes', () => {
  assert.equal(parseTagline('"كل أذكارك في مكان واحد"\nsecond line'), 'كل أذكارك في مكان واحد');
  assert.equal(parseTagline('   \n  - Track it  \n'), 'Track it');
});

test('an over-long line is cut inside the budget', () => {
  const out = parseTagline('x'.repeat(200));
  assert.equal(out.length, TAGLINE_MAX);
  assert.ok(out.endsWith('…'));
});

test('the signature changes when a headline changes', () => {
  const a = taglineSignature('App', ['one', 'two']);
  assert.equal(a, taglineSignature('App ', ['one ', 'two']));
  assert.notEqual(a, taglineSignature('App', ['one', 'three']));
  assert.ok(isTaglineStale(a, 'App', [shot('1', 'one'), shot('2', 'other')]));
  assert.ok(!isTaglineStale(a, 'App', [shot('1', 'one'), shot('2', 'two')]));
  assert.ok(!isTaglineStale(undefined, 'App', [shot('1', 'one')]));
});

test('the image list is capped and ordered', () => {
  const srcs = Array.from({ length: 12 }, (_, i) => `img${i}`);
  const out = taglineImages(srcs);
  assert.equal(out.length, TAGLINE_IMAGE_CAP);
  assert.equal(out[0], 'img0');
});
