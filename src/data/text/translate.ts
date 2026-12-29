import type { Lang, Settings } from '../../domain/model/types.ts';
import { inScript, parseTranslation, translatePrompt } from '../../domain/rules/translate.ts';
import { askPlain } from './ask.ts';

/**
 * One block's copy, in the other language.
 *
 * The answer is checked for its script before it is used: a model that answers in the
 * language it was given is asked again, and one that keeps doing it is refused rather
 * than allowed to write English into an Arabic page.
 */
export async function translateText(opts: { text: string; target: Lang; settings: Settings }): Promise<string> {
  const prompt = translatePrompt(opts.text, opts.target);
  let last = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    const raw = await askPlain(prompt, opts.settings);
    const next = parseTranslation(raw);
    if (!next) continue;
    if (inScript(next, opts.target)) return next;
    last = next;
  }
  throw new Error(last ? 'wrongScript' : 'emptyAnswer');
}
