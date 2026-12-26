import { useCallback, useState } from 'react';
import type { Settings, Shot } from '../../domain/model/types.ts';
import { isArabic } from '../../domain/rules/caption.ts';
import { suggestHeadline } from '../../data/text/suggest.ts';

interface Deps {
  shots: Shot[];
  settings: Settings;
  updateShot: (id: string, patch: Partial<Shot>) => void;
  pushLog: (text: string, tone?: 'ok' | 'err' | 'info') => void;
  notify: (text: string) => void;
}

export interface SuggestApi {
  suggestOne: (id: string) => Promise<void>;
  suggestAll: () => Promise<void>;
  suggesting: string | null;
}

/** AI headlines for the shots — the suggestion lands in the same editable field. */
export function useSuggest({ shots, settings, updateShot, pushLog, notify }: Deps): SuggestApi {
  const [suggesting, setSuggesting] = useState<string | null>(null);

  const suggestOne = useCallback(
    async (id: string) => {
      const shot = shots.find((s) => s.id === id);
      if (!shot) return;
      setSuggesting(id);
      try {
        const headline = await suggestHeadline({
          image: shot.src,
          appName: settings.appName,
          existing: shot.caption,
          arabic: isArabic(shot.caption) || !shot.caption,
          settings,
        });
        updateShot(id, { caption: headline });
        pushLog(`✨ ${headline}`, 'ok');
      } catch (error) {
        const message = error instanceof Error ? error.message : 'suggestion failed';
        pushLog(`✕ ${message}`, 'err');
        notify(message);
      } finally {
        setSuggesting(null);
      }
    },
    [shots, settings, updateShot, pushLog, notify],
  );

  const suggestAll = useCallback(async () => {
    for (const shot of shots) {
      if (!shot.caption.trim()) await suggestOne(shot.id);
    }
  }, [shots, suggestOne]);

  return { suggestOne, suggestAll, suggesting };
}
