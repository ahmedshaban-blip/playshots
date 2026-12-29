import type { Shot } from '../model/types.ts';
import type { TextBlockId } from './text-runs.ts';

/**
 * Deleting a block from a shot, and putting it back.
 *
 * A shot's copy is stored per block - the headline in `caption` + `runs`, the name
 * and the tagline in the theme - so a delete does not throw the copy away: it marks
 * the block as gone for this shot and the painter stops drawing it. Undo clears the
 * mark, which is why a restore is one change and never a retype.
 */
export function withBlockDeleted(shot: Shot, block: TextBlockId): Partial<Shot> {
  const gone = shot.deletedBlocks ?? [];
  if (gone.includes(block)) return {};
  return { deletedBlocks: [...gone, block] };
}

export function withBlockRestored(shot: Shot, block: TextBlockId): Partial<Shot> {
  const gone = (shot.deletedBlocks ?? []).filter((b) => b !== block);
  return { deletedBlocks: gone.length ? gone : undefined };
}
