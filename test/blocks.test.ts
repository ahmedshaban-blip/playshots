import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shotBlocks, blockById } from '../src/domain/model/blocks.ts';
import type { Shot, StudioTheme } from '../src/domain/model/types.ts';

const theme = (tagline: string, appName = ''): StudioTheme => ({ tagline, appName } as StudioTheme);
const shot = (over: Partial<Shot>): Shot => ({ caption: '', badge: '', ...over } as Shot);

test('the blocks come back in the order the canvas draws them', () => {
  const list = shotBlocks(shot({ caption: 'كل أخبارك في مكان واحد' }), theme('أسرع من التطبيقات', 'App name'));
  assert.deepEqual(list.map((b) => b.id), ['headline', 'appName', 'tagline']);
});

test('each block reads the field it is drawn from', () => {
  const runs = [{ text: 'كل أخبارك في' }, { text: 'مكان واحد', tone: 'accent' as const }];
  const list = shotBlocks(shot({ caption: 'كل أخبارك في مكان واحد', runs }), theme('أسرع من التطبيقات', 'App name'));
  assert.equal(list[0].text, 'كل أخبارك في مكان واحد');
  assert.deepEqual(list[0].runs, runs);
  assert.equal(list[1].text, 'App name');
  assert.equal(list[2].text, 'أسرع من التطبيقات');
});

test('a block with no copy is not drawn and cannot be selected', () => {
  const list = shotBlocks(shot({ caption: '   ' }), theme('', ''));
  assert.deepEqual(list.map((b) => b.visible), [false, false, false]);
  assert.equal(blockById(shot({ caption: '   ' }), theme('', ''), 'headline'), null);
});

test('a block with copy is found by id', () => {
  const s = shot({ caption: 'عنوان' });
  assert.equal(blockById(s, theme('', 'Name'), 'headline')?.text, 'عنوان');
  assert.equal(blockById(s, theme('', 'Name'), 'appName')?.text, 'Name');
  assert.equal(blockById(s, theme('', 'Name'), 'tagline'), null);
});
