import type { Lang } from '../model/types.ts';

/**
 * The language generated copy is written in. An unset value follows the
 * interface language until he picks one; once he picks, his pick wins. It is
 * derived, never invented, so it does not put a default of ours in front of him.
 */
export function copyLangOf(setting: Lang | '', uiLang: Lang): Lang {
  return setting || uiLang;
}
