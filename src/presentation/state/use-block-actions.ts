import { useCallback } from 'react';
import type { Settings, Shot, StudioTheme } from '../../domain/model/types.ts';
import type { BlockId } from '../../domain/rules/text-runs.ts';
import type { Box } from '../../domain/rules/stage-transform.ts';
import { withBlockDeleted, withBlockRestored } from '../../domain/rules/block-edits.ts';
import { duplicatePlace } from '../../domain/rules/duplicate-place.ts';
import { useBlockTranslate } from './use-block-translate.ts';

/** What the user can do to one text block: add a copy of it, move it, take it away. */
export interface BlockActions {
  duplicateBlock: (block: BlockId, ink: Box, page: { w: number; h: number }, pad: number) => void;
  deleteBlock: (block: BlockId) => void;
  moveBlock: (block: BlockId, x: number, y: number) => void;
  /** a free block's copy, replaced whole: the layout's blocks own their text elsewhere */
  setText: (block: BlockId, text: string) => void;
  /** the block's copy in the other language, with nothing else about it touched */
  translateBlock: (block: BlockId) => Promise<void>;
}

const freeId = (block: BlockId) => (block.startsWith('free:') ? block.slice(5) : null);
const uid = () => Math.random().toString(36).slice(2, 9);

/**
 * The block actions the pill offers.
 *
 * A shot's copy is three blocks the layout places, so a duplicate has nowhere to
 * live until the shot can hold text of its own: it becomes a free block, drawn at
 * the same place, offset so it does not hide under the original. A free block
 * belongs to the shot, so it moves and deletes as a field of the shot rather than
 * through the layout's own offsets.
 */
export function useBlockActions(args: {
  active: Shot | null;
  settings: Settings;
  commitBrand: (block: 'appName' | 'tagline', text: string) => void;
  theme: StudioTheme;
  appName: string;
  tagline: string;
  updateShot: (id: string, patch: Partial<Shot>) => void;
  setSelected: (block: BlockId | null) => void;
  notify: (text: string, action?: { label: string; run: () => void }) => void;
}): BlockActions {
  const { active, theme, appName, tagline, settings, commitBrand, updateShot, setSelected, notify } = args;

  const textOf = useCallback(
    (block: BlockId): string => {
      if (!active) return '';
      const free = freeId(block);
      if (free) return active.texts?.find((t) => t.id === free)?.text ?? '';
      if (block === 'headline') return active.caption;
      if (block === 'appName') return appName || theme.appName;
      return tagline || theme.tagline;
    },
    [active, appName, tagline, theme],
  );

  const duplicateBlock = useCallback(
    (block: BlockId, ink: Box, page: { w: number; h: number }, pad: number) => {
      if (!active) return;
      const id = uid();
      const text = textOf(block);
      const at = duplicatePlace(ink, page, pad);
      const copy = { id, text, x: at.x, y: at.y, w: Math.round(ink.right - ink.left) };
      updateShot(active.id, { texts: [...(active.texts ?? []), copy] });
      // The frame and the pill read the box the painter recorded, and the new block
      // has no box until the canvas has drawn it. Selecting it now and again after
      // that paint is what puts the chrome on the copy: the same value twice would
      // not re-render, so the first selection is let go.
      setSelected(`free:${id}` as BlockId);
      requestAnimationFrame(() => {
        setSelected(null);
        requestAnimationFrame(() => setSelected(`free:${id}` as BlockId));
      });
      notify('blockDuplicated');
    },
    [active, textOf, updateShot, setSelected, notify],
  );

  const deleteBlock = useCallback(
    (block: BlockId) => {
      if (!active) return;
      const free = freeId(block);
      if (free) {
        const before = active.texts ?? [];
        updateShot(active.id, { texts: before.filter((t) => t.id !== free) });
        setSelected(null);
        notify('blockDeleted', {
          label: 'undo',
          run: () => {
            updateShot(active.id, { texts: before });
            setSelected(block);
            notify('blockRestored');
          },
        });
        return;
      }
      updateShot(active.id, withBlockDeleted(active, block as never));
      setSelected(null);
      notify('blockDeleted', {
        label: 'undo',
        run: () => {
          updateShot(active.id, withBlockRestored(active, block as never));
          setSelected(block);
          notify('blockRestored');
        },
      });
    },
    [active, updateShot, setSelected, notify],
  );

  const moveBlock = useCallback(
    (block: BlockId, x: number, y: number) => {
      if (!active) return;
      const free = freeId(block);
      if (!free) {
        updateShot(active.id, { textX: Math.round(x), textY: Math.round(y) });
        return;
      }
      updateShot(active.id, {
        texts: (active.texts ?? []).map((t) => (t.id === free ? { ...t, x: Math.round(x), y: Math.round(y) } : t)),
      });
    },
    [active, updateShot],
  );

  const setText = useCallback(
    (block: BlockId, text: string) => {
      if (!active) return;
      const free = freeId(block);
      if (!free) return;
      updateShot(active.id, { texts: (active.texts ?? []).map((t) => (t.id === free ? { ...t, text } : t)) });
    },
    [active, updateShot],
  );

  const translate = useBlockTranslate({ active, settings, updateShot, commitBrand, notify });

  const translateBlock = useCallback(
    (block: BlockId) => translate(block, textOf(block)),
    [translate, textOf],
  );

  return { duplicateBlock, deleteBlock, moveBlock, setText, translateBlock };
}
