import { useCallback } from 'react';
import type { Settings, Shot } from '../../domain/model/types.ts';
import type { BlockId } from '../../domain/rules/text-runs.ts';
import { runsOf } from '../../domain/rules/text-runs.ts';
import { retextRuns } from '../../domain/rules/run-edits.ts';
import { otherLangOf } from '../../domain/rules/translate.ts';
import { translateText } from '../../data/text/translate.ts';

/**
 * One block's copy, in the other language.
 *
 * Only the copy changes: where the block sits, how wide it is and whether it is locked
 * are not part of the question, so a translation can never move a block or rewrite one
 * the user did not pick.
 */
export function useBlockTranslate(args: {
  active: Shot | null;
  settings: Settings;
  updateShot: (id: string, patch: Partial<Shot>) => void;
  commitBrand: (block: 'appName' | 'tagline', text: string) => void;
  notify: (text: string, action?: { label: string; run: () => void }) => void;
}) {
  const { active, settings, updateShot, commitBrand, notify } = args;
  return useCallback(
    async (block: BlockId, text: string) => {
      if (!active || !text.trim()) return;
      const target = otherLangOf(text);
      notify('blockTranslating');
      try {
        const next = await translateText({ text: text.trim(), target, settings });
        if (block === 'headline') {
          updateShot(active.id, { caption: next, runs: retextRuns(runsOf(active), next) });
        } else if (block.startsWith('free:')) {
          updateShot(active.id, {
            texts: (active.texts ?? []).map((t) => (`free:${t.id}` === block ? { ...t, text: next } : t)),
          });
        } else {
          commitBrand(block as 'appName' | 'tagline', next);
        }
        notify('blockTranslated');
      } catch (error) {
        const message = error instanceof Error ? error.message : 'translateFailed';
        notify(message === 'noKey' ? 'translateNoKey' : message === 'noProvider' ? 'translateNoProvider' : message);
      }
    },
    [active, settings, updateShot, commitBrand, notify],
  );
}
