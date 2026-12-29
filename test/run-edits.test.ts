import test from 'node:test';
import assert from 'node:assert/strict';
import { applyToRange, mergeRuns, retextRuns, runAt } from '../src/domain/rules/run-edits.ts';

const two = [
  { text: 'كل أخبارك ', tone: 'ink' },
  { text: 'في مكان واحد', tone: 'accent' },
];

test('a style lands on the selected characters and nowhere else', () => {
  const out = applyToRange(two, 12, 19, { tone: '#ff0000' });
  assert.equal(out.map((r) => r.text).join(''), 'كل أخبارك في مكان واحد');
  assert.deepEqual(out.map((r) => r.tone), ['ink', 'accent', '#ff0000', 'accent']);
});

test('the selection splits a piece at both of its edges', () => {
  const out = applyToRange(two, 4, 8, { weight: 900 });
  assert.equal(out.map((r) => r.text).join(''), 'كل أخبارك في مكان واحد');
  assert.deepEqual(out.map((r) => [r.text, r.weight ?? null]), [
    ['كل أ', null],
    ['خبار', 900],
    ['ك ', null],
    ['في مكان واحد', null],
  ]);
});

test('an empty or out of range selection changes nothing', () => {
  assert.equal(applyToRange(two, 5, 5, { tone: '#fff' }), two);
  assert.equal(applyToRange(two, 90, 99, { tone: '#fff' }), two);
});

test('neighbours with the same style become one piece again', () => {
  const out = applyToRange(two, 12, 19, { tone: 'accent' });
  assert.equal(out.length, 2);
  assert.deepEqual(out.map((r) => r.text), ['كل أخبارك ', 'في مكان واحد']);
  assert.deepEqual(out.map((r) => r.tone), ['ink', 'accent']);
});

test('a piece is found by character index', () => {
  assert.equal(runAt(two, 0)?.tone, 'ink');
  assert.equal(runAt(two, 10)?.tone, 'accent');
  assert.equal(runAt(two, 500)?.tone, 'accent');
});

test('a typed character takes the style it was typed into', () => {
  // typing at the end of the accent piece keeps the accent
  const typed = retextRuns(two, 'كل أخبارك في مكان واحد!');
  assert.deepEqual(typed.map((r) => [r.text, r.tone]), [['كل أخبارك ', 'ink'], ['في مكان واحد!', 'accent']]);
  // typing inside the plain piece stays plain
  const middle = retextRuns(two, 'كل أخبارك جدا في مكان واحد');
  assert.deepEqual(middle.map((r) => [r.text, r.tone]), [['كل أخبارك جدا ', 'ink'], ['في مكان واحد', 'accent']]);
});

test('deleting characters keeps the styles of what is left', () => {
  const out = retextRuns(two, 'كل أخبارك في مكان ');
  assert.deepEqual(out.map((r) => [r.text, r.tone]), [['كل أخبارك ', 'ink'], ['في مكان ', 'accent']]);
});

test('an empty block takes plain text, and text from nothing starts plain', () => {
  assert.deepEqual(retextRuns([], 'مرحبا'), [{ text: 'مرحبا', tone: 'ink' }]);
  assert.deepEqual(retextRuns([], ''), []);
  assert.deepEqual(mergeRuns([{ text: '' }]), []);
});

test('a selection grows out to the words it touches', async () => {
  const { wordRange } = await import('../src/domain/rules/run-edits.ts');
  const text = 'كل أخبارك في مكان واحد';
  // a caret inside a word takes the whole word
  assert.deepEqual(wordRange(two, 4, 6), { from: 3, to: 9 });
  // a selection over two words takes both, and the space between them
  assert.deepEqual(wordRange(two, 4, 12), { from: 3, to: 12 });
  // a selection already on whole words is left alone
  assert.deepEqual(wordRange(two, 3, 9), { from: 3, to: 9 });
  // the whole text
  assert.deepEqual(wordRange(two, 0, text.length), { from: 0, to: text.length });
});
