import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSuggestionPrompt } from '../src/domain/rules/suggestion.ts';
import { exportProjectFile, parseProjectFile } from '../src/data/storage/project-store.ts';
import { DEFAULT_THEME } from '../src/domain/model/defaults.ts';
import type { Project } from '../src/domain/model/project.ts';

const base = { appName: 'Nassy', caption: '', accent: '', badge: '', usedBadges: [] };

test('the prompt asks for Arabic when the one setting says Arabic', () => {
  const prompt = buildSuggestionPrompt({ ...base, lang: 'ar' });
  assert.ok(/[\u0600-\u06FF]/.test(prompt), 'the instruction itself is written in Arabic');
  assert.ok(/العربية/.test(prompt) || /بالعربي/.test(prompt), 'and it names the language');
});

test('the prompt asks for English when the one setting says English', () => {
  const prompt = buildSuggestionPrompt({ ...base, lang: 'en' });
  assert.ok(/English/i.test(prompt));
  assert.ok(!/[\u0600-\u06FF]/.test(prompt), 'no Arabic leaks into the English prompt');
});

test('the language is stored with the project and survives export and import', () => {
  const project: Project = {
    id: 'p-1', name: 'Nassy', icon: '', appName: 'Nassy', tagline: '',
    theme: { ...DEFAULT_THEME }, copyLang: 'en', shots: [],
    createdAt: 1, updatedAt: 2,
  };
  const back = parseProjectFile(exportProjectFile(project));
  assert.equal(back.copyLang, 'en');
});
