import { copyLangOf } from '../../domain/rules/copy-lang.ts';
import { useI18n } from '../../i18n/use-i18n.ts';
import { useCallback, useState } from 'react';
import type { Settings, Shot } from '../../domain/model/types.ts';
import { suggestText } from '../../data/text/suggest.ts';

interface Deps {
  shots: Shot[];
  settings: Settings;
  updateShot: (id: string, patch: Partial<Shot>) => void;
  pushLog: (text: string, tone?: 'ok' | 'err' | 'info') => void;
  notify: (text: string) => void;
}

export interface SuggestApi {
  suggestOne: (id: string, usedBadges?: string[]) => Promise<string>;
  suggestAll: () => Promise<void>;
  suggesting: string | null;
}

/** One call returns headline, accent word and badge; each lands in its own field. */
export function useSuggest({ shots, settings, updateShot, pushLog, notify }: Deps): SuggestApi {
  const { lang: uiLang } = useI18n();
  const [suggesting, setSuggesting] = useState<string | null>(null);

  const suggestOne = useCallback(
    async (id: string, usedBadges: string[] = []) => {
      const shot = shots.find((s) => s.id === id);
      if (!shot) return '';
      setSuggesting(id);
      try {
        const result = await suggestText({
          image: shot.src,
          settings,
          input: {
            appName: settings.appName,
            caption: shot.caption,
            accent: shot.accent,
            badge: shot.badge,
            lang: copyLangOf(settings.copyLang, uiLang),
            usedBadges: usedBadges.filter((b) => b && b !== shot.badge),
          },
        });
        updateShot(id, {
          caption: result.headline,
          accent: result.accent,
          badge: result.badge,
          pills: result.pills.length ? result.pills : shot.pills,
        });
        pushLog(`✨ ${result.headline} · ${result.accent} · ${result.badge}`, 'ok');
        return result.badge;
      } catch (error) {
        const message = error instanceof Error ? error.message : 'suggestion failed';
        pushLog(`✕ ${message}`, 'err');
        notify(message);
        return '';
      } finally {
        setSuggesting(null);
      }
    },
    [shots, settings, updateShot, pushLog, notify],
  );

  const suggestAll = useCallback(async () => {
    const used: string[] = shots.map((s) => s.badge).filter(Boolean);
    for (const shot of shots) {
      if (shot.caption.trim()) continue;
      used.push(await suggestOne(shot.id, used));
    }
  }, [shots, suggestOne]);

  return { suggestOne, suggestAll, suggesting };
}
