import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSuggestionPrompt,
  clampBadge,
  cleanLine,
  ensureAccent,
  normalise,
  languageOk,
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

test('the prompt is written in the requested language only', () => {
  const base = { appName: 'Quvlox Reader', caption: '', accent: '', badge: '', usedBadges: ['مجاني', 'أوفلاين'] };
  const ar = buildSuggestionPrompt({ ...base, lang: 'ar' });
  assert.match(ar, /مجاني \/ أوفلاين/);
  assert.match(ar, /تجربة سلسة/);
  assert.doesNotMatch(ar, /seamless|easy to use/i);

  const en = buildSuggestionPrompt({ ...base, usedBadges: ['Free', 'Offline'], lang: 'en' });
  assert.match(en, /seamless/);
  assert.match(en, /JSON only/);
  assert.doesNotMatch(en, /[\u0600-\u06FF]/);
});

test('the language guard rejects a reply in the other script', () => {
  assert.equal(languageOk('كل أخبارك في مكان واحد', 'ar'), true);
  assert.equal(languageOk('Latest stories, organized', 'ar'), false);
  assert.equal(languageOk('Latest stories, organized', 'en'), true);
  assert.equal(languageOk('كل أخبارك في مكان واحد', 'en'), false);
});

test('the accent word is found inside Arabic headlines with prefixes', () => {
  assert.equal(ensureAccent('كل أخبارك في مكان واحد', 'أخبارك'), 'أخبارك');
  assert.equal(ensureAccent('اقرأ المصادر للقراءة بدون تشتيت', 'قراءة'), 'للقراءة');
  assert.equal(ensureAccent('Save articles for later', 'later'), 'later');
});
