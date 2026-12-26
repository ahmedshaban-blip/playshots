import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSuggestionPrompt,
  clampBadge,
  cleanLine,
  ensureAccent,
  normalise,
  parseSuggestion,
} from '../src/domain/rules/suggestion.ts';

test('accent that exists in the headline is kept verbatim', () => {
  assert.equal(ensureAccent('كل أخبارك في مكان واحد', 'مكان واحد'), 'مكان واحد');
  assert.equal(ensureAccent('Read faster offline', 'offline'), 'offline');
});

test('accent that is absent falls back to the longest word in the headline', () => {
  assert.equal(ensureAccent('Read faster offline', 'seamless'), 'offline');
});

test('normalise ignores arabic diacritics and alef forms', () => {
  assert.equal(normalise('أخبـارك'), normalise('اخبارك'));
});

test('headline is trimmed to one clean line', () => {
  assert.equal(cleanLine('  "Read faster."\nsecond line'), 'Read faster');
});

test('badge keeps at most two words', () => {
  assert.equal(clampBadge('works fully offline today'), 'works fully');
  assert.equal(clampBadge('مجاني'), 'مجاني');
});

test('parses JSON inside fences and prose', () => {
  const raw = '```json\n{"headline":"Read faster","accent":"faster","badge":"offline"}\n```';
  assert.deepEqual(parseSuggestion(raw), { headline: 'Read faster', accent: 'faster', badge: 'offline', pills: [] });
});

test('repairs an accent the model invented', () => {
  const out = parseSuggestion('{"headline":"كل أخبارك في مكان واحد","accent":"بسرعة","badge":"مجاني"}');
  assert.equal(out?.accent, 'أخبارك');
});

test('rejects an answer without a headline', () => {
  assert.equal(parseSuggestion('{"accent":"x"}'), null);
  assert.equal(parseSuggestion('no json here'), null);
});

test('prompt carries the used badges and bans marketing filler', () => {
  const prompt = buildSuggestionPrompt({
    appName: 'Quvlox Reader',
    caption: '',
    accent: '',
    badge: '',
    arabic: true,
    usedBadges: ['مجاني', 'أوفلاين'],
  });
  assert.match(prompt, /مجاني \/ أوفلاين/);
  assert.match(prompt, /seamless/);
  assert.match(prompt, /JSON only/);
});
