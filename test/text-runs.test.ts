import test from 'node:test';
import assert from 'node:assert/strict';
import { runsFromCopy, runsOf, runsText } from '../src/domain/rules/text-runs.ts';

test('an empty accent makes one plain run', () => {
  assert.deepEqual(runsFromCopy('كل أخبارك في مكان واحد', ''), [
    { text: 'كل أخبارك في مكان واحد', tone: 'ink' },
  ]);
});

test('the accent phrase becomes its own run, in place', () => {
  const runs = runsFromCopy('كل أخبارك في مكان واحد', 'مكان واحد');
  assert.deepEqual(runs, [
    { text: 'كل أخبارك في ', tone: 'ink' },
    { text: 'مكان واحد', tone: 'accent' },
  ]);
  assert.equal(runsText(runs), 'كل أخبارك في مكان واحد');
});

test('a missing accent falls back to one plain run', () => {
  const runs = runsFromCopy('عنوان', 'غير موجود');
  assert.deepEqual(runs, [{ text: 'عنوان', tone: 'ink' }]);
});

test('runs win over the copy fields when a shot has them', () => {
  const shot = { caption: 'a b', accent: 'b', runs: [{ text: 'a b', tone: '#ff0000' }] };
  assert.deepEqual(runsOf(shot), [{ text: 'a b', tone: '#ff0000' }]);
  assert.deepEqual(runsOf({ caption: 'a b', accent: 'b' }), [
    { text: 'a ', tone: 'ink' },
    { text: 'b', tone: 'accent' },
  ]);
});
