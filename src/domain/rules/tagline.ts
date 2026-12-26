import type { Shot } from '../model/types.ts';

/** A tagline is one line under the app name: short enough to sit on the lockup. */
export const TAGLINE_MAX = 60;

/** The set is read as a whole, but never with more than this many screens. */
export const TAGLINE_IMAGE_CAP = 8;

/** Images go to the model downscaled; the line does not need export pixels. */
export const TAGLINE_IMAGE_WIDTH = 768;

export interface TaglineInput {
  appName: string;
  headlines: string[];
  lang: 'ar' | 'en';
}

/**
 * The tagline is about the app, not one screen, so the prompt carries the whole
 * set's headlines in order: they are what the listing promises in sequence.
 */
export function buildTaglinePrompt(input: TaglineInput): string {
  const lines = input.headlines.map((h) => h.trim()).filter(Boolean);
  const arabic = input.lang === 'ar';
  const body = lines.length ? lines.map((h, i) => `${i + 1}. ${h}`).join('\n') : '(no headlines yet)';
  return [
    arabic ? 'اكتب سطر واحد (tagline) قصير لتطبيق على Google Play.' : 'Write one short tagline for a Google Play app.',
    `${arabic ? 'اسم التطبيق' : 'App name'}: ${input.appName || (arabic ? 'بدون اسم' : 'unnamed')}`,
    arabic ? 'الشاشات بالترتيب:' : 'Screens in order:',
    body,
    arabic
      ? `السطر يوصف التطبيق كله مش شاشة واحدة، بحد أقصى ${TAGLINE_MAX} حرف، بدون علامات تنصيص، وبدون كلمات تسويقية فاضية.`
      : `The line describes the whole app, not one screen, at most ${TAGLINE_MAX} characters, no quotes, no empty marketing words.`,
    arabic ? 'رجّع السطر بس.' : 'Return the line only.',
  ].join('\n');
}

/** One clean line, no quotes, inside the character budget. */
export function parseTagline(raw: string): string {
  const first = raw
    .split('\n')
    .map((l) => l.replace(/^[\s"'`*\-•\d.]+|[\s"'`*]+$/g, '').trim())
    .find((l) => l.length > 0);
  if (!first) return '';
  return first.length > TAGLINE_MAX ? `${first.slice(0, TAGLINE_MAX - 1).trimEnd()}…` : first;
}

/** What the tagline was written from: any change here makes it stale. */
export function taglineSignature(appName: string, headlines: string[]): string {
  return `${appName.trim()}|${headlines.map((h) => h.trim()).join('|')}`;
}

export function isTaglineStale(savedFrom: string | undefined, appName: string, shots: Shot[]): boolean {
  if (!savedFrom) return false;
  return savedFrom !== taglineSignature(appName, shots.map((s) => s.caption));
}

/** Only the first screens go to the model, in the order the listing shows them. */
export function taglineImages(srcs: string[]): string[] {
  return srcs.filter(Boolean).slice(0, TAGLINE_IMAGE_CAP);
}
