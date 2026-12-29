import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withBlockDeleted, withBlockRestored } from '../src/domain/rules/block-edits.ts';
import type { Shot } from '../src/domain/model/types.ts';

const shot = { id: 's1', deletedBlocks: undefined } as unknown as Shot;

test('deleting a block marks it gone and leaves the copy alone', () => {
  const patch = withBlockDeleted(shot, 'headline');
  assert.deepEqual(patch, { deletedBlocks: ['headline'] });
  assert.equal((shot as unknown as { caption?: string }).caption, undefined);
});

test('deleting a block twice adds one mark', () => {
  const once = { ...shot, deletedBlocks: ['headline'] } as Shot;
  assert.deepEqual(withBlockDeleted(once, 'headline'), {});
});

test('restoring the last deleted block clears the list rather than leaving an empty one', () => {
  const one = { ...shot, deletedBlocks: ['tagline'] } as Shot;
  assert.deepEqual(withBlockRestored(one, 'tagline'), { deletedBlocks: undefined });
});

test('restoring one of two deleted blocks keeps the other', () => {
  const two = { ...shot, deletedBlocks: ['headline', 'tagline'] } as Shot;
  assert.deepEqual(withBlockRestored(two, 'headline'), { deletedBlocks: ['tagline'] });
});
