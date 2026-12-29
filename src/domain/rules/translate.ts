import type { Lang } from '../model/types.ts';

/**
 * Translating one block's copy.
 *
 * The block is the unit: the words go to the model on their own, and the answer comes
 * back as words. Nothing about where the block sits, how big it is or how it wraps is
 * part of the question, so a translation can never move a block.
 */
export function otherLangOf(text: string): Lang {
  // the block's own script decides where it is going, not the interface language
  return /[\u0600-\u06FF]/.test(text) ? 'en' : 'ar';
}

export function translatePrompt(text: string, target: Lang): string {
  const name = target === 'ar' ? 'Arabic' : 'English';
  return [
    `Translate this app-store screenshot headline into ${name}.`,
    'Keep it short enough to sit in the same place on the page.',
    'Keep the meaning and the tone; do not add quotes, notes or alternatives.',
    'Answer with the translation only.',
    '',
    text,
  ].join('\n');
}

/** The model's answer as the block's new copy: one line, no quotes, no preamble. */
export function parseTranslation(raw: string): string {
  let out = raw.trim();
  // a fenced block or a "Translation:" label is the model talking, not the copy
  out = out.replace(/^```[a-z]*\n?/i, '').replace(/```$/, '').trim();
  out = out.replace(/^(translation|الترجمة)\s*[:：]\s*/i, '').trim();
  out = out.replace(/^["'“”«»]+|["'“”«»]+$/g, '').trim();
  return out.replace(/\s+/g, ' ');
}

/** Whether the answer is really in the language that was asked for. */
export function inScript(text: string, target: Lang): boolean {
  const arabic = /[\u0600-\u06FF]/.test(text);
  const latin = /[A-Za-z]/.test(text);
  return target === 'ar' ? arabic : latin && !arabic;
}
