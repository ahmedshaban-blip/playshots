import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isBlockLocked, toggleBlockLock } from '../src/domain/rules/block-lock.ts';
import type { Shot } from '../src/domain/model/types.ts';

const shot = (over: Partial<Shot> = {}): Shot => ({ id: 's1', caption: 'x', ...over } as Shot);

test('a shot with no locks has nothing locked', () => {
  assert.equal(isBlockLocked(shot(), 'headline'), false);
  assert.equal(isBlockLocked(null, 'headline'), false);
});

test('a lock is per block, not per shot', () => {
  const s = shot({ lockedBlocks: ['headline'] });
  assert.equal(isBlockLocked(s, 'headline'), true);
  assert.equal(isBlockLocked(s, 'appName'), false);
  assert.equal(isBlockLocked(s, 'tagline'), false);
});

test('toggling a lock adds it, and toggling again takes it away', () => {
  const once = toggleBlockLock(shot(), 'appName');
  assert.deepEqual(once, ['appName']);
  const twice = toggleBlockLock(shot({ lockedBlocks: once }), 'appName');
  assert.deepEqual(twice, []);
});

test('locking one block leaves the others locked as they were', () => {
  const s = shot({ lockedBlocks: ['headline'] });
  assert.deepEqual(toggleBlockLock(s, 'tagline'), ['headline', 'tagline']);
  assert.deepEqual(toggleBlockLock(s, 'headline'), []);
});
