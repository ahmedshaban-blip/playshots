import type { Shot } from '../model/types.ts';
import type { TextBlockId } from './text-runs.ts';

/**
 * A locked block.
 *
 * A lock is the user saying "leave this alone": the block keeps its place, its
 * size and its copy, and neither a drag nor a tap opens it. It is stored per shot,
 * because the same headline is placed differently on another shot and locking it
 * there is a different decision.
 */
export function isBlockLocked(shot: Shot | null, id: TextBlockId): boolean {
  return Boolean(shot?.lockedBlocks?.includes(id));
}

/** The same list with the block's lock flipped, or removed when the list empties. */
export function toggleBlockLock(shot: Shot, id: TextBlockId): TextBlockId[] {
  const now = shot.lockedBlocks ?? [];
  const next = now.includes(id) ? now.filter((b) => b !== id) : [...now, id];
  return next;
}
