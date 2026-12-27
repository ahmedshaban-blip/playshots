import test from 'node:test';
import assert from 'node:assert/strict';
import { brandBlocks, blockText, headlineBlock } from '../src/domain/rules/text-runs.ts';

test('the headline block reads the shot, runs first', () => {
  assert.equal(blockText(headlineBlock({ caption: 'كل أخبارك في مكان واحد', accent: 'مكان واحد' })), 'كل أخبارك في مكان واحد');
  const withRuns = headlineBlock({ caption: 'ignored', accent: '', runs: [{ text: 'a' }, { text: 'b', tone: 'accent' }] });
  assert.equal(blockText(withRuns), 'ab');
  assert.equal(withRuns.runs.length, 2);
});

test('the brand blocks read the theme fields when they have no runs', () => {
  const blocks = brandBlocks({ appName: 'Cv Builder', tagline: '' });
  assert.deepEqual(blocks.map((b) => b.id), ['appName', 'tagline']);
  assert.equal(blockText(blocks[0]), 'Cv Builder');
  assert.deepEqual(blocks[1].runs, []);
});

test('brand runs win over the fields, and keep their styling', () => {
  const blocks = brandBlocks({
    appName: 'stale',
    tagline: 'stale',
    appNameRuns: [{ text: 'Cv ', tone: 'ink' }, { text: 'Builder', tone: '#1ed1a3', weight: 900 }],
    taglineRuns: [{ text: 'أسرع', scale: 1.2 }],
  });
  assert.equal(blockText(blocks[0]), 'Cv Builder');
  assert.equal(blocks[0].runs[1].weight, 900);
  assert.equal(blockText(blocks[1]), 'أسرع');
  assert.equal(blocks[1].runs[0].scale, 1.2);
});

test('a block box is read from the record by block id', async () => {
  const { readBlockBox } = await import('../src/presentation/features/canvas/text-selection.ts');
  const box = { left: 10, top: 20, right: 90, bottom: 60 };
  (globalThis as unknown as { __copy?: unknown[] }).__copy = [{ blocks: { headline: box }, headline: box }];
  assert.deepEqual(readBlockBox('headline'), box);
  assert.equal(readBlockBox('appName'), null);
  // a record written before the block map existed still answers for the headline
  (globalThis as unknown as { __copy?: unknown[] }).__copy = [{ headline: box }];
  assert.deepEqual(readBlockBox('headline'), box);
  (globalThis as unknown as { __copy?: unknown[] }).__copy = [];
  assert.equal(readBlockBox('headline'), null);
});

test('a tap lands on the smallest block box under it', async () => {
  const { blockUnder } = await import('../src/presentation/features/canvas/text-selection.ts');
  const column = { left: 0, top: 100, right: 400, bottom: 400 };
  const name = { left: 10, top: 10, right: 200, bottom: 40 };
  const candidates = [
    { block: 'headline' as const, box: column },
    { block: 'appName' as const, box: name },
  ];
  assert.equal(blockUnder({ x: 50, y: 20 }, candidates), 'appName');
  assert.equal(blockUnder({ x: 50, y: 200 }, candidates), 'headline');
  assert.equal(blockUnder({ x: 500, y: 20 }, candidates), null);
  // with no name box painted yet, the headline is the only answer
  assert.equal(blockUnder({ x: 50, y: 200 }, [{ block: 'headline', box: column }]), 'headline');
});
