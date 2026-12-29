import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inScript, otherLangOf, parseTranslation, translatePrompt } from '../src/domain/rules/translate.ts';

test('a block in Arabic goes to English and an English one goes to Arabic', () => {
  assert.equal(otherLangOf('كل أخبارك في مكان واحد'), 'en');
  assert.equal(otherLangOf('All your news in one place'), 'ar');
  assert.equal(otherLangOf('News 24'), 'ar');
});

test('the prompt asks for the target language and the words alone', () => {
  const prompt = translatePrompt('كل أخبارك في مكان واحد', 'en');
  assert.ok(prompt.includes('English'));
  assert.ok(prompt.includes('كل أخبارك في مكان واحد'));
  assert.ok(prompt.includes('Answer with the translation only'));
});

test('a fenced answer is unwrapped and a label is dropped', () => {
  assert.equal(parseTranslation('```\nAll your news in one place\n```'), 'All your news in one place');
  assert.equal(parseTranslation('Translation: All your news in one place'), 'All your news in one place');
  assert.equal(parseTranslation('"All your news in one place"'), 'All your news in one place');
});

test('an answer that is not in the asked-for script is refused', () => {
  assert.equal(inScript('All your news', 'ar'), false);
  assert.equal(inScript('كل أخبارك', 'ar'), true);
  assert.equal(inScript('كل أخبارك', 'en'), false);
  assert.equal(inScript('All your news', 'en'), true);
});

test('whitespace inside the answer is collapsed, so the block stays one run', () => {
  assert.equal(parseTranslation('  All   your\n news  '), 'All your news');
});
