import test from 'node:test';
import assert from 'node:assert/strict';
import { captionLines, isArabic } from '../src/domain/rules/caption.ts';

test('accent field splits the caption around the matched words', () => {
  const [line] = captionLines('كل أخبارك في مكان واحد', 'مكان واحد');
  assert.deepEqual(
    line.segments.map((s) => [s.text, s.accent]),
    [
      ['كل أخبارك في ', false],
      ['مكان واحد', true],
    ],
  );
});

test('asterisks mark accent words and pipes break lines', () => {
  const lines = captionLines('اقرأ *بسرعة* | بدون تشتيت', '');
  assert.equal(lines.length, 2);
  assert.equal(lines[0].segments[1].accent, true);
  assert.equal(lines[0].segments[1].text, 'بسرعة');
});

test('a caption without a match stays plain', () => {
  const [line] = captionLines('Save for later', 'later');
  assert.equal(line.segments.at(-1)?.accent, true);
});

test('arabic detection drives direction', () => {
  assert.equal(isArabic('كل أخبارك'), true);
  assert.equal(isArabic('Read faster'), false);
});
